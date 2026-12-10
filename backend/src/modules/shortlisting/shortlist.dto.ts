import {
  IsIn,
  IsOptional,
  IsString,
  Length,
  IsInt,
  Min,
  Max,
  IsUUID,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  ArrayUnique,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
export class CatalogueQuery {
  @IsIn(['CA', 'AU', 'DE']) country: string;
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(0, 100)
  search?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) page?: number;
}
export class SaveProgrammeDto {
  @IsUUID() ruleSetId: string;
}
export class CompareProgrammesDto {
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  ids: string[];
}
