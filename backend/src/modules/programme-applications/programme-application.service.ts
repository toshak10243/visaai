import { User } from '../users/entities/user.entity';
import { assertConsultantAccess } from '../consultants/consultant-access';
import {
  emitNotification,
  notifyAssignedConsultant,
} from '../notifications/notification-events';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  ProgrammeApplication,
  ProgrammeApplicationEvent,
  ProgrammeApplicationTask,
  ProgrammeStatus,
} from './programme-application.entity';
import { ProgrammeShortlist } from '../shortlisting/shortlist.entity';
import { EligibilityRuleSet } from '../eligibility/eligibility.entity';
import {
  currentRule,
  publicProgramme,
} from '../shortlisting/shortlist.service';
import {
  AddApplicationTaskDto,
  AddCommunicationDto,
  ChangeProgrammeStatusDto,
  CompleteApplicationTaskDto,
  ManualApplicationDto,
  RecordOfferDto,
  RevisionDto,
} from './programme-application.dto';
export const transitions: Record<ProgrammeStatus, ProgrammeStatus[]> = {
  preparing: ['submitted', 'withdrawn'],
  submitted: ['additional_documents_required', 'rejected', 'withdrawn'],
  additional_documents_required: ['submitted', 'rejected', 'withdrawn'],
  offer_received: ['withdrawn'],
  rejected: [],
  withdrawn: [],
};
export function validateOffer(input: RecordOfferDto) {
  if (input.type === 'conditional' && !input.conditions.length)
    throw new BadRequestException(
      'A conditional offer must list its conditions',
    );
  if (input.type === 'unconditional' && input.conditions.length)
    throw new BadRequestException(
      'Use conditional offer when outstanding conditions exist',
    );
  if (input.conditions.some((c) => !c.trim()))
    throw new BadRequestException('Conditions must not be blank');
}
@Injectable()
export class ProgrammeApplicationService {
  constructor(
    @InjectRepository(ProgrammeApplication)
    private readonly apps: Repository<ProgrammeApplication>,
  ) {}
  private async owned(
    manager: EntityManager,
    userId: string,
    id: string,
    lock = false,
    actor?: User,
  ) {
    const app = await manager.getRepository(ProgrammeApplication).findOne({
      where: actor ? { id } : { id, userId },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!app) throw new NotFoundException('Application not found');
    if (actor) await assertConsultantAccess(manager, actor, app.userId, lock);
    return app;
  }
  async list(userId: string) {
    return this.apps.find({
      where: { userId },
      order: { updatedAt: 'DESC', id: 'DESC' },
      take: 50,
    });
  }
  async detail(userId: string, id: string, actor?: User) {
    const app = await this.owned(this.apps.manager, userId, id, false, actor);
    const tasks = await this.apps.manager
      .getRepository(ProgrammeApplicationTask)
      .find({
        where: { applicationId: id },
        order: { createdAt: 'ASC', id: 'ASC' },
        take: 100,
      });
    return { ...app, tasks };
  }
  async events(userId: string, id: string, page = 1, actor?: User) {
    await this.owned(this.apps.manager, userId, id, false, actor);
    const [items, total] = await this.apps.manager
      .getRepository(ProgrammeApplicationEvent)
      .findAndCount({
        where: { applicationId: id },
        order: { revision: 'DESC' },
        skip: (page - 1) * 30,
        take: 30,
      });
    return { items, total, page, pageSize: 30 };
  }
  async create(userId: string, shortlistId: string) {
    return this.apps.manager.transaction(async (manager) => {
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
        ['applications:' + userId],
      );
      const saved = await manager
        .getRepository(ProgrammeShortlist)
        .findOne({ where: { id: shortlistId, userId } });
      if (!saved) throw new NotFoundException('Saved programme not found');
      const existing = await manager
        .getRepository(ProgrammeApplication)
        .findOne({ where: { userId, scopeKey: saved.scopeKey } });
      if (existing) return existing;
      const rule = await manager.getRepository(EligibilityRuleSet).findOne({
        where: { scopeKey: saved.scopeKey, state: 'published' },
        lock: { mode: 'pessimistic_read' },
      });
      if (!rule || !currentRule(rule))
        throw new BadRequestException(
          'Updated verified programme rules are required before creating a new application',
        );
      const repo = manager.getRepository(ProgrammeApplication);
      if ((await repo.count({ where: { userId } })) >= 50)
        throw new BadRequestException(
          'Application tracking is limited to 50 programme scopes',
        );
      const app = await repo.save(
        repo.create({
          userId,
          scopeKey: saved.scopeKey,
          sourceRuleId: rule.id,
          programme: publicProgramme(rule),
          status: 'preparing',
          revision: 1,
          offer: null,
        }),
      );
      await manager.getRepository(ProgrammeApplicationEvent).save({
        applicationId: app.id,
        actorId: userId,
        revision: 1,
        type: 'created',
        reason: 'Created a manual tracking record from the saved programme.',
        payload: {
          status: 'preparing',
          sourceRuleId: rule.id,
          programmeVersion: rule.version,
        },
      });
      await notifyAssignedConsultant(
        manager,
        userId,
        'app:' + app.id + ':1',
        'application',
        'New application tracking record',
        '/consultants',
      );
      return app;
    });
  }
  /**
   * Records an application for a programme that has no published rule yet. No
   * requirements or fees are attached, so nothing here claims to be verified.
   */
  async createManual(user: User, input: ManualApplicationDto) {
    if (user.role !== 'student')
      throw new BadRequestException('Only a student can add an application');
    const scopeKey = createHash('sha256')
      .update(
        ['manual', input.country, input.institution, input.programme, input.intakeDate]
          .join('|')
          .toLocaleLowerCase(),
      )
      .digest('hex');
    return this.apps.manager.transaction(async (manager) => {
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
        ['applications:' + user.id],
      );
      const repo = manager.getRepository(ProgrammeApplication);
      const existing = await repo.findOne({
        where: { userId: user.id, scopeKey },
      });
      if (existing) return existing;
      if ((await repo.count({ where: { userId: user.id } })) >= 50)
        throw new BadRequestException(
          'Application tracking is limited to 50 programme scopes',
        );
      const app = await repo.save(
        repo.create({
          userId: user.id,
          scopeKey,
          sourceRuleId: null,
          programme: { ...input, version: 0, selfEntered: true },
          status: 'preparing',
          revision: 1,
          offer: null,
        }),
      );
      await manager.getRepository(ProgrammeApplicationEvent).save({
        applicationId: app.id,
        actorId: user.id,
        revision: 1,
        type: 'created',
        reason: 'Added by the student. Programme details are not verified.',
        payload: { status: 'preparing', selfEntered: true },
      });
      await notifyAssignedConsultant(
        manager,
        user.id,
        'app:' + app.id + ':1',
        'application',
        'New application tracking record',
        '/consultants',
      );
      return app;
    });
  }
  private async mutate(
    userId: string,
    id: string,
    input: RevisionDto,
    actor: User | undefined,
    action: (
      manager: EntityManager,
      app: ProgrammeApplication,
    ) => Promise<{ type: string; payload: Record<string, unknown> }>,
  ) {
    return this.apps.manager.transaction(async (manager) => {
      const app = await this.owned(manager, userId, id, true, actor);
      if (app.revision !== input.revision)
        throw new ConflictException(
          'This application changed. Refresh before retrying your update.',
        );
      const event = await action(manager, app);
      app.revision++;
      await manager.getRepository(ProgrammeApplication).save(app);
      await manager.getRepository(ProgrammeApplicationEvent).save({
        applicationId: app.id,
        actorId: actor?.id || userId,
        revision: app.revision,
        type: event.type,
        reason: input.reason,
        payload: event.payload,
      });
      if (actor)
        await emitNotification(
          manager,
          app.userId,
          'app:' + id + ':' + app.revision,
          'application',
          'Application tracking updated',
          'Your application record was updated. Open applications to review the details.',
          '/applications',
        );
      else
        await notifyAssignedConsultant(
          manager,
          app.userId,
          'app:' + id + ':' + app.revision,
          'application',
          'Assigned application updated',
          '/consultants',
        );
      return app;
    });
  }
  async status(
    userId: string,
    id: string,
    input: ChangeProgrammeStatusDto,
    actor?: User,
  ) {
    return this.mutate(userId, id, input, actor, async (_, app) => {
      if (!transitions[app.status].includes(input.status))
        throw new BadRequestException(
          'This status transition is not allowed. Record offers using the offer form.',
        );
      const previous = app.status;
      app.status = input.status;
      return {
        type: 'status',
        payload: { previous, status: app.status, manualTrackingOnly: true },
      };
    });
  }
  async task(
    userId: string,
    id: string,
    input: AddApplicationTaskDto,
    actor?: User,
  ) {
    return this.mutate(userId, id, input, actor, async (manager, app) => {
      if (['withdrawn', 'rejected'].includes(app.status))
        throw new BadRequestException(
          'Cannot add tasks to a closed application',
        );
      if (input.kind === 'deadline' && !input.dueDate)
        throw new BadRequestException('A deadline needs a due date');
      const repo = manager.getRepository(ProgrammeApplicationTask);
      if ((await repo.count({ where: { applicationId: id } })) >= 100)
        throw new BadRequestException(
          'An application can have up to 100 checklist/deadline items',
        );
      const task = await repo.save({
        applicationId: id,
        title: input.title,
        kind: input.kind,
        dueDate: input.dueDate || null,
        completed: false,
      });
      return {
        type: 'task_added',
        payload: {
          taskId: task.id,
          title: task.title,
          kind: task.kind,
          dueDate: task.dueDate,
        },
      };
    });
  }
  async complete(
    userId: string,
    id: string,
    taskId: string,
    input: CompleteApplicationTaskDto,
    actor?: User,
  ) {
    return this.mutate(userId, id, input, actor, async (manager, app) => {
      if (['withdrawn', 'rejected'].includes(app.status))
        throw new BadRequestException(
          'Cannot change tasks on a closed application',
        );
      const repo = manager.getRepository(ProgrammeApplicationTask),
        task = await repo.findOne({ where: { id: taskId, applicationId: id } });
      if (!task) throw new NotFoundException('Application task not found');
      if (task.completed === input.completed)
        throw new BadRequestException('Task already has that completion state');
      task.completed = input.completed;
      await repo.save(task);
      return {
        type: 'task_updated',
        payload: {
          taskId: task.id,
          title: task.title,
          completed: task.completed,
        },
      };
    });
  }
  async communication(
    userId: string,
    id: string,
    input: AddCommunicationDto,
    actor?: User,
  ) {
    return this.mutate(userId, id, input, actor, async () => {
      if (input.occurredOn > new Date().toISOString().slice(0, 10))
        throw new BadRequestException(
          'A recorded communication cannot be future-dated',
        );
      return {
        type: 'communication',
        payload: {
          channel: input.channel,
          direction: input.direction,
          occurredOn: input.occurredOn,
          subject: input.subject,
          body: input.body,
          delivery: 'manual_record_only',
        },
      };
    });
  }
  async offer(userId: string, id: string, input: RecordOfferDto, actor?: User) {
    validateOffer(input);
    return this.mutate(userId, id, input, actor, async (_, app) => {
      if (
        ![
          'submitted',
          'additional_documents_required',
          'offer_received',
        ].includes(app.status)
      )
        throw new BadRequestException(
          'Record submission before recording an offer; closed applications cannot be changed',
        );
      const previous = app.offer;
      app.offer = {
        type: input.type,
        conditions: input.conditions,
        acceptanceDeadline: input.acceptanceDeadline || null,
        reference: input.reference,
        notes: input.notes,
      };
      app.status = 'offer_received';
      return {
        type: 'offer',
        payload: {
          previous,
          offer: app.offer,
          status: app.status,
          manualTrackingOnly: true,
        },
      };
    });
  }
}
