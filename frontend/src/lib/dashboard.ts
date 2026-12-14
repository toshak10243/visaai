import type { StudentProfile } from './student-profile'

export interface Summary {
  documentReviews?: {
    pending: number
    accepted: number
    needsAction: number
    items: {
      id: string
      title: string
      stage: string
      reason: string | null
    }[]
  }
  profile: StudentProfile
  stats: {
    uploadedDocuments: number
    checklistItems: number
    completedChecklistItems: number
  }
  recentDocuments: {
    id: string
    title: string
    status: string
    updatedAt: string
  }[]
  applications: {
    id: string
    targetCountry: string
    targetCourse: string | null
    status: string
  }[]
  deadlines: {
    id: string
    title: string
    category: string
    deadlineDate: string
  }[]
  nextSteps: { label: string; detail: string; href: string }[]
}
