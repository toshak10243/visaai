'use client'
import { ProfileAvatar } from '@/components/profile/ProfileAvatar'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { NotificationLink } from './NotificationLink'
import { WorkspaceMenu } from './Sidebar'
import { useAuthStore } from '@/store/auth.store'
import { useStudentProfile } from '@/components/providers/StudentProfileProvider'
import { currentWorkspaceLink, destinationLabel } from '@/lib/workspace-navigation'
export function Header() {
  const user = useAuthStore((s) => s.user),
    { profile, error } = useStudentProfile(),
    router = useRouter(),
    pathname = usePathname(),
    [signingOut, setSigningOut] = useState(false)
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menu.current?.open) {
        menu.current.open = false
        menu.current.querySelector('summary')?.focus()
      }
    }
    const outside = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false
    }
    document.addEventListener('keydown', close)
    document.addEventListener('pointerdown', outside)
    return () => {
      document.removeEventListener('keydown', close)
      document.removeEventListener('pointerdown', outside)
    }
  }, [])
  const staff = ['admin', 'consultant'].includes(user?.role || ''),
    current = currentWorkspaceLink(pathname, user?.role)
  async function logout() {
    setSigningOut(true)
    try {
      await useAuthStore.getState().logout()
      router.replace('/login')
    } catch {
      toast.error('Could not sign out. Check your connection and retry.')
    } finally {
      setSigningOut(false)
    }
  }
  return (
    <header className="workspace-header">
      <div className="header-location">
        <span className="ws-muted">
          {staff
            ? 'Review workspace'
            : destinationLabel(profile?.targetCountry) || 'Student workspace'}
        </span>
        <strong>{current?.label ||
          (pathname === '/onboarding' ? 'My profile' : error ? 'Workspace' : 'Study preparation')}</strong>
      </div>
      <WorkspaceMenu />
      {!staff && (
        <Link href="/profile" className="header-completion">
          <span>Profile {profile ? profile.profileCompletionPercentage + '%' : '…'}</span>
          <progress
            value={profile?.profileCompletionPercentage || 0}
            max={100}
            aria-label="Profile completion"
          />
        </Link>
      )}
      <NotificationLink />
      <details ref={menu} className="account-dropdown">
        <summary className="header-account">
          <span className="sr-only">Open account menu for </span>
          <ProfileAvatar url={user?.avatarUrl} name={user?.firstName} />
          <span>
            <strong>
              {user?.firstName} {user?.lastName}
            </strong>
            <small>{staff ? user?.role : user?.email}</small>
          </span>
        </summary>
        <nav
          aria-label="Your account"
          onClick={() => {
            if (menu.current) menu.current.open = false
          }}
        >
          <strong>
            {user?.firstName} {user?.lastName}
          </strong>
          <small>{user?.email}</small>
          {!staff && <Link href="/profile">My profile</Link>}
          <Link href="/settings">Account settings</Link>
          <Link href="/settings/security">Account security</Link>
          <button className="ws-text-button" disabled={signingOut} onClick={() => void logout()}>
            {signingOut ? 'Signing out...' : 'Logout'}
          </button>
        </nav>
      </details>
    </header>
  )
}
