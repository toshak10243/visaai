import { Type } from 'class-transformer'
import { IsString, IsOptional, IsNumber, IsBoolean, IsArray, IsInt, IsIn, Min, Max, MaxLength, ValidateNested, IsDateString, ArrayMaxSize } from 'class-validator'

class SectionScoresDto {
  @IsOptional() @IsNumber() @Min(0) @Max(160) reading?: number
  @IsOptional() @IsNumber() @Min(0) @Max(160) writing?: number
  @IsOptional() @IsNumber() @Min(0) @Max(160) listening?: number
  @IsOptional() @IsNumber() @Min(0) @Max(160) speaking?: number
}
class WorkExperienceDto {
  @IsString() @MaxLength(150) company: string
  @IsString() @MaxLength(150) role: string
  @IsInt() @Min(0) @Max(600) durationMonths: number
  @IsString() @MaxLength(2000) description: string
}
export class UpdateProfileDto {
  @IsOptional() @IsString() @MaxLength(150) degreeName?: string | null
  @IsOptional() @IsString() @MaxLength(150) major?: string | null
  @IsOptional() @IsString() @MaxLength(255) institutionName?: string | null
  @IsOptional() @IsInt() @Min(1950) @Max(2100) graduationYear?: number | null
  @IsOptional() @IsNumber() @Min(0) @Max(100) gpaOrPercentage?: number | null
  @IsOptional() @IsIn(['10_point', 'percentage', '4_point']) gradingScale?: string
  @IsOptional() @IsIn(['IELTS', 'TOEFL', 'PTE', 'Duolingo', 'Not_Taken']) englishTestType?: string | null
  @IsOptional() @IsNumber() @Min(0) @Max(160) englishScore?: number | null
  @IsOptional() @ValidateNested() @Type(() => SectionScoresDto) englishSectionScores?: SectionScoresDto | null
  @IsOptional() @IsDateString({ strict: true }) testDate?: string | null
  @IsOptional() @IsNumber() @Min(0) @Max(9999999999) annualBudgetInr?: number
  @IsOptional() @IsIn(['', 'self_funded', 'parents', 'loan', 'scholarship', 'mixed']) sourceOfFunds?: string
  @IsOptional() @IsString() @MaxLength(5000) careerGoals?: string | null
  @IsOptional() @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => WorkExperienceDto) workExperience?: WorkExperienceDto[] | null
  @IsOptional() @IsBoolean() hasPriorRefusal?: boolean
  @IsOptional() @IsString() @MaxLength(5000) priorRefusalDetails?: string | null
  @IsOptional() @IsInt() @Min(0) @Max(500) travelHistoryCount?: number
  @IsOptional() @IsBoolean() hasAcademicGap?: boolean
  @IsOptional() @IsInt() @Min(0) @Max(600) academicGapMonths?: number
  @IsOptional() @IsIn(['', 'CA', 'DE', 'IE', 'Canada', 'Germany', 'Ireland', 'UK', 'USA', 'AU', 'Australia', 'NZ', 'New Zealand']) targetCountry?: string
  @IsOptional() @IsString() @MaxLength(255) targetUniversity?: string | null
  @IsOptional() @IsString() @MaxLength(255) targetCourse?: string | null
  @IsOptional() @IsDateString({ strict: true }) courseStartDate?: string | null
  @IsOptional() @IsDateString({ strict: true }) courseEndDate?: string | null
  @IsOptional() @IsInt() @Min(1) @Max(5) onboardingStep?: number
  @IsOptional() @IsBoolean() historyReviewed?: boolean
}
