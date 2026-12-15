'use client'
import Link from 'next/link'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'
import { PLAN_NAMES } from '@/lib/student-profile'
import {
  currentWorkspaceLink,
  workspaceGroups,
  type WorkspaceLink,
} from '@/lib/workspace-navigation'
import { cn } from '@/lib/utils'
export function NavigationIcon({ item }: { item: WorkspaceLink }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d={item.path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
export function WorkspaceMenu() {
  const role = useAuthStore((s) => s.user?.role),
    pathname = usePathname(),
    current = currentWorkspaceLink(pathname, role)
  return (
    <details className="mobile-workspace-menu">
      <summary>
        Workspace menu <span aria-hidden="true">⌄</span>
      </summary>
      <nav aria-label="All workspace pages">
        {workspaceGroups(role).map((g) => (
          <div key={g.label}>
            <p>{g.label}</p>
            {g.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current?.href === item.href ? 'page' : undefined}
                onClick={(e) => e.currentTarget.closest('details')?.removeAttribute('open')}
              >
                {item.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
    </details>
  )
}
export function Sidebar() {
  useEffect(() => {
    try {
      document.documentElement.dataset.sidebar =
        localStorage.getItem('abroados-sidebar') || 'expanded'
    } catch {}
  }, [])
  const toggleSidebar = () => {
    const next = document.documentElement.dataset.sidebar === 'compact' ? 'expanded' : 'compact'
    document.documentElement.dataset.sidebar = next
    try {
      localStorage.setItem('abroados-sidebar', next)
    } catch {}
  }
  const pathname = usePathname(),
    user = useAuthStore((s) => s.user),
    groups = workspaceGroups(user?.role),
    current = currentWorkspaceLink(pathname, user?.role),
    staff = ['admin', 'consultant'].includes(user?.role || '')
  const shortcuts = groups
    .flatMap((g) => g.items)
    .filter((item) =>
      (staff
        ? ['/dashboard', '/reviews', '/consultants', '/notifications', '/settings']
        : ['/dashboard', '/documents', '/universities', '/interviews', '/settings']
      ).includes(item.href)
    )
  const navLink = (item: WorkspaceLink) => (
    <Link
      key={item.href}
      href={item.href}
      title={item.label}
      className={cn('workspace-nav-link', current?.href === item.href && 'is-current')}
      aria-current={current?.href === item.href ? 'page' : undefined}
    >
      <NavigationIcon item={item} />
      <span>{item.label}</span>
    </Link>
  )
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="workspace-sidebar" aria-label="Workspace sidebar">
        <Link className="sidebar-brand" href="/dashboard">
          <span>A</span>
          <div>
            <strong>
              Abroad<span>OS</span>
            </strong>
            <small>{staff ? 'REVIEW WORKSPACE' : 'STUDENT WORKSPACE'}</small>
          </div>
        </Link>
        <button
          className="sidebar-toggle"
          type="button"
          onClick={toggleSidebar}
          aria-label="Toggle sidebar compact mode"
        >
          Toggle sidebar
        </button>
        <div className="sidebar-navigation">
          {groups.map((group) => (
            <section key={group.label}>
              <p className="sidebar-label">{group.label}</p>
              <nav aria-label={group.label}>{group.items.map(navLink)}</nav>
            </section>
          ))}
        </div>
        <div className="sidebar-footer">
          <span>{staff ? 'WORKSPACE ACCESS' : 'MEMBERSHIP'}</span>
          <strong>
            {staff
              ? user?.role === 'admin'
                ? 'Administrator'
                : 'Consultant'
              : PLAN_NAMES[user?.plan || 'free']}
          </strong>
          <Link href={staff ? '/settings' : '/plans'}>
            {staff ? 'Account settings' : 'View plans & billing'}
          </Link>
        </div>
      </aside>
      <nav className="mobile-shortcuts" aria-label="Quick workspace navigation">
        {shortcuts.map(navLink)}
      </nav>
    </>
  )
}
