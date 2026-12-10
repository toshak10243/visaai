import {
  IsUUID,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsString,
  Length,
  IsIn,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
export class AssignConsultantDto {
  @IsUUID() studentId: string;
  @IsOptional() @IsUUID() consultantId?: string | null;
  @IsInt() @Min(0) @Max(2147483646) expectedRevision: number;
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(3, 1500)
  reason: string;
}
export class ConsultantPageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) page?: number;
}
export class DirectoryQuery extends ConsultantPageDto {
  @IsIn(['student', 'consultant']) role: 'student' | 'consultant';
  @IsOptional() @IsString() @Length(0, 100) search?: string;
}
