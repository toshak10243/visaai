import { Type, Transform } from 'class-transformer';
import {
  IsUUID,
  IsString,
  Length,
  IsInt,
  Min,
  Max,
  IsIn,
  IsOptional,
  IsDateString,
  Matches,
  IsArray,
  ArrayMaxSize,
  IsBoolean,
} from 'class-validator';
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
export class CreateProgrammeApplicationDto {
  @IsUUID() shortlistId: string;
}
export class ManualApplicationDto {
  @IsString() @Transform(trim) @Length(2, 200) institution: string;
  @IsString() @Transform(trim) @Length(2, 200) programme: string;
  @IsIn(['CA', 'IE', 'AE', 'AU', 'GB']) country: string;
  @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) intakeDate: string;
}
export class RevisionDto {
  @IsInt() @Min(1) @Max(2147483646) revision: number;
  @IsString() @Transform(trim) @Length(3, 1500) reason: string;
}
export class ChangeProgrammeStatusDto extends RevisionDto {
  @IsIn(['submitted', 'additional_documents_required', 'rejected', 'withdrawn'])
  status:
    'submitted' | 'additional_documents_required' | 'rejected' | 'withdrawn';
}
export class AddApplicationTaskDto extends RevisionDto {
  @IsString() @Transform(trim) @Length(3, 200) title: string;
  @IsIn(['deadline', 'checklist']) kind: 'deadline' | 'checklist';
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dueDate?: string;
}
export class CompleteApplicationTaskDto extends RevisionDto {
  @IsBoolean() completed: boolean;
}
export class AddCommunicationDto extends RevisionDto {
  @IsIn(['email', 'phone', 'portal', 'other']) channel: string;
  @IsIn(['incoming', 'outgoing', 'note']) direction: string;
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  occurredOn: string;
  @IsString() @Transform(trim) @Length(3, 200) subject: string;
  @IsString() @Transform(trim) @Length(3, 4000) body: string;
}
export class RecordOfferDto extends RevisionDto {
  @IsIn(['conditional', 'unconditional']) type: 'conditional' | 'unconditional';
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(3, 500, { each: true })
  conditions: string[];
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  acceptanceDeadline?: string;
  @IsString() @Transform(trim) @Length(3, 200) reference: string;
  @IsString() @Transform(trim) @Length(3, 2000) notes: string;
}
export class EventPageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) page?: number;
}
