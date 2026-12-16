import {
  Injectable,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
  ConflictException,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'crypto';
import { User } from '../users/entities/user.entity';
import {
  fetchPublicSource,
  robotsAllowed,
  sourceSnapshot,
} from './discovery.source';

@Injectable()
export class DiscoveryMaintenance implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  constructor(private readonly db: DataSource) {}
  onModuleInit() {
    this.timer = setInterval(
      () => void this.tick().catch(() => undefined),
      60000,
    );
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  private admin(u: User) {
    if (u.role !== 'admin') throw new ForbiddenException();
  }
  async inventory(u: User) {
    this.admin(u);
    const [config] = await this.db.query(
      'SELECT enabled FROM discovery_maintenance_configuration WHERE id=1',
    );
    const sources = await this.db.query(
      `SELECT s.id,s.url,s.approved,s.approval_note,s.interval_hours,s.last_checked,s.next_due,s.last_status,count(sp.programme_id)::int AS programmes FROM discovery_sources s LEFT JOIN discovery_source_programmes sp ON sp.source_id=s.id GROUP BY s.id ORDER BY s.next_due,s.id LIMIT 200`,
    );
    const reviews = await this.db.query(
      `SELECT r.id,r.source_id,s.url,r.kind,r.evidence,r.created_at FROM discovery_source_reviews r JOIN discovery_sources s ON s.id=r.source_id WHERE r.status='pending' ORDER BY r.created_at DESC,r.id LIMIT 100`,
    );
    const [counts] = await this.db.query(
      `SELECT count(*)::int AS sources,count(*) FILTER(WHERE approved)::int AS approved,count(*) FILTER(WHERE last_status IN ('failed','blocked','unavailable'))::int AS failures FROM discovery_sources`,
    );
    return {
      config,
      sources,
      reviews,
      counts,
      note: 'Changes are observations requiring review, never verified programme updates. Source checks do not renew programme verification dates. Automated access requires explicit source-specific terms approval and robots permission.',
    };
  }
  async sync(u: User) {
    this.admin(u);
    return this.db.transaction(async (m) => {
      await m.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('catalogue-source-sync',0))",
      );
      await m.query(
        `INSERT INTO discovery_sources(url) SELECT DISTINCT x->>'url' FROM discovery_programmes p CROSS JOIN LATERAL jsonb_array_elements(p.facts->'sources') x WHERE p.state<>'archived' ON CONFLICT(url) DO NOTHING`,
      );
      await m.query(
        `INSERT INTO discovery_source_programmes(source_id,programme_id) SELECT s.id,p.id FROM discovery_programmes p CROSS JOIN LATERAL jsonb_array_elements(p.facts->'sources') x JOIN discovery_sources s ON s.url=x->>'url' WHERE p.state<>'archived' ON CONFLICT DO NOTHING`,
      );
      await m.query(
        `DELETE FROM discovery_source_programmes sp WHERE NOT EXISTS(SELECT 1 FROM discovery_programmes p CROSS JOIN LATERAL jsonb_array_elements(p.facts->'sources') x JOIN discovery_sources s ON s.url=x->>'url' WHERE p.id=sp.programme_id AND s.id=sp.source_id AND p.state<>'archived')`,
      );
      await this.audit(m, u, 'catalogue.sources_sync', 'inventory', {});
      return { synced: true, approvedAutomatically: false };
    });
  }
  async configuration(u: User, enabled: boolean) {
    this.admin(u);
    await this.db.transaction(async (m) => {
      await m.query(
        'UPDATE discovery_maintenance_configuration SET enabled=$1 WHERE id=1',
        [enabled],
      );
      await this.audit(m, u, 'catalogue.maintenance_config', '1', { enabled });
    });
    return { enabled };
  }
  async approve(
    u: User,
    id: string,
    approved: boolean,
    note: string,
    hours: number,
  ) {
    this.admin(u);
    if (
      !note?.trim() ||
      note.length > 1000 ||
      !Number.isInteger(hours) ||
      hours < 24 ||
      hours > 720
    )
      throw new BadRequestException(
        'Document source terms/permission review and a 24–720 hour interval',
      );
    return this.db.transaction(async (m) => {
      const rows = await m.query(
        'WITH changed AS (UPDATE discovery_sources SET approved=$2,approval_note=$3,approved_by=$4,interval_hours=$5,updated_at=now() WHERE id=$1 RETURNING id) SELECT id FROM changed',
        [id, approved, note, u.id, hours],
      );
      if (!rows.length) throw new NotFoundException();
      await this.audit(m, u, 'catalogue.source_permission', id, {
        approved,
        hours,
      });
      return { id, approved };
    });
  }
  async acknowledge(u: User, id: string, note: string) {
    this.admin(u);
    if (!note?.trim() || note.length > 1000)
      throw new BadRequestException('Review note required');
    return this.db.transaction(async (m) => {
      const rows = await m.query(
        "WITH changed AS (UPDATE discovery_source_reviews SET status='acknowledged',reviewed_by=$2,reviewed_at=now(),review_note=$3 WHERE id=$1 AND status='pending' RETURNING id) SELECT id FROM changed",
        [id, u.id, note],
      );
      if (!rows.length)
        throw new ConflictException('Review missing or already acknowledged');
      await this.audit(m, u, 'catalogue.source_review', id, {
        acknowledged: true,
      });
      return {
        id,
        programmeFactsChanged: false,
        message:
          'Use the current-revision catalogue editor to submit reviewed fact changes as a draft.',
      };
    });
  }
  private async audit(
    m: any,
    u: User,
    action: string,
    id: string,
    details: object,
  ) {
    await m.query(
      'INSERT INTO audit_logs("userId",action,"resourceType","resourceId",details)VALUES($1,$2,\'programme_discovery\',$3,$4)',
      [u.id, action, id, JSON.stringify(details)],
    );
  }
  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const job = await this.db.transaction(async (m) => {
        await m.query(
          "SELECT pg_advisory_xact_lock(hashtextextended('catalogue-maintenance-tick',0))",
        );
        // Expiry is a local notification, not an HTTP request or a source re-verification.
        await m.query(
          `INSERT INTO discovery_source_reviews(source_id,kind,evidence) SELECT DISTINCT sp.source_id,'verification_expired',jsonb_build_object('programmeId',p.id,'revision',p.revision) FROM discovery_source_programmes sp JOIN discovery_programmes p ON p.id=sp.programme_id WHERE p.state='published' AND ((p.facts->>'verifiedOn')::date::timestamp AT TIME ZONE 'UTC') + (p.facts->>'staleAfterDays')::int*interval '1 day'<now() AND NOT EXISTS(SELECT 1 FROM discovery_source_reviews r WHERE r.source_id=sp.source_id AND r.kind='verification_expired' AND r.evidence->>'programmeId'=p.id::text AND r.evidence->>'revision'=p.revision::text)`,
        );
        const [config] = await m.query(
          "SELECT enabled,last_dispatch_at>now()-interval '1 minute' AS dispatched_recently FROM discovery_maintenance_configuration WHERE id=1",
        );
        if (!config?.enabled || config.dispatched_recently) return null;
        await m.query(
          `UPDATE discovery_source_jobs SET state=CASE WHEN attempts<3 THEN 'queued' ELSE 'failed' END,claim_token=NULL,lease_until=NULL,error_code='lease_expired' WHERE state='running' AND lease_until<now()`,
        );
        await m.query(
          `INSERT INTO discovery_source_jobs(source_id) SELECT id FROM discovery_sources WHERE approved AND next_due<=now() AND EXISTS(SELECT 1 FROM discovery_source_programmes sp WHERE sp.source_id=discovery_sources.id) ORDER BY next_due,id LIMIT 50 ON CONFLICT DO NOTHING`,
        );
        const [j] = await m.query(
          `SELECT j.id,j.source_id,s.url,s.last_digest,s.last_sections FROM discovery_source_jobs j JOIN discovery_sources s ON s.id=j.source_id WHERE j.state='queued' AND s.approved ORDER BY j.created_at,j.id FOR UPDATE OF j SKIP LOCKED LIMIT 1`,
        );
        if (!j) return null;
        await m.query(
          'UPDATE discovery_maintenance_configuration SET last_dispatch_at=now() WHERE id=1',
        );
        const token = randomUUID();
        await m.query(
          "UPDATE discovery_source_jobs SET state='running',attempts=attempts+1,claim_token=$2,lease_until=now()+interval '2 minutes' WHERE id=$1",
          [j.id, token],
        );
        await m.query(
          "UPDATE discovery_sources SET next_due=now()+interval '1 hour'*interval_hours WHERE id=$1",
          [j.source_id],
        );
        return { ...j, token };
      });
      if (!job) return;
      let kind = 'failed',
        evidence: any = { code: 'source_fetch_failed' },
        snapshot: ReturnType<typeof sourceSnapshot> | null = null;
      try {
        const u = new URL(job.url),
          robots = await fetchPublicSource(u.origin + '/robots.txt', u.origin);
        if (
          robots.status !== 200 ||
          !robotsAllowed(robots.body, u.pathname + u.search)
        ) {
          kind = 'blocked';
          evidence = { code: 'robots_unverified_or_disallowed' };
        } else {
          // One job/minute across replicas, and a conservative 30-second delay after robots.
          await new Promise((r) => setTimeout(r, 30000));
          const [permission] = await this.db.query(
            'SELECT s.approved,c.enabled FROM discovery_sources s CROSS JOIN discovery_maintenance_configuration c WHERE s.id=$1 AND c.id=1',
            [job.source_id],
          );
          if (!permission?.approved || !permission.enabled)
            throw Error('source_checks_paused');
          const page = await fetchPublicSource(job.url, u.origin);
          if (page.status !== 200) {
            kind =
              page.status === 404 || page.status === 410
                ? 'unavailable'
                : 'blocked';
            evidence = { httpStatus: page.status, code: 'source_http_status' };
          } else if (!/text\/(html|plain)/i.test(page.type)) {
            kind = 'blocked';
            evidence = { code: 'unsupported_source_type' };
          } else {
            snapshot = sourceSnapshot(page.body);
            const changed = Object.keys(snapshot.sections).filter(
              (k) =>
                job.last_sections &&
                job.last_sections[k] !== snapshot!.sections[k],
            );
            kind = snapshot.archivalCandidate
              ? 'archival_candidate'
              : !job.last_digest
                ? 'baseline'
                : job.last_digest !== snapshot.digest
                  ? 'content_changed'
                  : 'unchanged';
            evidence = {
              digest: snapshot.digest,
              previousDigest: job.last_digest || null,
              changedSections: changed,
              characters: snapshot.characters,
              note: 'Text-change heuristic only; fee/requirement facts need official-source review.',
            };
          }
        }
      } catch (e) {
        evidence = {
          code:
            e instanceof Error && e.message.startsWith('source_')
              ? e.message
              : 'source_fetch_failed',
        };
      }
      await this.db.transaction(async (m) => {
        const [owned] = await m.query(
          "SELECT id FROM discovery_source_jobs WHERE id=$1 AND claim_token=$2 AND state='running' AND lease_until>now() FOR UPDATE",
          [job.id, job.token],
        );
        if (!owned) return;
        const [source] = await m.query(
          'SELECT approved FROM discovery_sources WHERE id=$1 FOR UPDATE',
          [job.source_id],
        );
        if (!source?.approved) {
          kind = 'blocked';
          snapshot = null;
          evidence = { code: 'permission_revoked' };
        }
        const state = ['failed', 'blocked', 'unavailable'].includes(kind)
          ? kind === 'failed'
            ? 'failed'
            : 'blocked'
          : 'succeeded';
        await m.query(
          'UPDATE discovery_source_jobs SET state=$2,finished_at=now(),lease_until=NULL,error_code=$3 WHERE id=$1',
          [job.id, state, evidence.code || null],
        );
        await m.query(
          'UPDATE discovery_sources SET last_checked=now(),last_status=$2,last_digest=COALESCE($3,last_digest),last_sections=COALESCE($4,last_sections) WHERE id=$1',
          [
            job.source_id,
            kind,
            snapshot?.digest || null,
            snapshot ? JSON.stringify(snapshot.sections) : null,
          ],
        );
        if (kind !== 'unchanged')
          await m.query(
            'INSERT INTO discovery_source_reviews(source_id,job_id,kind,evidence)VALUES($1,$2,$3,$4)',
            [job.source_id, job.id, kind, JSON.stringify(evidence)],
          );
      });
    } finally {
      this.busy = false;
    }
  }
}
