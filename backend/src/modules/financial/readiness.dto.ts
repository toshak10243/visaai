import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class BudgetLineDto {
  @IsString() @MaxLength(80) label: string;
  // Minor units in the selected currency. No floating-point money inputs.
  @IsInt() @Min(0) @Max(100000000000) amountMinor: number;
}
export class FundingLineDto extends BudgetLineDto {
  @IsString() @MaxLength(80) reference: string;
  @IsIn(['savings', 'loan', 'scholarship', 'gic', 'blocked_account', 'other'])
  kind: string;
  @IsBoolean() confirmed: boolean;
}
export class ReadinessDto {
  @IsIn(['CA', 'AU', 'DE']) country: string;
  @IsIn(['INR', 'CAD', 'AUD', 'EUR']) currency: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => BudgetLineDto)
  costs: BudgetLineDto[];
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => FundingLineDto)
  funds: FundingLineDto[];
  @IsBoolean() costsComplete: boolean;
  @IsBoolean() balancesExcludeTransfers: boolean;
}
