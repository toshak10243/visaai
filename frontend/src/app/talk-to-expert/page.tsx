import type { Metadata } from 'next'
import { EnquiryForm } from '@/components/leads/EnquiryForm'

export const metadata: Metadata = { title: 'Talk to an expert | DigiAbroad' }

export default function Page() {
  return <EnquiryForm />
}
