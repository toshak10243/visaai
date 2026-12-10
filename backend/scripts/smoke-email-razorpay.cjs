// Isolated PostgreSQL schema; fake Razorpay and local email capture only. No real charge or email.
const assert = require('node:assert/strict');
const { randomUUID, createHmac } = require('crypto');
const { Client } = require('pg');
const { DataSource } = require('typeorm');
const path = require('path');
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local development only');
  const schema = 'abroados_integration_' + randomUUID().replaceAll('-', '');
  if (!/^abroados_integration_[a-f0-9]+$/.test(schema))
    throw Error('Unsafe test namespace');
  const connection = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  };
  const admin = new Client(connection);
  await admin.connect();
  let ds;
  let checks = 0;
  const ok = (c) => {
    assert.ok(c, 'Check ' + (checks + 1) + ' failed');
    checks++;
  };
  const fails = async (fn, pattern) => {
    await assert.rejects(fn, pattern);
    checks++;
  };
  try {
    await admin.query('CREATE SCHEMA "' + schema + '"');
    ds = new DataSource({
      type: 'postgres',
      host: connection.host,
      port: connection.port,
      username: connection.user,
      password: connection.password,
      database: connection.database,
      schema,
      extra: { options: '-c search_path=' + schema + ',public' },
      entities: [path.resolve('dist/modules/**/*.entity.js')],
      synchronize: true,
      logging: false,
    });
    await ds.initialize();
    const { User } = require('../dist/modules/users/entities/user.entity');
    const {
      Payment,
    } = require('../dist/modules/payments/entities/payment.entity');
    const {
      PaymentsService,
    } = require('../dist/modules/payments/payments.service');
    const {
      RazorpayCheckout,
    } = require('../dist/modules/payments/razorpay-checkout.entity');
    const {
      EmailNotificationOutbox,
      EmailNotificationAttempt,
    } = require('../dist/modules/notifications/email-outbox.entity');
    const {
      InAppNotification,
    } = require('../dist/modules/notifications/notification.entity');
    const {
      BusinessEmailService,
    } = require('../dist/modules/notifications/business-email.service');
    const {
      emitNotification,
    } = require('../dist/modules/notifications/notification-events');
    const users = ds.getRepository(User),
      payments = ds.getRepository(Payment),
      outbox = ds.getRepository(EmailNotificationOutbox),
      checkouts = ds.getRepository(RazorpayCheckout);
    const user = await users.save({
      firstName: 'Synthetic',
      lastName: 'Buyer',
      email: 'synthetic@capture.abroados.dev',
      role: 'student',
      provider: 'local',
      plan: 'free',
      isActive: true,
      isEmailVerified: true,
      notificationPreferences: { email: true, inApp: true, whatsapp: false },
    });
    const foreign = await users.save({
      firstName: 'Synthetic',
      lastName: 'Other',
      email: 'other@capture.abroados.dev',
      role: 'student',
      provider: 'local',
      plan: 'free',
      isActive: true,
      isEmailVerified: true,
    });
    const secret = randomUUID(),
      orders = new Map(),
      providerPayments = new Map();
    const gateway = {
      ready: () => true,
      key: () => 'rzp_test_synthetic',
      secret: () => secret,
      webhookSecret: () => secret,
      create: async (amount, receipt) => {
        const order = {
          id: 'order_' + randomUUID().replaceAll('-', ''),
          amount,
          currency: 'INR',
          status: 'created',
          amount_paid: 0,
          receipt,
        };
        orders.set(order.id, order);
        return order;
      },
      order: async (id) => orders.get(id),
      payment: async (id) => providerPayments.get(id),
      payments: async (id) => ({
        items: [...providerPayments.values()].filter((p) => p.order_id === id),
      }),
    };
    const service = new PaymentsService(payments, users, gateway);
    const create = (plan) =>
      service.createOrder(user.id, { plan, requestKey: randomUUID() });
    const sign = (order, payment) => ({
      razorpay_order_id: order.orderId,
      razorpay_payment_id: payment.id,
      razorpay_signature: createHmac('sha256', secret)
        .update(order.orderId + '|' + payment.id)
        .digest('hex'),
    });
    const capture = (order, captured = true) => {
      const payment = {
        id: 'pay_' + randomUUID().replaceAll('-', ''),
        order_id: order.orderId,
        amount: order.amount,
        currency: 'INR',
        status: captured ? 'captured' : 'authorized',
        captured,
        amount_refunded: 0,
      };
      providerPayments.set(payment.id, payment);
      Object.assign(orders.get(order.orderId), {
        status: captured ? 'paid' : 'attempted',
        amount_paid: captured ? order.amount : 0,
      });
      return payment;
    };
    await fails(async () => service.upgradePlan(user.id, 'pro'), /Simulated/);
    ok((await users.findOneByOrFail({ id: user.id })).plan === 'free');
    const {DocumentUsagePolicy,DocumentUsageEntitlement}=require('../dist/modules/documents/usage.entity');
    const policyRepo=ds.getRepository(DocumentUsagePolicy);
    await policyRepo.save({plan:'starter',version:'synthetic-purchase-v1',approvedBy:user.id,policyUrl:'https://example.test/terms',limits:{documents:4,ocrAttempts:5,ocrPages:10,correctionRounds:2}});
    const order = await create('starter');
    ok((await checkouts.findOneByOrFail({orderId:order.orderId})).policyVersion==='synthetic-purchase-v1');
    ok(order.amount === 99900 && order.currency === 'INR');
    const duplicateOrder = await create('starter');
    ok(order.orderId === duplicateOrder.orderId);
    await policyRepo.save({plan:'starter',version:'synthetic-purchase-v2',approvedBy:user.id,policyUrl:'https://example.test/terms-v2',limits:{documents:40,ocrAttempts:50,ocrPages:100,correctionRounds:20},createdAt:new Date(Date.now()+1000)});
    const refreshedOrder=await create('starter');ok(refreshedOrder.orderId!==order.orderId);ok(refreshedOrder.policyVersion==='synthetic-purchase-v2');
    const authorized = capture(order, false);
    ok(
      (await service.verify(user.id, sign(order, authorized))).status ===
        'pending',
    );
    ok((await users.findOneByOrFail({ id: user.id })).plan === 'free');
    await fails(
      () =>
        service.verify(user.id, {
          ...sign(order, authorized),
          razorpay_signature: '0'.repeat(64),
        }),
      /signature/,
    );
    await fails(
      () => service.verify(foreign.id, sign(order, authorized)),
      /not found/,
    );
    Object.assign(authorized, { amount: 1 });
    await fails(
      () => service.verify(user.id, sign(order, authorized)),
      /do not match/,
    );
    authorized.amount = order.amount;
    Object.assign(authorized, { status: 'captured', captured: true });
    Object.assign(orders.get(order.orderId), {
      status: 'paid',
      amount_paid: order.amount,
    });
    ok(
      (await service.verify(user.id, sign(order, authorized))).status ===
        'succeeded',
    );
    const purchased = await users.findOneByOrFail({ id: user.id });
    const entitlement=await ds.getRepository(DocumentUsageEntitlement).findOneByOrFail({userId:user.id,period:purchased.planStartedAt.toISOString()});
    ok(entitlement.policyVersion==='synthetic-purchase-v1');ok(entitlement.limits.documents===4);
    ok(
      purchased.plan === 'starter' &&
        purchased.planExpiresAt > purchased.planStartedAt,
    );
    const expires = purchased.planExpiresAt.toISOString();
    await service.verify(user.id, sign(order, authorized));
    ok(
      (
        await users.findOneByOrFail({ id: user.id })
      ).planExpiresAt.toISOString() === expires,
    );
    ok((await payments.count()) === 1);
    const raw = Buffer.from(
        JSON.stringify({
          event: 'payment.captured',
          payload: {
            payment: { entity: { id: authorized.id, order_id: order.orderId } },
          },
        }),
      ),
      signature = createHmac('sha256', secret).update(raw).digest('hex');
    await service.webhook(raw, signature);
    ok((await payments.count()) === 1);
    await fails(
      () => service.webhook(Buffer.from(raw.toString() + ' '), signature),
      /signature/,
    );
    await fails(() => create('starter'), /already active/);
    const pro = await create('pro'),
      proPayment = capture(pro);
    ok(
      (await service.verify(user.id, sign(pro, proPayment))).status ===
        'succeeded',
    );
    const upgraded = await users.findOneByOrFail({ id: user.id });
    ok(
      upgraded.plan === 'pro' &&
        upgraded.planExpiresAt.getUTCFullYear() -
          upgraded.planStartedAt.getUTCFullYear() >=
          2,
    );
    ok((await payments.count()) === 2);
    await fails(() => service.reconcile(foreign.id, pro.orderId), /not found/);
    const disabled = new PaymentsService(payments, users, {
      ...gateway,
      ready: () => false,
    });
    await fails(
      () =>
        disabled.createOrder(foreign.id, {
          plan: 'starter',
          requestKey: randomUUID(),
        }),
      /not configured/,
    );
    // Verify one preference does not suppress the other channel.
    await outbox.delete({ userId: user.id });
    await ds.getRepository(InAppNotification).delete({ userId: user.id });
    await users.update(user.id, {
      notificationPreferences: { email: true, inApp: false, whatsapp: false },
    });
    await ds.transaction((m) =>
      emitNotification(
        m,
        user.id,
        'synthetic-email',
        'application',
        'Synthetic update',
        'No real personal data.',
        '/applications',
      ),
    );
    await ds.transaction((m) =>
      emitNotification(
        m,
        user.id,
        'synthetic-email',
        'application',
        'Synthetic update',
        'No real personal data.',
        '/applications',
      ),
    );
    ok((await outbox.count({ where: { userId: user.id } })) === 1);
    ok(
      (await ds
        .getRepository(InAppNotification)
        .count({ where: { userId: user.id } })) === 0,
    );
    const settings = {
      BUSINESS_EMAIL_ENABLED: 'true',
      MAIL_HOST: 'synthetic',
      MAIL_USER: 'synthetic@capture.abroados.dev',
      MAIL_PASS: 'synthetic-only',
    };
    const config = { get: (key, fallback) => settings[key] ?? fallback };
    const worker = new BusinessEmailService(outbox, config);
    const captures = [];
    worker.send = async (job, email) => {
      captures.push({ id: job.id, email });
    };
    await worker.process();
    ok(captures.length === 1);
    let delivered = await outbox.findOneByOrFail({
      userId: user.id,
      dedupeKey: 'synthetic-email',
    });
    ok(
      delivered.status === 'accepted' &&
        delivered.attempts === 1 &&
        delivered.acceptedAt,
    );
    ok(
      (await ds
        .getRepository(EmailNotificationAttempt)
        .count({ where: { outboxId: delivered.id } })) === 1,
    );
    await ds.transaction((m) =>
      emitNotification(
        m,
        user.id,
        'optout',
        'document',
        'Synthetic opt out',
        'Test',
        '/documents',
      ),
    );
    await users.update(user.id, {
      notificationPreferences: { email: false, inApp: true, whatsapp: false },
    });
    await worker.process();
    ok(
      (await outbox.findOneByOrFail({ userId: user.id, dedupeKey: 'optout' }))
        .status === 'cancelled',
    );
    ok(captures.length === 1);
    await ds.transaction((m) =>
      emitNotification(
        m,
        user.id,
        'inapp-only',
        'document',
        'Synthetic in-app',
        'Test',
        '/documents',
      ),
    );
    ok(!(await outbox.findOneBy({ userId: user.id, dedupeKey: 'inapp-only' })));
    ok(
      !!(await ds
        .getRepository(InAppNotification)
        .findOneBy({ userId: user.id, dedupeKey: 'inapp-only' })),
    );
    await users.update(user.id, {
      notificationPreferences: { email: true, inApp: true, whatsapp: false },
    });
    await ds.transaction((m) =>
      emitNotification(
        m,
        user.id,
        'retry',
        'document',
        'Synthetic retry',
        'Test',
        '/documents',
      ),
    );
    worker.send = async () => {
      throw { code: 'ETIMEDOUT' };
    };
    await worker.process();
    const retry = await outbox.findOneByOrFail({
      userId: user.id,
      dedupeKey: 'retry',
    });
    ok(
      retry.status === 'pending' &&
        retry.attempts === 1 &&
        retry.nextAttemptAt > new Date(),
    );
    await worker.process();
    ok((await outbox.findOneByOrFail({ id: retry.id })).attempts === 1);
    for (let i = 0; i < 4; i++) {
      await outbox.update(retry.id, { nextAttemptAt: new Date(0) });
      await worker.process();
    }
    ok((await outbox.findOneByOrFail({ id: retry.id })).status === 'failed');
    ok(
      (await ds
        .getRepository(EmailNotificationAttempt)
        .count({ where: { outboxId: retry.id } })) === 5,
    );
    await ds.transaction((m) =>
      emitNotification(
        m,
        user.id,
        'lease',
        'document',
        'Synthetic lease recovery',
        'Test',
        '/documents',
      ),
    );
    const leased = await outbox.findOneByOrFail({
      userId: user.id,
      dedupeKey: 'lease',
    });
    await outbox.update(leased.id, {
      status: 'processing',
      attempts: 1,
      lockedAt: new Date(0),
      claimToken: randomUUID(),
    });
    worker.send = async (job) => captures.push({ id: job.id });
    await worker.process();
    ok((await outbox.findOneByOrFail({ id: leased.id })).status === 'accepted');
    const history = await worker.history(user.id);
    ok(
      history.items.every((j) => {
        const json = JSON.parse(JSON.stringify(j));
        return !('body' in json) && !('user' in json);
      }),
    );
    ok(
      !(await worker.history(foreign.id)).items.some(
        (j) => j.id === delivered.id,
      ),
    );
    console.log(
      `Email + Razorpay isolated integration: ${checks} checks passed; ${captures.length} local capture records; no external payment/email calls`,
    );
  } finally {
    if (ds?.isInitialized) await ds.destroy();
    await admin.query('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
    await admin.end();
  }
}
main().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
