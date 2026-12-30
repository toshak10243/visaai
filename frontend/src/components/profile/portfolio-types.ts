export type Value = string | number | boolean | string[] | null
export type RecordData = Record<string, Value>
export type Field = {
  key: string
  label: string
  type: string
  options?: string[]
  required?: boolean
  min?: number
  max?: number
}
export type Section = {
  key: string
  title: string
  description: string
  multiple: boolean
  fields: Field[]
}
export type Portfolio = {
  legacy?: {
    annualBudgetInr?: number
    sourceOfFunds?: string
    careerGoals?: string
    priorRefusalDetails?: string
    academicGapMonths?: number
    workExperience?: {
      company: string
      role: string
      durationMonths: number
      description: string
    }[]
  }
  revision: number
  step: number
  completedAt: string | null
  account: {
    firstName: string
    lastName: string
    email: string
    phone: string | null
    isEmailVerified: boolean
  }
  schema: Section[]
  records: Record<string, RecordData[]>
  completion: {
    percentage: number
    sections: { key: string; label: string; complete: boolean; missing: string[] }[]
  }
}
