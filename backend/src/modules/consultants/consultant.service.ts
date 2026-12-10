import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from '../users/entities/user.entity';
import {
  StudentConsultantAssignment,
  ConsultantAssignmentEvent,
} from './consultant.entity';
import { AssignConsultantDto, DirectoryQuery } from './consultant.dto';
import { assertConsultantAccess } from './consultant-access';
import {
  ProgrammeApplication,
  ProgrammeApplicationTask,
} from '../programme-applications/programme-application.entity';
import { emitNotification } from '../notifications/notification-events';
@Injectable()
export class ConsultantService {
  constructor(
    @InjectRepository(StudentConsultantAssignment)
    private readonly assignments: Repository<StudentConsultantAssignment>,
  ) {}
  async mine(actor: User) {
    const assignment = await this.assignments.findOne({
      where: { studentId: actor.id },
    });
    const consultant = assignment?.consultantId
      ? await this.assignments.manager
          .getRepository(User)
          .findOne({
            where: {
              id: assignment.consultantId,
              role: UserRole.CONSULTANT,
              isActive: true,
            },
            select: { id: true, firstName: true, lastName: true, email: true },
          })
      : null;
    return { consultant, revision: assignment?.revision || 0 };
  }
  private admin(user: User) {
    if (user.role !== UserRole.ADMIN)
      throw new ForbiddenException('Administrator access required');
  }
  async current(actor: User, studentId: string) {
    this.admin(actor);
    return (
      (await this.assignments.findOne({ where: { studentId } })) || {
        studentId,
        consultantId: null,
        revision: 0,
      }
    );
  }
  async directory(actor: User, q: DirectoryQuery) {
    this.admin(actor);
    const page = q.page || 1;
    const query = this.assignments.manager
      .getRepository(User)
      .createQueryBuilder('u')
      .select(['u.id', 'u.firstName', 'u.lastName', 'u.email', 'u.role'])
      .where('u.role = :role AND u.isActive = true', { role: q.role });
    if (q.search)
      query.andWhere(
        "(u.email ILIKE :search ESCAPE '!' OR u.firstName ILIKE :search ESCAPE '!' OR u.lastName ILIKE :search ESCAPE '!')",
        { search: '%' + q.search.replace(/[!%_]/g, '!$&') + '%' },
      );
    const [items, total] = await query
      .orderBy('u.email', 'ASC')
      .skip((page - 1) * 20)
      .take(20)
      .getManyAndCount();
    return { items, total, page, pageSize: 20 };
  }
  async list(actor: User, page = 1) {
    const qb = this.assignments
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.student', 's')
      .leftJoinAndSelect('a.consultant', 'c')
      .select([
        'a.studentId',
        'a.consultantId',
        'a.revision',
        'a.updatedAt',
        's.id',
        's.firstName',
        's.lastName',
        's.email',
        'c.id',
        'c.firstName',
        'c.lastName',
        'c.email',
      ]);
    if (actor.role !== UserRole.ADMIN)
      qb.where('a.consultantId = :id', { id: actor.id }).andWhere(
        's."isActive" = true AND s.role = :studentRole',
        { studentRole: UserRole.STUDENT },
      );
    const [items, total] = await qb
      .orderBy('a.updatedAt', 'DESC')
      .addOrderBy('a.studentId', 'ASC')
      .skip((page - 1) * 20)
      .take(20)
      .getManyAndCount();
    return { items, total, page, pageSize: 20 };
  }
  async set(actor: User, input: AssignConsultantDto) {
    this.admin(actor);
    return this.assignments.manager.transaction(async (manager) => {
      const student = await manager.getRepository(User).findOne({
        where: {
          id: input.studentId,
          role: UserRole.STUDENT,
          isActive: true,
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!student) throw new NotFoundException('Active student not found');
      const repo = manager.getRepository(StudentConsultantAssignment),
        existing = await repo.findOne({
          where: { studentId: student.id },
          lock: { mode: 'pessimistic_write' },
        });
      if ((existing?.revision || 0) !== input.expectedRevision)
        throw new ConflictException(
          'Assignment changed. Refresh before retrying.',
        );
      const consultantId = input.consultantId || null;
      if (consultantId) {
        const consultant = await manager.getRepository(User).findOne({
          where: {
            id: consultantId,
            role: UserRole.CONSULTANT,
            isActive: true,
          },
          lock: { mode: 'pessimistic_read' },
        });
        if (!consultant)
          throw new BadRequestException('Choose an active consultant');
      }
      if ((existing?.consultantId || null) === consultantId)
        throw new BadRequestException(
          'This assignment already has that consultant',
        );
      const previous = existing?.consultantId || null,
        revision = (existing?.revision || 0) + 1;
      const result = await repo.save({
        studentId: student.id,
        consultantId,
        revision,
        assignedBy: actor.id,
        updatedAt: new Date(),
      });
      await manager.getRepository(ConsultantAssignmentEvent).save({
        studentId: student.id,
        previousConsultantId: previous,
        consultantId,
        actorId: actor.id,
        revision,
        reason: input.reason,
      });
      for (const recipient of [student.id, consultantId, previous].filter(
        (id): id is string => !!id,
      ))
        await emitNotification(
          manager,
          recipient,
          'assignment:' + student.id + ':' + revision,
          'assignment',
          'Consultant assignment updated',
          'Your consultant workspace assignment has changed. Open your workspace for current details.',
          recipient === student.id ? '/dashboard' : '/consultants',
        );
      return result;
    });
  }
  async history(actor: User, studentId: string, page = 1) {
    this.admin(actor);
    const [items, total] = await this.assignments.manager
      .getRepository(ConsultantAssignmentEvent)
      .findAndCount({
        where: { studentId },
        order: { revision: 'DESC' },
        take: 30,
        skip: (page - 1) * 30,
      });
    return { items, total, page, pageSize: 30 };
  }
  async workspace(actor: User, studentId: string) {
    await assertConsultantAccess(this.assignments.manager, actor, studentId);
    const student = await this.assignments.manager.getRepository(User).findOne({
      where: { id: studentId, isActive: true, role: UserRole.STUDENT },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    const applications = await this.assignments.manager
      .getRepository(ProgrammeApplication)
      .find({
        where: { userId: studentId },
        order: { updatedAt: 'DESC' },
        take: 50,
      });
    const tasks = await this.assignments.manager
      .getRepository(ProgrammeApplicationTask)
      .createQueryBuilder('t')
      .innerJoin('t.application', 'app')
      .where('app.userId = :id', { id: studentId })
      .andWhere('t.completed = false')
      .andWhere("app.status NOT IN ('rejected','withdrawn')")
      .orderBy('t.dueDate', 'ASC', 'NULLS LAST')
      .take(100)
      .getMany();
    return { student, applications, pendingTasks: tasks };
  }
}
