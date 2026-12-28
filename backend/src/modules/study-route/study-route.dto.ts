import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator'

export class ChooseRouteDto {
  @IsIn(['partner', 'own']) route: 'partner' | 'own'
  @IsOptional() @IsUUID() partnerUniversityId?: string
}
export class AddPartnerDto {
  @IsString() @Length(3, 200) name: string
  @IsIn(['CA', 'IE', 'AE', 'AU', 'GB']) country: string
}
export class SetPartnerActiveDto {
  @IsBoolean() active: boolean
}
