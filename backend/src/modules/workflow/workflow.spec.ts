import {
  WorkflowService,
  workflowStatus,
  linkDigest,
} from './workflow.service';
import { ForbiddenException } from '@nestjs/common';
describe('stakeholder workflow trust boundaries', () => {
  it('stores link digests rather than bearer values', () => {
    const token = 'a'.repeat(64);
    expect(linkDigest(token)).toHaveLength(64);
    expect(linkDigest(token)).not.toBe(token);
    expect(linkDigest(token)).not.toBe(linkDigest('b'.repeat(64)));
  });
  it.each([
    [null, 'missing'],
    [{ id: 'd', state: 'QUARANTINED' }, 'quarantined'],
    [
      { id: 'd', state: 'READY', scan_result: 'clean', pending: 'SCANNING' },
      'scanning',
    ],
    [{ id: 'd', state: 'REJECTED' }, 'rejected'],
    [{ id: 'd', state: 'SCAN_FAILED' }, 'scan_failed'],
    [{ id: 'd', state: 'READY', scan_result: 'clean' }, 'uploaded_and_clean'],
    [
      {
        id: 'd',
        state: 'READY',
        scan_result: 'clean',
        processing_status: 'QUEUED',
      },
      'ocr_processing',
    ],
    [
      {
        id: 'd',
        state: 'READY',
        scan_result: 'clean',
        processing_status: 'COMPLETED',
      },
      'awaiting_student_review',
    ],
    [
      {
        id: 'd',
        state: 'READY',
        scan_result: 'clean',
        review_status: 'STUDENT_CONFIRMED',
      },
      'student_confirmed',
    ],
    [
      {
        id: 'd',
        state: 'READY',
        scan_result: 'clean',
        review_status: 'REQUESTED',
      },
      'requires_expert_review',
    ],
    [
      {
        id: 'd',
        state: 'READY',
        scan_result: 'clean',
        expired: true,
        review_status: 'STUDENT_CONFIRMED',
      },
      'expired',
    ],
    [{ id: 'd', state: 'READY', scan_result: 'infected' }, 'missing'],
  ])('keeps document lifecycle distinct (%#)', (row, status) =>
    expect(workflowStatus(row)).toBe(status),
  );
  it('denies another student and unassigned consultant before data read', async () => {
    const service = new WorkflowService(
      { manager: { query: async () => [] } } as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
    await expect(
      service.access({ id: 'a', role: 'student' } as any, 'b'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.access({ id: 'c', role: 'consultant' } as any, 'b'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('requires student contact consent before saving callback data', async () => {
    const service = new WorkflowService(
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
    await expect(
      service.callback({ id: 'a', role: 'student' } as any, {
        phone: '+919876543210',
        preferredTime: 'Tomorrow IST',
        category: 'documents',
        consent: false,
      }),
    ).rejects.toThrow('consent');
  });
});
