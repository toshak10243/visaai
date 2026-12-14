export type ReviewDecision = 'accepted' | 'correction_required' | 'unreadable'
export interface ReviewEvent {
  id: string
  action: string
  actorName: string
  reason: string | null
  revision: number
  createdAt: string
  snapshot: {
    confirmedFields?: Record<string, string>
    fields?: Record<string, string>
    fileHash?: string
    stage?: string
  }
}
export interface ReviewReport {
  intelligenceResultId?: string
  intelligenceSchema?: string
  checks?: {
    code: string
    status: 'consistent' | 'mismatch' | 'unknown'
    reason: string
    evidence: { line: number; text: string }[]
  }[]
  stage?: string
  rawText?: string
  fields?: Record<string, string>
  confirmedFields?: Record<string, string>
  findings?: string[]
  pageCount?: number
  provider?: string
  error?: string
  latestDecision?: {
    decision: ReviewDecision
    reason: string
    reviewerName: string
    reviewedAt: string
    scope: string
  }
}
export interface ReviewDocument {
  id: string
  title: string
  documentType: string
  mimeType: string
  originalFileName: string
  reviewRevision: number
  verificationReport: ReviewReport | null
  student: { id: string; name: string; email: string }
  history: ReviewEvent[]
}
export const reviewLabels: Record<string, string> = {
  review_requested: 'Awaiting consultant review',
  accepted: 'Accepted for preparation',
  correction_required: 'Corrections required',
  unreadable: 'Clearer scan required',
  awaiting_confirmation: 'Confirm extracted details',
  processing: 'Extracting text',
  uploaded: 'Uploaded',
  failed: 'Extraction failed',
  needs_clearer_scan: 'Clearer scan required',
}
export function documentNextAction(stage?: string) {
  if (stage === 'review_requested')
    return 'Your details are submitted. Wait for a consultant to review them.'
  if (stage === 'accepted')
    return 'Accepted for document preparation. Continue with your remaining documents. This does not confirm visa eligibility.'
  if (stage === 'correction_required')
    return 'Read the consultant’s reason, correct the details below and submit them again. If the file itself is wrong, upload a replacement document.'
  if (stage === 'unreadable' || stage === 'needs_clearer_scan')
    return 'Upload a new, clearer scan in the same category, extract its text and submit it for review.'
  if (stage === 'awaiting_confirmation')
    return 'Compare the extracted details with your original document, correct them and request review.'
  return 'Extract the document to begin review.'
}
