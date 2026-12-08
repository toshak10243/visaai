import { Suspense } from 'react'
import { ProfileEditor } from '@/components/profile/ProfileEditor'
export default function ProfilePage() {
  return <Suspense fallback={<p role="status">Loading profile...</p>}><ProfileEditor/></Suspense>
}
