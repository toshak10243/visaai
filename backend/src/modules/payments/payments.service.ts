import {
  Injectable,
  BadRequestException,
  NotFoundException,
  GoneException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment, PaymentStatus } from './entities/payment.entity';
import { User, SubscriptionPlan } from '../users/entities/user.entity';
import { RazorpayCheckout } from './razorpay-checkout.entity';
import { RazorpayClient, validSignature } from './razorpay.client';
import { CreateOrderDto, VerifyOrderDto } from './razorpay.dto';
import { emitNotification } from '../notifications/notification-events';
import {
  DocumentUsagePolicy,
  DocumentUsageEntitlement,
} from '../documents/usage.entity';
import { enforcementEnabled } from '../documents/usage-policy';
export const paidPlans = {
  starter: { amount: 99900, months: 6, name: 'Document preparation' },
  pro: { amount: 199900, months: 30, name: 'Visa and university preparation' },
} as const;
export function addPlanMonths(date: Date, months: number) {
  const month = date.getUTCMonth() + months,
    lastDay = new Date(
      Date.UTC(date.getUTCFullYear(), month + 1, 0),
    ).getUTCDate();
  const result = new Date(date);
  result.setUTCDate(1);
  result.setUTCMonth(month);
  result.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return result;
}
@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    private readonly razorpay: RazorpayClient,
  ) {}
  async getMyPlan(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    const legacyReview = user.plan !== 'free' && !user.planExpiresAt;
    const active = !!user.planExpiresAt && user.planExpiresAt > new Date();
    const policyRepo =
      this.paymentRepo.manager.getRepository(DocumentUsagePolicy);
    const policyRows = await Promise.all(
      ['starter', 'pro'].map((plan) =>
        policyRepo.findOne({
          where: { plan },
          order: { createdAt: 'DESC', id: 'DESC' },
        }),
      ),
    );
    const policies = Object.fromEntries(
      ['starter', 'pro'].map((plan, index) => [
        plan,
        policyRows[index]
          ? {
              version: policyRows[index]!.version,
              policyUrl: policyRows[index]!.policyUrl,
              limits: policyRows[index]!.limits,
            }
          : null,
      ]),
    );
    const policiesRequired =
      enforcementEnabled() ||
      (this.razorpay.ready() && this.razorpay.key().startsWith('rzp_live_'));
    const checkoutReady =
      this.razorpay.ready() &&
      (!policiesRequired || policyRows.some((p) => !!p));
    return {
      currentPlan: active ? user.plan : 'free',
      planStartedAt: user.planStartedAt,
      planExpiresAt: user.planExpiresAt,
      legacyReview,
      checkoutReady,
      policies,
      policiesRequired,
      checkoutBlockedReason: !this.razorpay.ready()
        ? 'Payment setup is pending. Checkout is currently unavailable.'
        : !checkoutReady
          ? 'Company-approved service limits are pending. Checkout is currently unavailable.'
          : null,
      mode: this.razorpay.ready()
        ? this.razorpay.key().startsWith('rzp_test_')
          ? 'test'
          : 'live'
        : 'unconfigured',
      payments: await this.paymentRepo.find({
        where: { userId },
        order: { createdAt: 'DESC' },
        take: 30,
      }),
      checkouts: await this.paymentRepo.manager
        .getRepository(RazorpayCheckout)
        .find({ where: { userId }, order: { createdAt: 'DESC' }, take: 30 }),
    };
  }
  upgradePlan(_userId: string, _plan: unknown) {
    throw new GoneException(
      'Simulated plan upgrades are disabled. Use verified Razorpay checkout.',
    );
  }
  async createOrder(userId: string, input: CreateOrderDto) {
    if (!this.razorpay.ready())
      throw new ServiceUnavailableException(
        'Razorpay keys are not configured. No payment has been initiated.',
      );
    return this.paymentRepo.manager.transaction(async (manager) => {
      const policy = await manager.getRepository(DocumentUsagePolicy).findOne({
        where: { plan: input.plan },
        order: { createdAt: 'DESC', id: 'DESC' },
      });
      if (
        (enforcementEnabled() || this.razorpay.key().startsWith('rzp_live_')) &&
        !policy
      )
        throw new ServiceUnavailableException(
          'Commercial document limits must be approved before checkout.',
        );
      const user = await manager.getRepository(User).findOne({
        where: { id: userId, isActive: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('User not found');
      const repo = manager.getRepository(RazorpayCheckout),
        existing = await repo.findOne({
          where: { userId, requestKey: input.requestKey },
        });
      if (existing) {
        if (existing.plan !== input.plan)
          throw new BadRequestException(
            'Checkout request key is already used for a different plan',
          );
        return this.orderResponse(existing);
      }
      if (user.plan !== 'free' && !user.planExpiresAt)
        throw new BadRequestException(
          'Your existing plan needs reconciliation before another purchase',
        );
      if (
        user.planExpiresAt &&
        user.planExpiresAt > new Date() &&
        (user.plan === input.plan ||
          user.plan === 'pro' ||
          user.plan === 'premium')
      )
        throw new BadRequestException(
          'That plan or a higher plan is already active',
        );
      const recent = await repo.findOne({
        where: { userId, plan: input.plan, status: 'created' },
        order: { createdAt: 'DESC' },
      });
      if (recent && recent.policyVersion===(policy?.version||null) && Date.now() - recent.createdAt.getTime() < 15 * 60000)
        return this.orderResponse(recent);
      const amount = paidPlans[input.plan].amount;
      const order = await this.razorpay.create(amount, input.requestKey);
      if (
        !/^order_[A-Za-z0-9]+$/.test(order.id) ||
        order.amount !== amount ||
        order.currency !== 'INR'
      )
        throw new ServiceUnavailableException(
          'Provider order did not match the requested plan',
        );
      return this.orderResponse(
        await repo.save(
          repo.create({
            userId,
            requestKey: input.requestKey,
            plan: input.plan,
            amountPaise: amount,
            policyVersion: policy?.version || null,
            orderId: order.id,
            paymentId: null,
            status: 'created',
            appliedAt: null,
          }),
        ),
      );
    });
  }
  private orderResponse(order: RazorpayCheckout) {
    return {
      keyId: this.razorpay.key(),
      orderId: order.orderId,
      amount: order.amountPaise,
      currency: 'INR',
      plan: order.plan,
      status: order.status,
      policyVersion:order.policyVersion,
    };
  }
  async verify(userId: string, input: VerifyOrderDto) {
    const checkout = await this.paymentRepo.manager
      .getRepository(RazorpayCheckout)
      .findOne({ where: { userId, orderId: input.razorpay_order_id } });
    if (!checkout) throw new NotFoundException('Payment order not found');
    if (
      !this.razorpay.ready() ||
      !validSignature(
        checkout.orderId + '|' + input.razorpay_payment_id,
        input.razorpay_signature,
        this.razorpay.secret(),
      )
    )
      throw new BadRequestException('Payment signature verification failed');
    return this.confirm(checkout, input.razorpay_payment_id);
  }
  async reconcile(userId: string, orderId: string) {
    const checkout = await this.paymentRepo.manager
      .getRepository(RazorpayCheckout)
      .findOne({ where: { userId, orderId } });
    if (!checkout) throw new NotFoundException('Payment order not found');
    if (checkout.status !== 'created') return { status: checkout.status };
    const result = await this.razorpay.payments(orderId);
    const payment = result.items.find((p) => p.status === 'captured');
    if (!payment) return { status: 'pending' };
    return this.confirm(checkout, payment.id);
  }
  private async confirm(checkout: RazorpayCheckout, paymentId: string) {
    const [payment, order] = await Promise.all([
      this.razorpay.payment(paymentId),
      this.razorpay.order(checkout.orderId),
    ]);
    if (
      payment.order_id !== checkout.orderId ||
      payment.id !== paymentId ||
      order.id !== checkout.orderId ||
      payment.amount !== checkout.amountPaise ||
      order.amount !== checkout.amountPaise ||
      payment.currency !== 'INR' ||
      order.currency !== 'INR'
    )
      throw new BadRequestException(
        'Provider payment details do not match this order',
      );
    if (payment.amount_refunded > 0)
      throw new BadRequestException('Refunded payment requires reconciliation');
    if (
      payment.status !== 'captured' ||
      !payment.captured ||
      order.status !== 'paid' ||
      order.amount_paid !== checkout.amountPaise
    )
      return { status: 'pending' };
    return this.paymentRepo.manager.transaction(async (manager) => {
      const user = await manager.getRepository(User).findOne({
        where: { id: checkout.userId, isActive: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('Active account not found');
      const repo = manager.getRepository(RazorpayCheckout),
        current = await repo.findOneOrFail({
          where: { id: checkout.id },
          lock: { mode: 'pessimistic_write' },
        });
      if (current.status !== 'created') return { status: current.status };
      const active = !!user.planExpiresAt && user.planExpiresAt > new Date();
      const policy = current.policyVersion
        ? await manager.getRepository(DocumentUsagePolicy).findOne({
            where: { version: current.policyVersion, plan: current.plan },
          })
        : null;
      const duplicate =
        (enforcementEnabled() && !policy) ||
        (active &&
          (user.plan === current.plan ||
            user.plan === 'pro' ||
            user.plan === 'premium'));
      current.status = duplicate ? 'needs_review' : 'succeeded';
      current.paymentId = paymentId;
      current.appliedAt = duplicate ? null : new Date();
      await repo.save(current);
      await manager.getRepository(Payment).save({
        userId: user.id,
        plan: current.plan,
        amount: current.amountPaise / 100,
        currency: 'INR',
        status: PaymentStatus.SUCCESS,
        razorpayOrderId: current.orderId,
        razorpayPaymentId: paymentId,
      });
      if (!duplicate) {
        user.plan =
          current.plan === 'starter'
            ? SubscriptionPlan.STARTER
            : SubscriptionPlan.PRO;
        user.planStartedAt = current.appliedAt;
        user.planExpiresAt = addPlanMonths(
          current.appliedAt!,
          paidPlans[current.plan].months,
        );
        await manager.getRepository(User).save(user);
        if (policy)
          await manager.getRepository(DocumentUsageEntitlement).save({
            userId: user.id,
            period: user.planStartedAt!.toISOString(),
            policyVersion: policy.version,
            limits: policy.limits,
          });
      }
      await emitNotification(
        manager,
        user.id,
        'payment:' + current.id,
        'payment',
        duplicate ? 'Payment requires support review' : 'Payment confirmed',
        duplicate
          ? 'A captured payment was recorded without changing your active plan. Contact support for reconciliation.'
          : 'Your captured payment was verified and your plan period has started. View your plan and payment record.',
        '/plans',
      );
      return {
        status: current.status,
        plan: user.plan,
        planExpiresAt: user.planExpiresAt,
      };
    });
  }
  async webhook(raw: Buffer | undefined, signature: string) {
    const secret = this.razorpay.webhookSecret();
    if (!raw || !validSignature(raw, signature, secret))
      throw new BadRequestException('Webhook signature verification failed');
    let event: {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string } };
        order?: { entity?: { id?: string } };
      };
    };
    try {
      event = JSON.parse(raw.toString('utf8'));
    } catch {
      throw new BadRequestException('Invalid webhook payload');
    }
    if (!['payment.captured', 'order.paid'].includes(event.event || ''))
      return { received: true, handled: false };
    const orderId =
      event.payload?.payment?.entity?.order_id ||
      event.payload?.order?.entity?.id;
    if (!orderId) return { received: true, handled: false };
    const checkout = await this.paymentRepo.manager
      .getRepository(RazorpayCheckout)
      .findOne({ where: { orderId } });
    if (!checkout) return { received: true, handled: false };
    const paymentId = event.payload?.payment?.entity?.id;
    if (paymentId) await this.confirm(checkout, paymentId);
    else await this.reconcile(checkout.userId, orderId);
    return { received: true, handled: true };
  }
}
