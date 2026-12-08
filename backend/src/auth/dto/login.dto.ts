import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator'
import { Transform } from 'class-transformer'

export class LoginDto {
  @IsEmail({}, { message: 'Please enter a valid email address' })
  @Transform(({ value }) => value?.toLowerCase().trim())
  email: string

  @IsString({ message: 'Password is required' })
  @MinLength(1, { message: 'Password cannot be empty' })
  @MaxLength(100)
  password: string
}

export class RefreshTokenDto {
  // Refresh token comes from HttpOnly cookie — not request body
  // This DTO is a placeholder for future explicit refresh use
}

export class OtpVerifyDto {
  @IsString()
  @MinLength(6)
  @MaxLength(6)
  otp: string

  @IsString()
  sessionToken: string
}
