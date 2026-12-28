import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, MaxLength, Min } from 'class-validator'

export class CreateWritingDto {
  @IsIn(['sop', 'lor', 'cv']) kind: 'sop' | 'lor' | 'cv'
  @IsString() @Length(3, 200) title: string
}
export class SaveWritingDto {
  @IsString() @MaxLength(20000) content: string
  @IsOptional() @IsString() @MaxLength(200) recommender?: string
  @IsOptional() @IsBoolean() recommenderApproved?: boolean
  // The revision the editor was opened at; a newer one on the server blocks the save.
  @IsInt() @Min(1) revision: number
}
export class SubmitWritingDto {
  @IsInt() @Min(1) revision: number
}
export class ReviewWritingDto {
  @IsIn(['changes_requested', 'approved']) decision: 'changes_requested' | 'approved'
  @IsOptional() @IsString() @MaxLength(2000) comment?: string
  @IsInt() @Min(1) revision: number
}
