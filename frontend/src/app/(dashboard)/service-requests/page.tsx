import { ServiceDesk } from '@/components/services/ServiceDesk'

export default function Page() {
  return <ServiceDesk title="Student requests" services={['visa', 'loan', 'forex', 'ielts', 'accommodation', 'predeparture', 'academic', 'job']} />
}
