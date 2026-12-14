import { LegalPolicy } from '@/components/legal/LegalPolicy'
export const metadata = { title: 'Draft Privacy Policy', robots: { index: false, follow: false } }
export default function Privacy() {
  return <LegalPolicy kind="privacy" />
}
