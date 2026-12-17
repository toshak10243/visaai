import { DocumentIntelligenceService } from '../documents/document-intelligence.service';
import { DiscoveryService } from '../discovery/discovery.service';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { AuthSecurityService } from '../../auth/auth-security.service';
import { User } from '../users/entities/user.entity';
import { DocumentVaultService } from '../documents/document-vault.service';
import { PrivateFileSecurity } from '../documents/private-file-security';
import {
  DOCUMENT_TYPE_REGISTRY,
  documentTypeInfo,
} from '../documents/document-types';
import { InAppNotification } from '../notifications/notification.entity';

export const linkDigest = (token: string) =>
  createHash('sha256').update(token).digest('hex');
export { workflowStatus } from '../documents/planning-status';
import { workflowStatus } from '../documents/planning-status';
@Injectable()
export class WorkflowService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private ownerCursor = '';
  private readonly logger = new Logger(WorkflowService.name);
  constructor(
    readonly db: DataSource,
    private readonly config: ConfigService,
    private readonly vault: DocumentVaultService,
    private readonly security: PrivateFileSecurity,
    private readonly auth: AuthSecurityService,
    private readonly discovery: DiscoveryService,
    private readonly intelligence: DocumentIntelligenceService,
  ) {}
  setting(key: string, fallback: number, maximum: number) {
    const n = Number(this.config.get(key) ?? fallback);
    if (!Number.isSafeInteger(n) || n < 1 || n > maximum)
      throw new BadRequestException('Invalid workflow policy configuration');
    return n;
  }
  contacts() {
    return {
      whatsapp: this.config.get<string>(
        'SUPPORT_WHATSAPP_NUMBER',
        '919024154995',
      ),
      email: this.config.get<string>(
        'SUPPORT_EMAIL',
        'digiinksolutions2505@gmail.com',
      ),
      hours: this.config.get<string>('SUPPORT_HOURS', '24/7'),
    };
  }
  private encode(owner: string, id: string, value: unknown) {
    return this.security.encrypt(
      Buffer.from(JSON.stringify(value)),
      'workflow:' + id,
      owner,
    );
  }
  private decode(row: any) {
    return JSON.parse(
      this.security
        .decrypt(row.payload, 'workflow:' + row.id, row.owner_id)
        .toString(),
    );
  }
  private async event(
    m: EntityManager,
    owner: string,
    actor: string | null,
    id: string,
    action: string,
  ) {
    await m.query(
      'INSERT INTO stakeholder_workflow_events(id,owner_id,actor_id,resource_id,action)VALUES($1,$2,$3,$4,$5)',
      [randomUUID(), owner, actor, id, action],
    );
  }
  async access(actor: User, owner: string, m: EntityManager = this.db.manager) {
    if (actor.role === 'student' && actor.id === owner) return;
    if (actor.role === 'admin') return;
    if (actor.role === 'consultant') {
      const [a] = await m.query(
        'SELECT "studentId" FROM student_consultant_assignments WHERE "studentId"=$1 AND "consultantId"=$2',
        [owner, actor.id],
      );
      if (a) return;
    }
    throw new ForbiddenException('This student workspace is unavailable');
  }
  private async document(
    owner: string,
    type: string,
    id?: string,
    m: EntityManager = this.db.manager,
  ) {
    const [row] = await m.query(
      `SELECT d.id,d."deletedAt",d."verificationReport"->>'intelligenceResultId' AS result_id,c.state,c.scan_result,c.processing_status,c.review_status,p.state AS pending FROM documents d LEFT JOIN document_file_versions c ON c.id=d."currentVersionId" LEFT JOIN document_file_versions p ON p.id=d."pendingVersionId" WHERE d."userId"=$1 AND d."documentType"=$2 AND d."deletedAt" IS NULL AND ($3::uuid IS NULL OR d.id=$3) ORDER BY (c.state='READY' AND c.scan_result='clean') DESC NULLS LAST,d."updatedAt" DESC LIMIT 1`,
      [owner, type, id || null],
    );
    if (
      row?.result_id &&
      row.state === 'READY' &&
      row.scan_result === 'clean' &&
      ['STUDENT_CONFIRMED', 'HUMAN_REVIEWED'].includes(row.review_status)
    ) {
      const result = await this.intelligence.result(
        { id: owner, role: 'student' } as User,
        row.id,
        row.result_id,
      );
      const expiry = result.confirmedData?.fields?.find(
        (f: any) => f.key === 'expiryDate',
      )?.normalized;
      row.expired =
        typeof expiry === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(expiry) &&
        expiry < new Date().toISOString().slice(0, 10);
    }
    return row;
  }
  async create(
    actor: User,
    owner: string,
    type: string,
    instructions = '',
    condition = 'clean',
    origin = 'staff',
    notify = true,
  ) {
    await this.access(actor, owner);
    if (
      !documentTypeInfo(type) ||
      !['clean', 'confirmed'].includes(condition) ||
      instructions.length > 1500
    )
      throw new BadRequestException('Invalid document request');
    return this.db
      .transaction(async (m) => {
        const [student] = await m.query(
          'SELECT id FROM users WHERE id=$1 AND role=\'student\' AND "isActive"=true FOR UPDATE',
          [owner],
        );
        if (!student) throw new BadRequestException('Student unavailable');
        const [existing] = await m.query(
          "SELECT id FROM document_requests WHERE owner_id=$1 AND document_type=$2 AND status<>'cancelled'",
          [owner, type],
        );
        if (existing) return { id: existing.id, existing: true };
        await this.auth.rate('document-request-create', owner, 10, 3600);
        const id = randomUUID();
        await m.query(
          'INSERT INTO document_requests(id,owner_id,document_type,payload,required_condition,origin,upload_id)VALUES($1,$2,$3,$4,$5,$6,$7)',
          [
            id,
            owner,
            type,
            this.encode(owner, id, { instructions }),
            condition,
            origin,
            randomUUID(),
          ],
        );
        await this.event(m, owner, actor.id, id, 'document_request.created');
        return { id, existing: false };
      })
      .then(async (result) => {
        await this.sync(owner);
        const [r] = await this.db.query(
          'SELECT status FROM document_requests WHERE id=$1',
          [result.id],
        );
        if (
          notify &&
          !result.existing &&
          r?.status === 'pending' &&
          ['missing', 'rejected', 'scan_failed', 'expired'].includes(
            workflowStatus(await this.document(owner, type)),
          )
        )
          return { ...result, ...(await this.remind(actor, owner, result.id)) };
        return result;
      });
  }
  async context(actor: User, programmeId?: string) {
    if (actor.role !== 'student')
      throw new ForbiddenException('Student access required');
    if (programmeId) await this.discovery.detail(actor, programmeId);
    await this.db.query(
      'INSERT INTO document_workflow_context(owner_id,programme_id)VALUES($1,$2)ON CONFLICT(owner_id)DO UPDATE SET programme_id=$2,updated_at=now()',
      [actor.id, programmeId || null],
    );
    await this.event(
      this.db.manager,
      actor.id,
      actor.id,
      actor.id,
      'document_context.updated',
    );
    return this.list(actor);
  }
  private async selected(owner: string) {
    const [row] = await this.db.query(
      'SELECT programme_id FROM document_workflow_context WHERE owner_id=$1',
      [owner],
    );
    if (!row?.programme_id) return null;
    try {
      return await this.discovery.currentAssessment(
        { id: owner, role: 'student' } as User,
        row.programme_id,
      );
    } catch {
      return {
        programme: null,
        assessment: null,
        notice:
          'Selected programme is unavailable. Select a current published programme.',
      };
    }
  }
  async sync(owner: string) {
    const checklist = await this.vault.checklist(owner);
    const selected = await this.selected(owner);
    const facts = selected?.programme?.facts;
    if (facts?.documents?.length) {
      const normalize = (v: string) =>
        v.toLowerCase().replace(/[^a-z0-9]/g, '');
      for (const name of facts.documents) {
        const type = DOCUMENT_TYPE_REGISTRY.find(
          (t) =>
            normalize(t.label) === normalize(name) ||
            normalize(t.id) === normalize(name),
        );
        if (type && !checklist.items.some((i) => i.type === type.id))
          checklist.items.push({
            type: type.id,
            label: type.label,
            requirement: 'conditional',
            official: false,
            source: facts.programmeUrl,
            effectiveDate: null,
            ruleVersion: 'programme:' + selected!.programme!.revision,
            disposition: 'applicable',
            workflowStatus: workflowStatus(await this.document(owner, type.id)),
            status: 'missing',
          });
      }
    }
    // Each automatic insertion commits before request-row reconciliation. Never
    // hold a user lock while waiting for a request lock: uploads already hold
    // their scoped request lock while the existing vault serializes on owner.
    for (const item of checklist.items) {
      if (
        !['mandatory', 'required'].includes(item.requirement) ||
        item.disposition === 'not_applicable' ||
        !documentTypeInfo(item.type)
      )
        continue;
      const id = randomUUID();
      await this.db.query(
        `WITH added AS (
        INSERT INTO document_requests(id,owner_id,document_type,payload,required_condition,origin,upload_id)
        VALUES($1,$2,$3,$4,'clean','rule',$5)ON CONFLICT DO NOTHING RETURNING id
      ), logged AS (
        INSERT INTO stakeholder_workflow_events(id,owner_id,actor_id,resource_id,action)
        SELECT gen_random_uuid(),$2,NULL,id,'document_request.rule_created' FROM added
      ) INSERT INTO in_app_notifications(id,"userId","dedupeKey",type,title,body,href)
        SELECT gen_random_uuid(),$2,'document-request-created:'||added.id,'document_request',$6,'Review your required document collection request.','/support'
        FROM added JOIN users u ON u.id=$2 WHERE COALESCE(u."notificationPreferences"->>'inApp','true')<>'false' ON CONFLICT DO NOTHING`,
        [
          id,
          owner,
          item.type,
          this.encode(owner, id, {
            instructions:
              'Provide the applicable document. Final evidence acceptance requires review.',
          }),
          randomUUID(),
          'Document pending: ' + item.label,
        ],
      );
    }
    await this.db.transaction(async (m) => {
      const rows = await m.query(
        "SELECT * FROM document_requests WHERE owner_id=$1 AND status<>'cancelled' ORDER BY id FOR UPDATE",
        [owner],
      );
      for (const row of rows) {
        const rule = checklist.items.find((i) => i.type === row.document_type);
        const doc = await this.document(
            owner,
            row.document_type,
            row.document_id,
            m,
          ),
          status = workflowStatus(doc);
        const noLongerApplicable =
          row.origin === 'rule' &&
          (!rule || rule.disposition === 'not_applicable');
        const fulfilled =
          ['student_confirmed'].includes(status) ||
          (row.required_condition === 'clean' &&
            [
              'uploaded_and_clean',
              'ocr_processing',
              'awaiting_student_review',
              'requires_expert_review',
            ].includes(status));
        const next = noLongerApplicable
          ? 'cancelled'
          : fulfilled
            ? 'fulfilled'
            : 'pending';
        await m.query(
          'UPDATE document_requests SET evidence_expired=$2 WHERE id=$1 AND evidence_expired IS DISTINCT FROM $2',
          [row.id, status === 'expired'],
        );
        if (row.status !== next) {
          await m.query(
            'UPDATE document_requests SET status=$2,updated_at=now(),token_hash=NULL WHERE id=$1',
            [row.id, next],
          );
          await this.event(m, owner, null, row.id, 'document_request.' + next);
        }
        if (next !== 'pending')
          await m.query(
            'UPDATE in_app_notifications SET "readAt"=COALESCE("readAt",now()) WHERE "userId"=$1 AND "dedupeKey" LIKE $2',
            [owner, 'document-request:' + row.id + ':%'],
          );
        if (next !== 'pending' || row.consumed_at)
          await m.query(
            "UPDATE auth_mail_jobs SET status='expired',payload=NULL WHERE document_request_id=$1 AND status='pending'",
            [row.id],
          );
        if (
          next === 'pending' &&
          row.consumed_at &&
          ['missing', 'rejected', 'scan_failed', 'expired'].includes(status)
        )
          await m.query(
            'UPDATE document_requests SET consumed_at=NULL,upload_id=$2,document_id=NULL,token_hash=NULL WHERE id=$1',
            [row.id, randomUUID()],
          );
      }
    });
    for (const item of checklist.items)
      if (item.disposition !== 'not_applicable')
        item.workflowStatus = workflowStatus(
          await this.document(owner, item.type),
        );
    return checklist;
  }
  async list(actor: User, owner = actor.id) {
    await this.access(actor, owner);
    const checklist = await this.sync(owner);
    const rows = await this.db.query(
      "SELECT * FROM document_requests WHERE owner_id=$1 ORDER BY (status='pending') DESC,created_at DESC LIMIT 100",
      [owner],
    );
    const items = [];
    for (const r of rows) {
      const doc = await this.document(owner, r.document_type, r.document_id);
      items.push({
        id: r.id,
        type: r.document_type,
        label: documentTypeInfo(r.document_type)?.label,
        status: r.status,
        documentStatus: workflowStatus(doc),
        condition: r.required_condition,
        instructions: this.decode(r).instructions,
        documentId: r.document_id || doc?.id || null,
        expiresAt: r.expires_at,
      });
    }
    return {
      items,
      pending: items.filter((r) => r.status === 'pending').length,
      checklist,
      programme: await this.selected(owner),
    };
  }
  async remind(actor: User, owner: string, id: string, system = false) {
    await this.access(actor, owner);
    await this.sync(owner);
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        "SELECT * FROM document_requests WHERE id=$1 AND owner_id=$2 AND status='pending' FOR UPDATE",
        [id, owner],
      );
      if (!r || r.consumed_at)
        throw new BadRequestException(
          'This request is no longer awaiting an upload',
        );
      const current = workflowStatus(
        await this.document(owner, r.document_type, r.document_id, m),
      );
      if (!['missing', 'rejected', 'scan_failed', 'expired'].includes(current)) {
        await m.query("UPDATE document_requests SET token_hash=NULL,next_reminder_at=now()+interval '1 day' WHERE id=$1",[id]);
        await m.query("UPDATE auth_mail_jobs SET status='expired',payload=NULL WHERE document_request_id=$1 AND status='pending'",[id]);
        return {id,waitingForReview:true,notice:'A document is already in progress. Open its latest status or review instead of uploading again.'};
      }
      if (
        r.token_hash &&
        new Date(r.expires_at) > new Date() &&
        new Date(r.next_reminder_at) > new Date()
      )
        throw new ConflictException(
          'A request was already sent. Wait until its reminder interval or revoke it.',
        );
      const token = randomBytes(32).toString('hex'),
        seconds = this.setting('DOCUMENT_LINK_SECONDS', 172800, 604800),
        interval = Math.max(86400,this.setting('DOCUMENT_REMINDER_SECONDS', 259200, 2592000)),
        expires = new Date(Date.now() + seconds * 1000);
      const hash = linkDigest(token),
        href = '/document-upload#' + token;
      await m.query(
        "UPDATE auth_mail_jobs SET status='expired',payload=NULL WHERE document_request_id=$1 AND status='pending'",
        [id],
      );
      await m.query(
        "UPDATE document_requests SET token_hash=$2,expires_at=$3,next_reminder_at=now()+$4*interval '1 second',updated_at=now() WHERE id=$1",
        [id, hash, expires, interval],
      );
      const [user] = await m.query(
        'SELECT email,"firstName","notificationPreferences","isEmailVerified" FROM users WHERE id=$1 AND "isActive"=true',
        [owner],
      );
      if (!user) throw new BadRequestException('Student unavailable');
      const label = documentTypeInfo(r.document_type)!.label;
      if (user.notificationPreferences?.inApp !== false)
        await m
          .getRepository(InAppNotification)
          .createQueryBuilder()
          .insert()
          .values({
            userId: owner,
            dedupeKey: 'document-request:' + id + ':' + hash.slice(0, 12),
            type: 'document_request',
            title: 'Document pending: ' + label,
            body: 'Open your private document requests to review the next step.',
            href: '/support',
            readAt: null,
          })
          .orIgnore()
          .execute();
      const send =
        user.isEmailVerified && user.notificationPreferences?.email !== false;
      if (send) {
        const url = new URL(
          href,
          this.config.get<string>('FRONTEND_URL', 'http://localhost:3000'),
        ).href;
        const contacts = this.contacts();
        const text = `Hi ${user.firstName},\n\nPending document: ${label}\n${this.decode(r).instructions}\n\nUpload pending document: ${url}\nLink expires: ${expires.toISOString()}. Sign in to the intended student account before uploading.\nFiles remain subject to security scanning and review; upload is not official verification.\nSupport: ${contacts.email} (${contacts.hours}).`;
        const job = await this.auth.enqueue(
          owner,
          {
            to: user.email,
            subject: 'DigiAbroad: Complete your pending documents',
            text,
          },
          m,
          seconds,
        );
        await m.query(
          'UPDATE auth_mail_jobs SET document_request_id=$2,document_request_token_hash=$3 WHERE id=$1',
          [job, id, hash],
        );
      }
      await this.event(m, owner, system ? null : actor.id, id, system ? 'document_request.reminder_scheduled' : 'document_request.link_issued');
      return { id, url: href, expiresAt: expires, emailQueued: send };
    });
  }
  private async token(
    owner: string,
    token: string,
    m: EntityManager,
    lock = false,
  ) {
    if (!/^[a-f0-9]{64}$/.test(token || ''))
      throw new BadRequestException('Upload link is unavailable or expired');
    const [r] = await m.query(
      "SELECT * FROM document_requests WHERE owner_id=$1 AND token_hash=$2 AND status='pending' AND expires_at>now() AND consumed_at IS NULL" +
        (lock ? ' FOR UPDATE' : ''),
      [owner, linkDigest(token)],
    );
    if (!r)
      throw new BadRequestException('Upload link is unavailable or expired');
    return r;
  }
  async inspect(actor: User, token: string) {
    if (actor.role !== 'student')
      throw new ForbiddenException('Sign in with the intended student account');
    const r = await this.token(actor.id, token, this.db.manager);
    return {
      id: r.id,
      label: documentTypeInfo(r.document_type)?.label,
      instructions: this.decode(r).instructions,
      expiresAt: r.expires_at,
      condition: r.required_condition,
    };
  }
  async upload(
    actor: User,
    token: string,
    file: Express.Multer.File,
    autoExtract: boolean,
  ) {
    if (actor.role !== 'student')
      throw new ForbiddenException('A student account is required');
    if (!file) throw new BadRequestException('Choose a document file');
    return this.db.transaction(async (m) => {
      const r = await this.token(actor.id, token, m, true);
      const result = await this.vault.upload(actor.id, file, {
        documentType: r.document_type,
        uploadId: r.upload_id,
        autoExtract: autoExtract ? 'true' : 'false',
      });
      await m.query(
        'UPDATE document_requests SET document_id=$2,consumed_at=now(),updated_at=now() WHERE id=$1',
        [r.id, result.id],
      );
      await m.query(
        "UPDATE auth_mail_jobs SET status='expired',payload=NULL WHERE document_request_id=$1 AND status='pending'",
        [r.id],
      );
      await this.event(
        m,
        actor.id,
        actor.id,
        r.id,
        'document_request.upload_submitted',
      );
      return {
        documentId: result.id,
        status: 'quarantined',
        message:
          'Upload received. Security scanning and any requested OCR must complete before review.',
      };
    });
  }
  async revoke(actor: User, owner: string, id: string) {
    await this.access(actor, owner);
    await this.db.transaction(async (m) => {
      const [r] = await m.query(
        "UPDATE document_requests SET status='cancelled',token_hash=NULL,updated_at=now() WHERE id=$1 AND owner_id=$2 RETURNING id",
        [id, owner],
      );
      if (!r) throw new BadRequestException('Request unavailable');
      await m.query(
        "UPDATE auth_mail_jobs SET status='expired',payload=NULL WHERE document_request_id=$1 AND status='pending'",
        [id],
      );
      await this.event(m, owner, actor.id, id, 'document_request.cancelled');
    });
    return { cancelled: true };
  }
  async history(actor: User, owner: string, id: string) {
    await this.access(actor, owner);
    return this.db.query(
      'SELECT action,created_at FROM stakeholder_workflow_events WHERE owner_id=$1 AND resource_id=$2 ORDER BY created_at DESC,id DESC LIMIT 50',
      [owner, id],
    );
  }
  async callback(
    actor: User,
    body: {
      phone: string;
      preferredTime: string;
      category: string;
      message?: string;
      consent: boolean;
    },
  ) {
    if (actor.role !== 'student' || body.consent !== true)
      throw new BadRequestException('Student contact consent is required');
    return this.db.transaction(async (m) => {
      await m.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [actor.id]);
      const [recent] = await m.query(
        "SELECT id FROM expert_callback_requests WHERE owner_id=$1 AND status='pending' AND created_at>now()-interval '1 day'",
        [actor.id],
      );
      if (recent)
        throw new ConflictException(
          'A callback is already pending. Review it in support.',
        );
      const id = randomUUID();
      await m.query(
        'INSERT INTO expert_callback_requests(id,owner_id,payload)VALUES($1,$2,$3)',
        [
          id,
          actor.id,
          this.encode(actor.id, id, {
            ...body,
            consentedAt: new Date().toISOString(),
          }),
        ],
      );
      await this.event(m, actor.id, actor.id, id, 'callback.created');
      return { id, status: 'pending' };
    });
  }
  async callbacks(actor: User, page = 1) {
    const rows = await this.db.query(
      `SELECT c.* FROM expert_callback_requests c WHERE $1='admin' OR c.owner_id=$2 OR ($1='consultant' AND EXISTS(SELECT 1 FROM student_consultant_assignments a WHERE a."studentId"=c.owner_id AND a."consultantId"=$2)) ORDER BY c.created_at DESC LIMIT 20 OFFSET $3`,
      [actor.role, actor.id, (page - 1) * 20],
    );
    return rows.map((r: any) => ({
      id: r.id,
      ownerId: r.owner_id,
      status: r.status,
      revision: r.revision,
      createdAt: r.created_at,
      ...this.decode(r),
    }));
  }
  async callbackStatus(
    actor: User,
    id: string,
    status: string,
    revision: number,
  ) {
    if (!['admin', 'consultant'].includes(actor.role))
      throw new ForbiddenException('Staff access required');
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        'SELECT * FROM expert_callback_requests WHERE id=$1 FOR UPDATE',
        [id],
      );
      if (!r) throw new BadRequestException('Callback unavailable');
      await this.access(actor, r.owner_id, m);
      if (r.revision !== revision)
        throw new ConflictException('Reload the latest request');
      await m.query(
        'UPDATE expert_callback_requests SET status=$2,revision=revision+1,updated_at=now() WHERE id=$1',
        [id, status],
      );
      await this.event(m, r.owner_id, actor.id, id, 'callback.' + status);
      return { status };
    });
  }
  async onModuleInit() {
    await this.db.query('SELECT id,evidence_expired FROM document_requests LIMIT 0');
    await this.db.query('SELECT id,revision FROM expert_callback_requests LIMIT 0');
    this.setting('DOCUMENT_LINK_SECONDS',172800,604800);
    this.setting('DOCUMENT_REMINDER_SECONDS',259200,2592000);
    this.timer = setInterval(
      () =>
        void this.tick().catch(() =>
          this.logger.error(
            'Document reminders will retry; private values redacted.',
          ),
        ),
      60000,
    );
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      // Bounded batches and durable due dates; multiple workers serialize per request.
      const owners = await this.db.query(
        'SELECT id AS owner_id FROM users WHERE role=\'student\' AND "isActive"=true AND id::text>$1 ORDER BY id::text LIMIT 100',
        [this.ownerCursor],
      );
      for (const { owner_id } of owners)
        await this.sync(owner_id).catch(() =>
          this.logger.error(
            'One document summary could not be synchronized; it will retry.',
          ),
        );
      this.ownerCursor =
        owners.length === 100 ? owners[owners.length - 1].owner_id : '';
      if (this.config.get('DOCUMENT_REMINDERS_ENABLED', 'false') !== 'true')
        return;
      const due = await this.db.query(
        `SELECT id,owner_id FROM document_requests WHERE status='pending' AND consumed_at IS NULL AND next_reminder_at<=now() AND(origin<>'rule' OR EXISTS(SELECT 1 FROM student_profiles p WHERE p."userId"=owner_id AND p."portfolioCompletedAt" IS NOT NULL)) ORDER BY next_reminder_at LIMIT 50`,
      );
      for (const r of due)
        await this.remind(
          { id: r.owner_id, role: 'student' } as User,
          r.owner_id,
          r.id,
          true,
        ).catch((e) => {
          if (
            !(e instanceof ConflictException) &&
            !(e instanceof BadRequestException)
          )
            throw e;
        });
    } finally {
      this.running = false;
    }
  }
}
