import { Suspense } from 'react'
import { ProfileEditor } from '@/components/profile/ProfileEditor'
export default function OnboardingPage() {
  return <Suspense fallback={<p role="status">Loading onboarding...</p>}><ProfileEditor wizard/></Suspense>
}
