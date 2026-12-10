import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
export function validSignature(
  body: string | Buffer,
  signature: string,
  secret: string,
) {
  if (typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature))
    return false;
  return timingSafeEqual(
    Buffer.from(createHmac('sha256', secret).update(body).digest('hex'), 'hex'),
    Buffer.from(signature, 'hex'),
  );
}
export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  status: string;
  amount_paid: number;
  receipt?: string;
}
export interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  captured: boolean;
  amount_refunded: number;
}
@Injectable()
export class RazorpayClient {
  constructor(private readonly config: ConfigService) {}
  ready() {
    const key = this.config.get<string>('RAZORPAY_KEY_ID') || '';
    if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(key)) return false;
    if (
      this.config.get('NODE_ENV') === 'production' &&
      key.startsWith('rzp_test_')
    )
      return false;
    if (
      key.startsWith('rzp_live_') &&
      (this.config.get('LIVE_SALES_ENABLED') !== 'true' ||
        !this.config.get<string>('COMMERCIAL_POLICY_VERSION')?.trim())
    )
      return false;
    return [
      'RAZORPAY_KEY_ID',
      'RAZORPAY_KEY_SECRET',
      'RAZORPAY_WEBHOOK_SECRET',
    ].every((k) => {
      const value = this.config.get<string>(k);
      return !!value && !/your_|placeholder/.test(value);
    });
  }
  key() {
    return this.config.get<string>('RAZORPAY_KEY_ID')!;
  }
  secret() {
    return this.config.get<string>('RAZORPAY_KEY_SECRET')!;
  }
  webhookSecret() {
    const value = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (!value || /your_|placeholder/.test(value))
      throw new ServiceUnavailableException(
        'Razorpay webhook configuration is incomplete',
      );
    return value;
  }
  private async request<T>(
    path: string,
    body?: Record<string, unknown>,
  ): Promise<T> {
    if (!this.ready())
      throw new ServiceUnavailableException(
        'Razorpay keys are not configured. No payment has been initiated.',
      );
    try {
      const response = await fetch('https://api.razorpay.com/v1/' + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          Authorization:
            'Basic ' +
            Buffer.from(this.key() + ':' + this.secret()).toString('base64'),
          'Content-Type': 'application/json',
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error('Provider request failed');
      return (await response.json()) as T;
    } catch {
      throw new ServiceUnavailableException(
        'Razorpay could not confirm this request. Refresh payment history before retrying.',
      );
    }
  }
  create(amount: number, receipt: string) {
    return this.request<RazorpayOrder>('orders', {
      amount,
      currency: 'INR',
      receipt,
      partial_payment: false,
    });
  }
  order(id: string) {
    if (!/^order_[A-Za-z0-9]+$/.test(id))
      throw new ServiceUnavailableException('Invalid provider order reference');
    return this.request<RazorpayOrder>('orders/' + id);
  }
  payment(id: string) {
    if (!/^pay_[A-Za-z0-9]+$/.test(id))
      throw new ServiceUnavailableException(
        'Invalid provider payment reference',
      );
    return this.request<RazorpayPayment>('payments/' + id);
  }
  payments(orderId: string) {
    return this.request<{ items: RazorpayPayment[] }>(
      'orders/' + orderId + '/payments',
    );
  }
}
