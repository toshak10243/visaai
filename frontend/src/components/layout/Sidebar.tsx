'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { PLAN_NAMES } from '@/lib/student-profile';

const links = [
  {
    href: '/dashboard',
    label: 'Overview',
    path: 'M3 10l9-7 9 7v10H3z M9 20v-7h6v7',
  },
  {
    href: '/onboarding',
    label: 'Onboarding',
    path: 'M8 4H5v17h14V4h-3 M9 3h6v4H9z M8 12h8 M8 16h5',
  },
  {
    href: '/profile',
    label: 'Student profile',
    path: 'M16 7a4 4 0 11-8 0 4 4 0 018 0z M4 21v-2a8 8 0 0116 0v2',
  },
  {
    href: '/checklist',
    label: 'Checklist',
    path: 'M9 6h11 M9 12h11 M9 18h11 M3 5l1 1 2-2 M3 11l1 1 2-2 M3 17l1 1 2-2',
  },
  {
    href: '/interviews',
    label: 'Mock interview',
    path: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3 M5 10v2a7 7 0 0014 0v-2 M12 19v3 M8 22h8',
  },
  {
    href: '/settings',
    label: 'Settings',
    path: 'M4 7h16 M4 17h16 M9 4v6 M15 14v6',
  },
];
export function Sidebar() {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="workspace-sidebar">
        <Link className="sidebar-brand" href="/dashboard">
          <span>A</span>
          <div>
            <strong>
              Abroad<span>OS</span>
            </strong>
            <small>
              {['admin', 'consultant'].includes(user?.role || '')
                ? 'REVIEW WORKSPACE'
                : 'STUDENT WORKSPACE'}
            </small>
          </div>
        </Link>
        <p className="sidebar-label">YOUR JOURNEY</p>
        <nav aria-label="Workspace navigation">
          {(user?.role === 'admin' || user?.role === 'consultant'
            ? links.map((item) =>
                item.href === '/onboarding'
                  ? { ...item, href: '/reviews', label: 'Review queue' }
                  : item,
              )
            : links
          ).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? 'page' : undefined}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <path
                  d={item.path}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span>MEMBERSHIP</span>
          <strong>{PLAN_NAMES[user?.plan || 'free']}</strong>
          <Link href="/settings">Manage account</Link>
        </div>
      </aside>
    </>
  );
}
