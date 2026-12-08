import { Type, Transform } from 'class-transformer'
import { IsBoolean, IsByteLength, IsOptional, IsString, IsTimeZone, Matches, MaxLength, MinLength, ValidateNested, ValidateIf } from 'class-validator'

class NotificationPreferencesDto {
  @IsBoolean() email: boolean
  @IsBoolean() whatsapp: boolean
  @IsBoolean() inApp: boolean
}
export class AccountSettingsDto {
  @ValidateIf((_o, v) => v !== undefined) @IsString() @MinLength(2) @MaxLength(50)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) firstName?: string
  @ValidateIf((_o, v) => v !== undefined) @IsString() @MinLength(2) @MaxLength(50)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) lastName?: string
  @IsOptional() @IsString() @Matches(/^(?:\+91)?[6-9]\d{9}$|^$/, { message: 'Enter a valid Indian mobile number' }) phone?: string | null
  @ValidateIf((_o, v) => v !== undefined) @IsTimeZone() timezone?: string
  @ValidateIf((_o, v) => v !== undefined) @ValidateNested() @Type(() => NotificationPreferencesDto) notificationPreferences?: NotificationPreferencesDto
}
export class ChangePasswordDto {
  @IsString() @MinLength(1) @MaxLength(100) currentPassword: string
  @IsString() @MinLength(8) @IsByteLength(0, 72)
  @Matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, { message: 'Include an uppercase letter, number and special character' }) newPassword: string
}
