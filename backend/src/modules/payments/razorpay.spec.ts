import { createHmac } from 'crypto';
import { validSignature } from './razorpay.client';
import { addPlanMonths, paidPlans } from './payments.service';
import {
  emailErrorCode,
  retryDelay,
} from '../notifications/business-email.service';
import { RazorpayClient } from './razorpay.client';
import { ConfigService } from '@nestjs/config';
describe('payment and delivery primitives', () => {
  it('blocks live checkout until commercial policy is approved', () => {
    const config = new ConfigService({
      RAZORPAY_KEY_ID: 'rzp_live_synthetic',
      RAZORPAY_KEY_SECRET: 'synthetic-secret',
      RAZORPAY_WEBHOOK_SECRET: 'synthetic-webhook',
    });
    expect(new RazorpayClient(config).ready()).toBe(false);
  });
  it('allows configured development test checkout without enabling live sales', () => {
    const config = new ConfigService({
      NODE_ENV: 'development',
      RAZORPAY_KEY_ID: 'rzp_test_synthetic',
      RAZORPAY_KEY_SECRET: 'synthetic-secret',
      RAZORPAY_WEBHOOK_SECRET: 'synthetic-webhook',
    });
    expect(new RazorpayClient(config).ready()).toBe(true);
  });
  it('does not allow test keys in production', () => {
    const config = new ConfigService({
      NODE_ENV: 'production',
      RAZORPAY_KEY_ID: 'rzp_test_synthetic',
      RAZORPAY_KEY_SECRET: 'synthetic-secret',
      RAZORPAY_WEBHOOK_SECRET: 'synthetic-webhook',
    });
    expect(new RazorpayClient(config).ready()).toBe(false);
  });
  it('uses a server-fixed INR paise price', () => {
    expect(paidPlans.starter.amount).toBe(99900);
    expect(paidPlans.pro.amount).toBe(199900);
  });
  it('authenticates exact raw bytes', () => {
    const raw = Buffer.from('{"ok": true}'),
      sig = createHmac('sha256', 'synthetic').update(raw).digest('hex');
    expect(validSignature(raw, sig, 'synthetic')).toBe(true);
    expect(validSignature('{"ok":true}', sig, 'synthetic')).toBe(false);
    expect(validSignature(raw, sig, 'wrong')).toBe(false);
  });
  it.each(['', 'bad', 'f'.repeat(63), 'g'.repeat(64)])(
    'rejects malformed signature %s',
    (signature) =>
      expect(validSignature('raw', signature, 'synthetic')).toBe(false),
  );
  it('clamps plan periods at month end', () => {
    expect(
      addPlanMonths(new Date('2026-08-31T12:00:00Z'), 6).toISOString(),
    ).toBe('2027-02-28T12:00:00.000Z');
    expect(
      addPlanMonths(new Date('2026-12-10'), 30).toISOString().slice(0, 10),
    ).toBe('2029-06-10');
  });
  it('uses bounded exponential retries', () => {
    expect(retryDelay(1)).toBe(60000);
    expect(retryDelay(3)).toBe(240000);
    expect(retryDelay(100)).toBe(3600000);
  });
  it('keeps SMTP credentials, recipients and raw errors out of result codes', () => {
    expect(emailErrorCode({ code: 'EAUTH', message: 'private' })).toBe(
      'SMTP_AUTH',
    );
    expect(emailErrorCode({ responseCode: 550 })).toBe('SMTP_REJECTED');
    expect(emailErrorCode(new Error('private'))).toBe('SMTP_TEMPORARY');
  });
});
