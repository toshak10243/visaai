import { IsIn, IsUUID, IsString, Matches, Length } from 'class-validator';
export class CreateOrderDto {
  @IsIn(['starter', 'pro']) plan: 'starter' | 'pro';
  @IsUUID() requestKey: string;
}
export class VerifyOrderDto {
  @IsString()
  @Matches(/^order_[A-Za-z0-9]+$/)
  @Length(7, 100)
  razorpay_order_id: string;
  @IsString()
  @Matches(/^pay_[A-Za-z0-9]+$/)
  @Length(5, 100)
  razorpay_payment_id: string;
  @IsString() @Matches(/^[a-f0-9]{64}$/) razorpay_signature: string;
}
