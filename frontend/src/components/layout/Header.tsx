'use client'
import {NotificationLink} from './NotificationLink'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuthStore } from '@/store/auth.store'
import { useStudentProfile } from '@/components/providers/StudentProfileProvider'
import { assetUrl } from '@/lib/student-profile'

export function Header() {
  const user = useAuthStore(s => s.user)
  const {profile,error} = useStudentProfile()
  const router = useRouter()
  async function logout() {
    try {await useAuthStore.getState().logout();router.replace('/login')}
    catch {toast.error('Could not sign out. Check your connection and retry.')}
  }
  return <header className="workspace-header">
    <div><span className="ws-muted">Destination</span><strong>{profile?.targetCountry || (error ? 'Unavailable' : 'Not selected')}</strong></div>
    <Link href="/profile" className="header-completion"><span>Profile {profile ? profile.profileCompletionPercentage+'%' : '...'}</span><progress value={profile?.profileCompletionPercentage || 0} max={100} aria-label="Profile completion"/></Link>
    <Link href="/settings" className="header-account">{user?.avatarUrl ? <Image src={assetUrl(user.avatarUrl)} width={36} height={36} unoptimized alt="Your profile"/> : <span className="account-initial">{user?.firstName[0]}</span>}<span><strong>{user?.firstName} {user?.lastName}</strong><small>{user?.email}</small></span></Link>
    <NotificationLink/><button className="ws-text-button header-signout" onClick={() => void logout()}>Sign out</button>
  </header>
}
