"""Windows per-worker Job Object bounds, installed before document parsing/model loading.

This is a resource boundary, not a filesystem/network sandbox. The private service
still needs deployment isolation. Handles belong only to this spawned worker.
"""
import ctypes
import os
from ctypes import wintypes

_job = None


def install_worker_limits(memory_mb=None, cpu_percent=None):
    global _job
    if _job is not None:
        return
    memory_mb = int(memory_mb if memory_mb is not None else os.getenv('OCR_WORKER_MEMORY_MB', '3072'))
    cpu_percent = int(cpu_percent if cpu_percent is not None else os.getenv('OCR_WORKER_CPU_PERCENT', '50'))
    if not 64 <= memory_mb <= 4096 or not 1 <= cpu_percent <= 75:
        raise RuntimeError('Bounded OCR worker resource policy required')
    if os.name != 'nt':
        # Production cgroup/container policy is a separate acceptance gate.
        return

    class BasicLimits(ctypes.Structure):
        _fields_ = [('processTime', ctypes.c_int64), ('jobTime', ctypes.c_int64),
                    ('flags', wintypes.DWORD), ('minimumWorkingSet', ctypes.c_size_t),
                    ('maximumWorkingSet', ctypes.c_size_t), ('activeProcessLimit', wintypes.DWORD),
                    ('affinity', ctypes.c_size_t), ('priority', wintypes.DWORD),
                    ('schedulingClass', wintypes.DWORD)]

    class IoCounters(ctypes.Structure):
        _fields_ = [(name, ctypes.c_uint64) for name in
                    ('readOps', 'writeOps', 'otherOps', 'readBytes', 'writeBytes', 'otherBytes')]

    class ExtendedLimits(ctypes.Structure):
        _fields_ = [('basic', BasicLimits), ('io', IoCounters),
                    ('processMemoryLimit', ctypes.c_size_t), ('jobMemoryLimit', ctypes.c_size_t),
                    ('peakProcessMemory', ctypes.c_size_t), ('peakJobMemory', ctypes.c_size_t)]

    class CpuRate(ctypes.Structure):
        _fields_ = [('flags', wintypes.DWORD), ('rate', wintypes.DWORD)]

    kernel = ctypes.WinDLL('kernel32', use_last_error=True)
    kernel.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
    kernel.CreateJobObjectW.restype = wintypes.HANDLE
    kernel.GetCurrentProcess.restype = wintypes.HANDLE
    kernel.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
    kernel.SetInformationJobObject.restype = wintypes.BOOL
    kernel.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    kernel.AssignProcessToJobObject.restype = wintypes.BOOL
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    handle = kernel.CreateJobObjectW(None, None)
    if not handle:
        raise RuntimeError('OCR worker resource boundary unavailable')
    try:
        limits = ExtendedLimits()
        limits.basic.flags = 0x100 | 0x200 | 0x2000  # PROCESS_MEMORY, JOB_MEMORY, KILL_ON_JOB_CLOSE
        limits.processMemoryLimit = memory_mb * 1024 * 1024
        limits.jobMemoryLimit = memory_mb * 1024 * 1024
        cpu = CpuRate(0x1 | 0x4, cpu_percent * 100)  # ENABLE | HARD_CAP
        if not kernel.SetInformationJobObject(handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)):
            raise RuntimeError('OCR worker memory policy could not be installed')
        if not kernel.SetInformationJobObject(handle, 15, ctypes.byref(cpu), ctypes.sizeof(cpu)):
            raise RuntimeError('OCR worker CPU policy could not be installed')
        if not kernel.AssignProcessToJobObject(handle, kernel.GetCurrentProcess()):
            raise RuntimeError('OCR worker could not enter resource boundary')
    except Exception:
        kernel.CloseHandle(handle)
        raise
    _job = handle  # Keep alive for worker lifetime; never close while processing.
