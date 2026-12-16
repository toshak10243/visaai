import { Suspense } from 'react'
import VisaPreparation from '@/components/visa/VisaPreparation'
export default function Page() {
  return (
    <Suspense fallback={<p>Loading visa preparation…</p>}>
      <VisaPreparation />
    </Suspense>
  )
}
