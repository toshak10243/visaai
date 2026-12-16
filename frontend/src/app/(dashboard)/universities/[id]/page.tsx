import Discovery from '@/components/discovery/Discovery'
export default async function ProgrammePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <Discovery programmeId={id} />
}
