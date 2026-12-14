'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { NotificationLink } from './NotificationLink';
import { WorkspaceMenu } from './Sidebar';
import { useAuthStore } from '@/store/auth.store';
import { useStudentProfile } from '@/components/providers/StudentProfileProvider';
import { assetUrl } from '@/lib/student-profile';
import {
  currentWorkspaceLink,
  destinationLabel,
} from '@/lib/workspace-navigation';
export function Header() {
  const user = useAuthStore((s) => s.user),
    { profile, error } = useStudentProfile(),
    router = useRouter(),
    pathname = usePathname(),
    [signingOut, setSigningOut] = useState(false);
  const staff = ['admin', 'consultant'].includes(user?.role || ''),
    current = currentWorkspaceLink(pathname, user?.role);
  async function logout() {
    setSigningOut(true);
    try {
      await useAuthStore.getState().logout();
      router.replace('/login');
    } catch {
      toast.error('Could not sign out. Check your connection and retry.');
    } finally {
      setSigningOut(false);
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
        <strong>
          {current?.label || (error ? 'Workspace' : 'Study preparation')}
        </strong>
      </div>
      <WorkspaceMenu />
      {!staff && (
        <Link href="/profile" className="header-completion">
          <span>
            Profile {profile ? profile.profileCompletionPercentage + '%' : '…'}
          </span>
          <progress
            value={profile?.profileCompletionPercentage || 0}
            max={100}
            aria-label="Profile completion"
          />
        </Link>
      )}
      <NotificationLink />
      <Link
        href="/settings"
        className="header-account"
        aria-label="Open your account settings"
      >
        {user?.avatarUrl ? (
          <Image
            src={assetUrl(user.avatarUrl)}
            width={36}
            height={36}
            unoptimized
            alt=""
          />
        ) : (
          <span className="account-initial" aria-hidden="true">
            {user?.firstName?.[0] || 'A'}
          </span>
        )}
        <span>
          <strong>
            {user?.firstName} {user?.lastName}
          </strong>
          <small>
            {user?.role === 'admin'
              ? 'Administrator'
              : user?.role === 'consultant'
                ? 'Consultant'
                : user?.email}
          </small>
        </span>
      </Link>
      <button
        className="ws-text-button header-signout"
        disabled={signingOut}
        onClick={() => void logout()}
      >
        {signingOut ? 'Signing out…' : 'Sign out'}
      </button>
    </header>
  );
}
