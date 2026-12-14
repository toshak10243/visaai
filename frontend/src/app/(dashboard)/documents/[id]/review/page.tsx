import { IntelligenceReview } from '@/components/documents/IntelligenceReview'
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <IntelligenceReview documentId={id} />
}
