import type { EligibilityRule } from './eligibility'
export const applicationStatuses = {
  preparing: 'Preparing',
  submitted: 'Submission recorded',
  additional_documents_required: 'Additional documents required',
  offer_received: 'Offer recorded',
  rejected: 'Rejection recorded',
  withdrawn: 'Withdrawal recorded',
} as const
export type ProgrammeStatus = keyof typeof applicationStatuses
export const nextStatuses: Record<ProgrammeStatus, ProgrammeStatus[]> = {
  preparing: ['submitted', 'withdrawn'],
  submitted: ['additional_documents_required', 'rejected', 'withdrawn'],
  additional_documents_required: ['submitted', 'rejected', 'withdrawn'],
  offer_received: ['withdrawn'],
  rejected: [],
  withdrawn: [],
}
export interface ApplicationTask {
  id: string
  title: string
  kind: 'deadline' | 'checklist'
  dueDate: string | null
  completed: boolean
}
export interface ProgrammeApplication {
  id: string
  userId: string
  // selfEntered records have only the name, institution, country and intake.
  programme: EligibilityRule & { selfEntered?: boolean }
  status: ProgrammeStatus
  revision: number
  createdAt: string
  updatedAt: string
  offer: {
    type: 'conditional' | 'unconditional'
    conditions: string[]
    acceptanceDeadline: string | null
    reference: string
    notes: string
  } | null
  tasks?: ApplicationTask[]
}
export interface ApplicationEvent {
  id: string
  actorId: string
  revision: number
  type: string
  reason: string
  payload: Record<string, unknown>
  createdAt: string
}
export interface ApplicationEvents {
  items: ApplicationEvent[]
  total: number
  page: number
  pageSize: number
}
