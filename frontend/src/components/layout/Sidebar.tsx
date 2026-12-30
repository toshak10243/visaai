'use client'
import Link from 'next/link'
import Image from 'next/image'
import { LogoIcon } from '@/components/logo'
import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { usePathname } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'
import { PLAN_NAMES } from '@/lib/student-profile'
import {
  currentWorkspaceLink,
  workspaceGroups,
  type WorkspaceLink,
} from '@/lib/workspace-navigation'
import { cn } from '@/lib/utils'
const groupColours = ['#2563eb', '#7c3aed', '#059669', '#ea580c', '#db2777', '#0891b2', '#ca8a04']
export function NavigationIcon({ item }: { item: WorkspaceLink }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d={item.path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
export function WorkspaceMenu() {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const role = useAuthStore((s) => s.user?.role),
    pathname = usePathname(),
    current = currentWorkspaceLink(pathname, role)
  return (
    <div className="workspace-menu">
      <button
        ref={trigger}
        type="button"
        className="workspace-menu-trigger"
        aria-haspopup="dialog"
        aria-controls="workspace-navigation-drawer"
        onClick={() => dialog.current?.showModal()}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          aria-hidden="true"
        >
          <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
        </svg>
        <span>Workspace menu</span>
      </button>
      <dialog
        ref={dialog}
        id="workspace-navigation-drawer"
        className="workspace-drawer"
        aria-labelledby="workspace-drawer-title"
        onClose={() => trigger.current?.focus()}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close()
        }}
      >
        <div className="workspace-drawer-heading">
          <div>
            <LogoIcon size={28} />
            <h2 id="workspace-drawer-title">DigiAbroad workspace</h2>
            <p>All your preparation tools</p>
          </div>
          <button
            type="button"
            className="ui-button"
            data-variant="ghost"
            onClick={() => dialog.current?.close()}
            aria-label="Close workspace menu"
          >
            Close
          </button>
        </div>
        <nav aria-label="All workspace pages">
          {workspaceGroups(role).map((g) => (
            <div key={g.label}>
              <p>{g.label}</p>
              {g.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={current?.href === item.href ? 'page' : undefined}
                  onClick={() => dialog.current?.close()}
                >
                  <NavigationIcon item={item} />
                  {item.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </dialog>
    </div>
  )
}
const subscribeSidebar = (callback: () => void) => {
  window.addEventListener('storage', callback)
  window.addEventListener('abroados-sidebar-change', callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener('abroados-sidebar-change', callback)
  }
}
const readSidebar = () => {
  try {
    return localStorage.getItem('abroados-sidebar') === 'compact'
  } catch {
    return document.documentElement.dataset.sidebar === 'compact'
  }
}
export function Sidebar() {
  const compact = useSyncExternalStore(subscribeSidebar, readSidebar, () => false)
  useEffect(() => {
    document.documentElement.dataset.sidebar = compact ? 'compact' : 'expanded'
  }, [compact])
  const toggleSidebar = () => {
    const next = document.documentElement.dataset.sidebar === 'compact' ? 'expanded' : 'compact'
    document.documentElement.dataset.sidebar = next
    try {
      localStorage.setItem('abroados-sidebar', next)
    } catch {}
    window.dispatchEvent(new Event('abroados-sidebar-change'))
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
      aria-label={item.label}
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
          <LogoIcon size={34} />
          <div>
            <strong><Image unoptimized src="/branding/digiabroad/logos/wordmark.png" alt="DigiAbroad" width="785" height="156" style={{width:145,height:"auto"}} /></strong>
            <small>{staff ? 'REVIEW WORKSPACE' : 'STUDENT WORKSPACE'}</small>
          </div>
        </Link>
        <button
          className="sidebar-toggle"
          type="button"
          onClick={toggleSidebar}
          aria-label="Toggle sidebar compact mode"
          aria-expanded={!compact}
        >
          {compact ? 'Expand' : 'Collapse sidebar'}
        </button>
        <div className="sidebar-navigation">
          {groups.map((group, index) => {
            const active = group.items.some((item) => item.href === current?.href)
            // One-page groups are shown as a plain link; others open on demand.
            if (group.items.length === 1)
              return (
                <nav key={group.label} aria-label={group.label}>
                  {group.items.map(navLink)}
                </nav>
              )
            return (
              <details
                key={group.label}
                className="sidebar-group"
                open={compact || active}
                style={{ '--dot': groupColours[index % groupColours.length] } as CSSProperties}
              >
                <summary>
                  <i aria-hidden="true" />
                  <span>{group.label}</span>
                </summary>
                <nav aria-label={group.label}>{group.items.map(navLink)}</nav>
              </details>
            )
          })}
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
            {staff ? 'Account settings' : 'View fees & payments'}
          </Link>
        </div>
      </aside>
      <nav className="mobile-shortcuts" aria-label="Quick workspace navigation">
        {shortcuts.map(navLink)}
      </nav>
    </>
  )
}
