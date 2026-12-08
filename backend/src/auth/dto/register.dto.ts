import {
  IsEmail,
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
  Matches,
  IsEnum,
  IsByteLength,
} from 'class-validator'
import { Transform } from 'class-transformer'

export enum TargetCountry {
  UK  = 'UK',
  USA = 'USA',
  CA  = 'CA',
  AU  = 'AU',
  NZ  = 'NZ',
  DE  = 'DE',
  IE  = 'IE',
}

export class RegisterDto {
  @IsString()
  @MinLength(2, { message: 'First name min 2 chars' })
  @MaxLength(50)
  @Transform(({ value }) => value?.trim())
  firstName: string

  @IsString()
  @MinLength(2, { message: 'Last name min 2 chars' })
  @MaxLength(50)
  @Transform(({ value }) => value?.trim())
  lastName: string

  @IsEmail({}, { message: 'Invalid email' })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email: string

  @IsOptional()
  @IsString()
  @Matches(/^(\+91)?[6-9]\d{9}$/, { message: 'Invalid Indian phone number' })
  phone?: string

  @IsOptional()
  @IsEnum(TargetCountry, { message: 'Invalid country' })
  targetCountry?: TargetCountry

  @IsString()
  @MinLength(8, { message: 'Password min 8 characters' })
  @IsByteLength(0, 72, { message: 'Password must fit within 72 UTF-8 bytes' })
  @Matches(/[A-Z]/, { message: 'Password must have an uppercase letter' })
  @Matches(/[0-9]/, { message: 'Password must have a number' })
  @Matches(/[^A-Za-z0-9]/, { message: 'Password must have a special character' })
  password: string
}
