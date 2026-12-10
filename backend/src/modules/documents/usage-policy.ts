import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { User } from '../users/entities/user.entity';
import {
  DocumentUsageEntitlement,
  DocumentUsageEvent,
  DocumentUsagePolicy,
  UsageMetric,
} from './usage.entity';
export const enforcementEnabled = () =>
  process.env.NODE_ENV !== 'development' ||
  process.env.USAGE_ENFORCEMENT_ENABLED === 'true';
export async function usageContext(m: EntityManager, userId: string) {
  const user = await m.getRepository(User).findOne({
    where: { id: userId, isActive: true },
    lock: { mode: 'pessimistic_write' },
  });
  if (!user) throw new ForbiddenException('An active account is required.');
  const enforced = enforcementEnabled(),
    period = user.planStartedAt?.toISOString() || 'development';
  if (
    enforced &&
    (!user.planStartedAt ||
      !user.planExpiresAt ||
      user.planExpiresAt <= new Date() ||
      !['starter', 'pro'].includes(user.plan))
  )
    throw new ForbiddenException(
      'An active document preparation plan is required.',
    );
  let entitlement = await m
    .getRepository(DocumentUsageEntitlement)
    .findOne({ where: { userId, period } });
  if (enforced && !entitlement) {
    if (process.env.NODE_ENV !== 'development')
      throw new ServiceUnavailableException(
        'Your purchased plan requires service-policy reconciliation. Contact support.',
      );
    const policy = await m.getRepository(DocumentUsagePolicy).findOne({
      where: { plan: user.plan },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    if (!policy)
      throw new ServiceUnavailableException(
        'Document service limits are awaiting company approval.',
      );
    entitlement = await m.getRepository(DocumentUsageEntitlement).save({
      userId,
      period,
      policyVersion: policy.version,
      limits: policy.limits,
    });
  }
  return { user, period, enforced, entitlement };
}
export interface UsageReservation {
  userId: string;
  period: string;
  metric: UsageMetric;
  reference: string;
  amount: number;
}
export async function reserveUsage(
  m: EntityManager,
  userId: string,
  metric: UsageMetric,
  amount: number,
  reference: string,
): Promise<UsageReservation> {
  if (!Number.isSafeInteger(amount) || amount < 1)
    throw new Error('Invalid usage reservation');
  const { period, enforced, entitlement } = await usageContext(m, userId);
  const repo = m.getRepository(DocumentUsageEvent);
  const existing = await repo.findOne({
    where: { userId, period, metric, reference },
  });
  if (existing) {
    if (existing.delta !== amount)
      throw new Error('Conflicting usage reservation');
    return { userId, period, metric, reference, amount };
  }
  const used = await repo
    .createQueryBuilder('e')
    .select('COALESCE(SUM(e.delta),0)', 'total')
    .where('e."userId"=:userId AND e.period=:period AND e.metric=:metric', {
      userId,
      period,
      metric,
    })
    .getRawOne<{ total: string }>();
  if (
    enforced &&
    Number(used?.total || 0) + amount > entitlement!.limits[metric]
  )
    throw new ForbiddenException({
      message: `Your ${metric} allowance is exhausted or cannot cover this operation.`,
      code: 'USAGE_LIMIT',
      metric,
    });
  await repo.save({ userId, period, metric, reference, delta: amount });
  return { userId, period, metric, reference, amount };
}
export async function releaseUsage(
  m: EntityManager,
  reservation: UsageReservation,
  unused: number,
) {
  if (
    !Number.isSafeInteger(unused) ||
    unused < 0 ||
    unused > reservation.amount
  )
    throw new Error('Invalid usage release');
  if (!unused) return;
  await m.getRepository(User).findOne({
    where: { id: reservation.userId },
    lock: { mode: 'pessimistic_write' },
  });
  const repo = m.getRepository(DocumentUsageEvent),
    reference = reservation.reference + ':release';
  const original = await repo.findOne({
    where: {
      userId: reservation.userId,
      period: reservation.period,
      metric: reservation.metric,
      reference: reservation.reference,
    },
  });
  if (!original || original.delta !== reservation.amount)
    throw new Error('Usage reservation was not found');
  const exists = await repo.findOne({
    where: {
      userId: reservation.userId,
      period: reservation.period,
      metric: reservation.metric,
      reference,
    },
  });
  if (exists) return;
  await repo.save({
    userId: reservation.userId,
    period: reservation.period,
    metric: reservation.metric,
    reference,
    delta: -unused,
  });
}
