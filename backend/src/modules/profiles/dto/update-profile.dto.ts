import { IsString, IsOptional, IsNumber, IsBoolean, IsArray, Min, Max } from 'class-validator'

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  avatarUrl?: string

  @IsOptional()
  @IsString()
  degreeName?: string

  @IsOptional()
  @IsString()
  major?: string

  @IsOptional()
  @IsString()
  institutionName?: string

  @IsOptional()
  @IsNumber()
  graduationYear?: number

  @IsOptional()
  @IsNumber()
  gpaOrPercentage?: number

  @IsOptional()
  @IsString()
  gradingScale?: string // 10_point, percentage, 4_point

  @IsOptional()
  @IsString()
  englishTestType?: string // IELTS, TOEFL, PTE, Duolingo, Not Taken

  @IsOptional()
  @IsNumber()
  englishScore?: number

  @IsOptional()
  englishSectionScores?: {
    reading?: number
    writing?: number
    listening?: number
    speaking?: number
  }

  @IsOptional()
  @IsString()
  testDate?: string

  @IsOptional()
  @IsString()
  testExpiryDate?: string

  @IsOptional()
  @IsNumber()
  annualBudgetInr?: number

  @IsOptional()
  @IsString()
  sourceOfFunds?: string // self_funded, parents, loan, scholarship

  @IsOptional()
  @IsString()
  careerGoals?: string

  @IsOptional()
  @IsArray()
  workExperience?: Array<{
    company: string
    role: string
    durationMonths: number
    description: string
  }>

  @IsOptional()
  @IsBoolean()
  hasPriorRefusal?: boolean

  @IsOptional()
  @IsString()
  priorRefusalDetails?: string

  @IsOptional()
  @IsNumber()
  travelHistoryCount?: number

  @IsOptional()
  @IsBoolean()
  hasAcademicGap?: boolean

  @IsOptional()
  @IsNumber()
  academicGapMonths?: number

  @IsOptional()
  @IsString()
  targetCountry?: string // UK, Australia, USA, Canada, New Zealand
}

