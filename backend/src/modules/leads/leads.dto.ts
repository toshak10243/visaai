import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator'

export const COUNTRIES = ['CA', 'IE', 'AE', 'AU', 'GB']
export const STATUSES = ['new', 'contacted', 'serious', 'closed']
export const SOURCES = ['website', 'referral', 'social', 'partner', 'seminar']

export class EnquiryDto {
  @IsString() @Length(2, 120) name: string
  @IsString() @Length(8, 20) phone: string
  @IsOptional() @IsEmail() @MaxLength(200) email?: string
  @IsOptional() @IsIn(COUNTRIES) country?: string
  @IsOptional() @IsString() @MaxLength(60) intake?: string
  @IsOptional() @IsString() @MaxLength(1000) message?: string
  @IsBoolean() consent: boolean
  // Hidden field that people never see. Bots tend to fill it.
  @IsOptional() @IsString() @MaxLength(200) website?: string
}
export class StaffLeadDto extends EnquiryDto {
  @IsIn(SOURCES) source: string
}
export class UpdateLeadDto {
  @IsOptional() @IsIn(STATUSES) status?: string
  @IsOptional() @IsUUID() mentorId?: string
}
export class AddNoteDto {
  @IsString() @Length(2, 2000) note: string
}
