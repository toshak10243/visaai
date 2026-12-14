import { LegalPolicy } from '@/components/legal/LegalPolicy'
export const metadata = { title: 'Draft Terms of Service', robots: { index: false, follow: false } }
export default function Terms() {
  return <LegalPolicy kind="terms" />
}
