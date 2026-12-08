import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Payment, PaymentStatus } from './entities/payment.entity'
import { User, SubscriptionPlan } from '../users/entities/user.entity'

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async getMyPlan(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } })
    if (!user) throw new NotFoundException('User not found')

    const payments = await this.paymentRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    })

    return {
      currentPlan: user.plan || SubscriptionPlan.FREE,
      payments,
    }
  }

  async upgradePlan(userId: string, targetPlan: 'starter' | 'pro' | 'free') {
    const user = await this.userRepo.findOne({ where: { id: userId } })
    if (!user) throw new NotFoundException('User not found')

    if (targetPlan === 'free') {
      user.plan = SubscriptionPlan.FREE
      await this.userRepo.save(user)
      return {
        message: 'Plan reset to Free Tier',
        plan: user.plan,
        user: { ...user, plan: user.plan },
      }
    }

    const planPrices: Record<string, { amount: number; planName: string }> = {
      starter: { amount: 999, planName: 'Plan A — Standard Visa Prep (6 Months)' },
      pro: { amount: 1999, planName: 'Plan B — Comprehensive (2.5 Years)' },
    }

    const planInfo = planPrices[targetPlan]
    if (!planInfo) throw new BadRequestException('Invalid plan selected')

    // Create record of the upgrade
    const payment = this.paymentRepo.create({
      userId,
      plan: planInfo.planName,
      amount: planInfo.amount,
      currency: 'INR',
      status: PaymentStatus.SUCCESS,
      razorpayOrderId: 'order_' + Date.now(),
      razorpayPaymentId: 'pay_' + Date.now(),
    })
    await this.paymentRepo.save(payment)

    user.plan = targetPlan === 'starter' ? SubscriptionPlan.STARTER : SubscriptionPlan.PRO
    await this.userRepo.save(user)

    return {
      message: `Successfully upgraded to ${planInfo.planName}!`,
      plan: user.plan,
      user: { ...user, plan: user.plan },
    }
  }
}
