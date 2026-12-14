export type OcrSource = {
  page: number | null
  span: [number, number] | null
  text: string
  bbox: number[][] | null
  confidence: number | null
  method: string
}
export type OcrField = {
  key: string
  label: string
  original: string | null
  normalized: string | null
  dataType: string
  source: OcrSource | null
  origin: 'extracted' | 'missing' | 'calculated'
  reviewRequired: boolean
}
export type OcrFinding = {
  ruleId: string
  ruleVersion: string
  severity: string
  field: string | null
  message: string
  expected: string | null
}
export type OcrResult = {
  id: string
  versionId: string
  mime: string
  currentVersion: boolean
  revision: number
  reviewStatus: string
  createdAt: string
  data: {
    schemaVersion: 'ocr-v2'
    detectedType: string
    selectedType: string
    rawText: string
    pageCount: number | null
    status: string
    fields: OcrField[]
    pages: {
      number: number
      method: string
      text: string
      width: number | null
      height: number | null
      quality: { messages?: string[] }
    }[]
    tables: {
      page: number | null
      headers: string[]
      rows: { cells: string[] }[]
      method: string
      reviewRequired: boolean
    }[]
    findings: OcrFinding[]
    limitations: string[]
    profileComparisons: {
      field: string
      documentValue: string | null
      profileValue: string | null
      outcome: string
    }[]
    crossDocumentComparisons: { field: string; otherVersionId: string; outcome: string }[]
    aiFallback: { enabled: false; status: string }
  }
  review: {
    corrections: Record<string, string | null>
    tableCorrections?: Record<string, string | null>
    note?: string
    action: string
  }
}
export type OcrJob = {
  id: string
  versionId: string
  status: string
  stage: string
  progress_page: number
  total_pages: number | null
  attempts: number
  errorCode: string | null
  createdAt: string
}
