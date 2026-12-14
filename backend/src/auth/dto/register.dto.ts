import {parsePhoneNumberFromString} from 'libphonenumber-js'
import {
  IsEmail,
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
  IsEnum,
  IsByteLength, IsPhoneNumber, Equals, IsBoolean,
} from 'class-validator'
import { Transform } from 'class-transformer'

export enum TargetCountry {
  CA  = 'CA',
  AU  = 'AU',
  IE = 'IE',
  AE = 'AE',
  GB = 'GB',
}

export class RegisterDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  @Transform(({ value }) => value?.trim())
  firstName: string

  @IsString()
  @IsOptional()
  @MaxLength(50)
  @Transform(({ value }) => value?.trim())
  lastName: string

  @IsEmail({}, { message: 'Invalid email' })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email: string

  @IsString()
  @Transform(({value})=>typeof value==='string' ? parsePhoneNumberFromString(value)?.number || value : value)
  @IsPhoneNumber(undefined, {message:'Enter an international phone number with country code'})
  phone: string

  @IsOptional()
  @IsEnum(TargetCountry, { message: 'Invalid country' })
  targetCountry?: TargetCountry

  @IsString() @MinLength(15) @IsByteLength(0,512)
  password: string

  @IsString() @MaxLength(100) termsVersion:string
  @IsString() @MaxLength(100) privacyVersion:string
  @Equals(true) termsAccepted: boolean
  @Equals(true) privacyAccepted: boolean
  @IsOptional() @IsBoolean() marketingConsent?: boolean
}
