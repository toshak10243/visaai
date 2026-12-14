import { DataSource } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { releaseUsage } from './usage-policy';

/** Durable terminal settlement. User-before-job lock order matches enqueue; no content read. */
export async function settleOcrUsage(db: DataSource, owner?: string) {
  const owners = await db.query(
    `SELECT DISTINCT "userId" FROM document_extraction_jobs WHERE pipeline='ocr-v2' AND usage_settled=false AND status IN('succeeded','failed','cancelled') AND ($1::uuid IS NULL OR "userId"=$1) LIMIT 20`,
    [owner || null],
  );
  let settled = 0;
  for (const account of owners) {
    await db.transaction(async (m) => {
      await m.getRepository(User).findOne({
        where: { id: account.userId },
        lock: { mode: 'pessimistic_write' },
      });
      const jobs = await m.query(
        `SELECT * FROM document_extraction_jobs WHERE "userId"=$1 AND pipeline='ocr-v2' AND usage_settled=false AND status IN('succeeded','failed','cancelled') ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 100`,
        [account.userId],
      );
      for (const job of jobs) {
        if (job.status !== 'succeeded') {
          // Pages represent delivered extraction. Attempts represent actual processing/admission abuse limits:
          // queued cancellation refunds both; once claimed, one attempt remains consumed across retries.
          for (const [metric, prefix] of [
            ['ocrPages', 'ocr-v2-pages:'],
            ...(job.attempts === 0 ? [['ocrAttempts', 'ocr-v2-attempt:']] : []),
          ]) {
            const [event] = await m.query(
              'SELECT * FROM document_usage_events WHERE "userId"=$1 AND metric=$2 AND reference=$3',
              [job.userId, metric, prefix + job.id],
            );
            if (event)
              await releaseUsage(
                m,
                {
                  userId: job.userId,
                  period: event.period,
                  metric: metric as 'ocrPages' | 'ocrAttempts',
                  reference: event.reference,
                  amount: event.delta,
                },
                event.delta,
              );
          }
        }
        await m.query(
          'UPDATE document_extraction_jobs SET usage_settled=true WHERE id=$1',
          [job.id],
        );
        settled++;
      }
    });
  }
  return settled;
}
