import {parsePhoneNumberFromString} from 'libphonenumber-js'
import { Type, Transform } from 'class-transformer'
import { IsBoolean, IsByteLength, IsOptional, IsString, IsTimeZone, MaxLength, MinLength, ValidateNested, ValidateIf, IsPhoneNumber } from 'class-validator'

class NotificationPreferencesDto {
  @IsBoolean() email: boolean
  @IsBoolean() whatsapp: boolean
  @IsBoolean() inApp: boolean
}
export class AccountSettingsDto {
  @IsOptional() @IsString() @MaxLength(512) currentPassword?:string
  @ValidateIf((_o, v) => v !== undefined) @IsString() @MinLength(1) @MaxLength(50)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) firstName?: string
  @ValidateIf((_o, v) => v !== undefined) @IsString() @MaxLength(50)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) lastName?: string
  @IsOptional() @IsString() @Transform(({value})=>typeof value==='string' ? parsePhoneNumberFromString(value)?.number || value : value) @IsPhoneNumber() phone?: string | null
  @ValidateIf((_o, v) => v !== undefined) @IsTimeZone() timezone?: string
  @ValidateIf((_o, v) => v !== undefined) @ValidateNested() @Type(() => NotificationPreferencesDto) notificationPreferences?: NotificationPreferencesDto
}
export class ChangePasswordDto {
  @IsString() @MinLength(1) @MaxLength(512) currentPassword: string
  @IsString() @MinLength(15) @IsByteLength(0, 512) newPassword: string
}
