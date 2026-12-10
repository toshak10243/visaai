import { Type, Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsDefined,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const ELIGIBILITY_COUNTRIES = ['CA', 'AU', 'DE'] as const;
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
class SectionsDto {
  @IsOptional() @IsNumber() @Min(0) @Max(160) reading?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(160) writing?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(160) listening?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(160) speaking?: number;
}
class EnglishTestDto {
  @IsIn(['IELTS', 'TOEFL', 'PTE', 'Duolingo']) type:
    'IELTS' | 'TOEFL' | 'PTE' | 'Duolingo';
  @IsNumber() @Min(0) @Max(160) minimumScore: number;
  @IsInt() @Min(1) @Max(120) maximumAgeMonths: number;
  @IsOptional()
  @ValidateNested()
  @Type(() => SectionsDto)
  sections?: SectionsDto;
}
class CriteriaDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 150, { each: true })
  acceptedQualifications: string[];
  @IsIn(['percentage', '10_point', '4_point']) gradingScale:
    'percentage' | '10_point' | '4_point';
  @IsNumber() @Min(0) @Max(100) minimumAcademicScore: number;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => EnglishTestDto)
  englishTests: EnglishTestDto[];
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000000)
  annualTuitionInr: number;
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000000)
  annualLivingInr: number;
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000000)
  otherAnnualCostsInr: number;
  @IsString() @Transform(trim) @Length(10, 1500) budgetExplanation: string;
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(3, 500, { each: true })
  additionalRequirements: string[];
}
class SourceDto {
  @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: true })
  @Length(1, 1500)
  url: string;
  @IsString() @Transform(trim) @Length(5, 500) description: string;
}
export class CreateRuleSetDto {
  @IsIn(ELIGIBILITY_COUNTRIES) country: string;
  @IsString() @Transform(trim) @Length(2, 200) institution: string;
  @IsString() @Transform(trim) @Length(2, 200) programme: string;
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  intakeDate: string;
  @IsDefined() @ValidateNested() @Type(() => CriteriaDto) criteria: CriteriaDto;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => SourceDto)
  sources: SourceDto[];
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  verifiedOn: string;
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  validUntil: string;
}
export class PublishRuleDto {
  @IsBoolean() sourcesVerified: boolean;
}
export class AssessmentDto {
  @IsIn(ELIGIBILITY_COUNTRIES) country: string;
  @IsOptional() @IsUUID() ruleSetId?: string;
}
export class RuleQueryDto {
  @IsIn(ELIGIBILITY_COUNTRIES) country: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) page?: number;
}
