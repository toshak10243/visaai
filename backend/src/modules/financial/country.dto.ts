import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { FundingLineDto } from './readiness.dto';
export class CountryFinancialDto {
  @IsIn(['CA', 'AU', 'DE']) country: 'CA' | 'AU' | 'DE';
  @IsIn(['CAD', 'AUD', 'EUR']) currency: string;
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  applicationDate: string;
  @IsInt() @Min(1) @Max(20) familySize: number; // Applicant included.
  @IsInt() @Min(1) @Max(3650) stayDays: number;
  @IsIn(['available_funds', 'blocked_account', 'seeking_place', 'alternative'])
  route: string;
  @IsOptional() @IsBoolean() quebec?: boolean;
  @IsOptional() @IsBoolean() applyingOffshore?: boolean;
  @IsInt() @Min(0) @Max(100000000000) unpaidTuitionMinor: number;
  @IsInt() @Min(0) @Max(100000000000) travelMinor: number;
  @IsInt() @Min(0) @Max(100000000000) otherCostsMinor: number;
  @IsOptional() @IsInt() @Min(1) @Max(9) seekingMonths?: number;
  @IsBoolean() costsComplete: boolean;
  @IsBoolean() balancesExcludeTransfers: boolean;
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => FundingLineDto)
  funds: FundingLineDto[];
}
