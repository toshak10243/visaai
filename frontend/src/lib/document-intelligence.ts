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
export type ResumeCorrections = Record<string, unknown>
export type OcrResult = {
  id: string
  jobId?: string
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
    pageClassifications?: { page: number; detectedType: string; reviewRequired: boolean }[]
    rawText: string
    pageCount: number | null
    status: string
    fields: OcrField[]
    understanding?: {
      schemaVersion: string
      classificationCandidates: {category:string;page:number;reviewRequired:boolean}[]
      languageCandidates: string[]
      sections: {title:string;source:OcrSource}[]
      keyValues: {label:string;value:string;source:OcrSource;relationship:string}[]
      entities: {type:string;original:string;normalized:string|null;source:OcrSource}[]
      limitations: string[]
    } | null
    timings?: Record<string,number>
    multiEngine?: {
      scope?: {kind:string;coverage?:string}
      rejectedTableCandidates?: {reason:string}[]
      status: string
      reasons?: string[]
      classificationConflict?: boolean
      secondaryType?: string
      fields: {
        field: string
        outcome: string
        candidates: {
          engine: string
          original: string | null
          normalized: string | null
          source: OcrSource | null
        }[]
      }[]
      tables: {
        secondaryIndex: number
        outcome: string
        candidate: { headers: string[]; rows: { cells: string[] }[]; page: number | null }
      }[]
    } | null
    pages: {
      number: number
      method: string
      text: string
      width: number | null
      height: number | null
      quality: {
        messages?: string[]
        regionRecovery?: {
          attemptedRegions: number
          automaticReplacement: false
          coordinateFrame: string
          observations: {
            tokenIndex: number
            original: { text: string; confidence?: number | null }
            originalRegion: number[]
            reason: string
            alternatives: { operation: string; tokens: { text: string; confidence?: number | null }[] }[]
          }[]
        }
      }
    }[]
    tables: {
      tableType?: string
      calculation?: {obtained:number|null;maximum:number|null;percentage:string|null;origin:string;scope:string;rowCount:number;maximumBasis:unknown;requiresReview:boolean}
      semester?: string | null
      continuationOf?: string
      mergedCells?: {
        row: number
        column: number
        columnSpan: number | null
        verticalMerge: boolean
      }[]
      page: number | null
      headers: string[]
      rows: { cells: string[]; uncertainColumns?: number[];source?:OcrSource;academicChecks?:{rule:string;outcome:string}[] }[]
      method: string
      reviewRequired: boolean
    }[]
    resume?: {
      schemaVersion: string
      education: {
        organization: string | null
        qualification: string | null
          gradeText?: string | null
        startMonth: string | null
        endMonth: string | null
        startYear?: number | null
        endYear?: number | null
        datePrecision?: string
        source: OcrSource
      }[]
      employment: {
        organization: string | null
        title: string | null
        startMonth: string | null
        endMonth: string | null
        startYear?: number | null
        endYear?: number | null
        datePrecision?: string
        current: boolean
        responsibilities: string[]
        source: OcrSource
      }[]
      skills: string[]
      projects: string[]
      certifications: string[]
      awards: string[]
      languages: string[]
      professionalLinks?: string[]
      skillCategories?: Record<string,string[]>
      sectionSources?: Record<string,OcrSource[]>
      experienceMonths: number | null
      experienceAsOf: string
      experienceMethod: string
      limitations: string[]
    } | null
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
  effective?: OcrResult['data']
  confirmedData?: OcrResult['data'] | null
  review: {
    documentClassification?: string | null
    corrections: Record<string, string | null>
    tableCorrections?: Record<string, string | null>
    resumeCorrections?: ResumeCorrections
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
