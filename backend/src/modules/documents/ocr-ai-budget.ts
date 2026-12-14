import { DataSource } from 'typeorm';
import { randomUUID } from 'crypto';

export type AiBudgetPolicy = {
  dailyUsd: string;
  monthlyUsd: string;
  userDailyUsd: string;
  userMonthlyUsd: string;
  dailyRequests: number;
  userDailyRequests: number;
  documentRequests: number;
};
export function usdUnits(value: string) {
  if (!/^\d{1,8}(?:\.\d{1,8})?$/.test(value))
    throw Error(
      'Explicit nonnegative USD amount with at most eight decimals required',
    );
  const [a, b = ''] = value.split('.');
  return BigInt(a) * 100000000n + BigInt(b.padEnd(8, '0'));
}
/** No public endpoint and no provider calls. Persistent, serialized reservations before dispatch. */
export class OcrAiBudget {
  constructor(private db: DataSource) {}
  async reserve(
    input: {
      owner: string;
      requestKey: string;
      provider: 'openai' | 'gemini';
      model: string;
      maximumUsd: string;
      consentReference: string;
      pricingVersion: string;
      documentId: string;
    },
    policy: AiBudgetPolicy,
  ) {
    if (
      !input.consentReference ||
      !input.pricingVersion ||
      !input.model ||
      !/^ocr-ai:[a-f0-9-]{36}:[a-zA-Z0-9:_-]{1,100}$/.test(input.requestKey) ||
      !input.requestKey.startsWith('ocr-ai:' + input.documentId + ':')
    )
      throw Error(
        'Document-bound consent, pricing and request identity required',
      );
    const reserve = usdUnits(input.maximumUsd);
    if (reserve <= 0n) throw Error('Positive worst-case reservation required');
    for (const v of [
      policy.dailyUsd,
      policy.monthlyUsd,
      policy.userDailyUsd,
      policy.userMonthlyUsd,
    ])
      usdUnits(v);
    for (const v of [
      policy.dailyRequests,
      policy.userDailyRequests,
      policy.documentRequests,
    ])
      if (!Number.isInteger(v) || v < 1 || v > 100000)
        throw Error('Explicit bounded request policy required');
    return this.db.transaction(async (m) => {
      await m.query('SELECT pg_advisory_xact_lock(78421905)');
      const [doc] = await m.query(
        `SELECT d.id FROM documents d JOIN document_file_versions v ON v.id=d."currentVersionId" WHERE d.id=$1 AND d."userId"=$2 AND d."deletedAt" IS NULL AND v.state='READY' AND v.scan_result='clean'`,
        [input.documentId, input.owner],
      );
      if (!doc) throw Error('Authorized clean current document required');
      const [consent] = await m.query(
        `SELECT c.reference FROM ocr_ai_consents c JOIN documents d ON d.id=c.document_id AND d."currentVersionId"=c.version_id WHERE c.reference=$1 AND c.owner_id=$2 AND c.document_id=$3 AND c.provider=$4 AND c.revoked_at IS NULL AND c.expires_at>now()`,
        [input.consentReference, input.owner, input.documentId, input.provider],
      );
      if (!consent)
        throw Error('Explicit current-version provider consent required');
      const [old] = await m.query(
        'SELECT * FROM ocr_ai_usage WHERE request_key=$1',
        [input.requestKey],
      );
      if (old) {
        if (
          old.owner_id !== input.owner ||
          old.provider !== input.provider ||
          old.consent_reference !== input.consentReference ||
          old.pricing_version !== input.pricingVersion ||
          old.model !== input.model ||
          usdUnits(String(old.reserved_amount)) !== reserve
        )
          throw Error('Conflicting provider reservation');
        return { id: old.id, status: old.status, reused: true };
      }
      const [usage] = await m.query(
        `SELECT COALESCE(sum(COALESCE(actual_amount,reserved_amount)) FILTER(WHERE created_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'),0)::text AS daily,COALESCE(sum(COALESCE(actual_amount,reserved_amount)),0)::text AS monthly,COALESCE(sum(COALESCE(actual_amount,reserved_amount)) FILTER(WHERE owner_id=$1 AND created_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'),0)::text AS user_daily,COALESCE(sum(COALESCE(actual_amount,reserved_amount)) FILTER(WHERE owner_id=$1),0)::text AS user_monthly,count(*) FILTER(WHERE created_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')::int AS requests,count(*) FILTER(WHERE owner_id=$1 AND created_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')::int AS user_requests,count(*) FILTER(WHERE request_key LIKE $2)::int AS document_requests FROM ocr_ai_usage WHERE created_at>=date_trunc('month',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`,
        [input.owner, 'ocr-ai:' + input.documentId + ':%'],
      );
      for (const [used, limit] of [
        [usage.daily, policy.dailyUsd],
        [usage.monthly, policy.monthlyUsd],
        [usage.user_daily, policy.userDailyUsd],
        [usage.user_monthly, policy.userMonthlyUsd],
      ])
        if (usdUnits(used) + reserve > usdUnits(limit))
          throw Error('External OCR budget exhausted');
      const [{ count: documentRequests }] = await m.query(
        'SELECT count(*)::int AS count FROM ocr_ai_usage WHERE request_key LIKE $1',
        ['ocr-ai:' + input.documentId + ':%'],
      );
      if (
        usage.requests >= policy.dailyRequests ||
        usage.user_requests >= policy.userDailyRequests ||
        documentRequests >= policy.documentRequests
      )
        throw Error('External OCR request limit exhausted');
      const id = randomUUID();
      await m.query(
        `INSERT INTO ocr_ai_usage(id,owner_id,request_key,provider,model,currency,reserved_amount,status,consent_reference,pricing_version)VALUES($1,$2,$3,$4,$5,'USD',$6,'RESERVED',$7,$8)`,
        [
          id,
          input.owner,
          input.requestKey,
          input.provider,
          input.model,
          input.maximumUsd,
          input.consentReference,
          input.pricingVersion,
        ],
      );
      return { id, status: 'RESERVED', reused: false };
    });
  }
  async finish(
    id: string,
    status: 'SUCCEEDED' | 'FAILED' | 'UNCERTAIN',
    actualUsd?: string,
  ) {
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        'SELECT * FROM ocr_ai_usage WHERE id=$1 FOR UPDATE',
        [id],
      );
      if (!r) throw Error('Reservation unavailable');
      if (r.status !== 'RESERVED') return { status: r.status };
      // Timeout/unknown delivery retains full reserved cost. Never release ambiguous spending automatically.
      const actual = status === 'UNCERTAIN' ? null : actualUsd;
      if (
        status !== 'UNCERTAIN' &&
        (actual == null || usdUnits(actual) > usdUnits(r.reserved_amount))
      )
        throw Error('Verified usage within reserved ceiling required');
      await m.query(
        'UPDATE ocr_ai_usage SET status=$2,actual_amount=$3,completed_at=now() WHERE id=$1',
        [id, status, actual],
      );
      return { status };
    });
  }
}
