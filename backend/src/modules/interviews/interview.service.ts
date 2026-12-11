import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, Not } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { InterviewSession } from './interview.entity';
import { User } from '../users/entities/user.entity';
import { emitNotification } from '../notifications/notification-events';
import { StudentProfile } from '../profiles/entities/profile.entity';
import { AnswerInterviewDto, StartInterviewDto } from './interview.dto';
import {
  assertFeedback,
  Feedback,
  nextQuestion,
  NOTICE,
  QUESTION_VERSION,
  questionAt,
  summary,
  Turn,
} from './interview.engine';

function redact(value: string) {
  return value
    .replace(/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/g, '[email removed]')
    .replace(/(?<!\w)\+?\d[\d ()-]{7,}\d(?!\w)/g, '[number removed]');
}
@Injectable()
export class InterviewService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(InterviewSession)
    private readonly sessions: Repository<InterviewSession>,
    @InjectRepository(StudentProfile)
    private readonly profiles: Repository<StudentProfile>,
  ) {}
  private async ai(
    path: string,
    body?: unknown,
    timeout = 50000,
  ): Promise<Record<string, unknown>> {
    if (
      process.env.INTERVIEW_AI_ENABLED !== 'true' ||
      !process.env.OCR_SERVICE_KEY
    )
      throw new ServiceUnavailableException(
        'AI interview is not configured. Practice mode remains available.',
      );
    try {
      const response = await fetch(
        `${process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000'}/api/v1/interview/${path}`,
        {
          method: body ? 'POST' : 'GET',
          headers: {
            'X-Service-Key': process.env.OCR_SERVICE_KEY,
            'Content-Type': 'application/json',
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
          signal: AbortSignal.timeout(timeout),
        },
      );
      if (!response.ok) throw Error('Provider unavailable');
      const text = await response.text();
      if (text.length > 32000) throw Error('Response too large');
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new ServiceUnavailableException(
        'AI feedback is unavailable. Your submitted answer was not advanced; retry shortly.',
      );
    }
  }
  async capabilities() {
    let aiAvailable = false;
    try {
      aiAvailable =
        (await this.ai('status', undefined, 3000)).available === true;
    } catch {
      /* configuration-only status; no provider call */
    }
    return {
      aiAvailable,
      provider: 'Anthropic',
      practiceAvailable: true,
      questionVersion: QUESTION_VERSION,
      notice: NOTICE,
      maxBaseQuestions: 6,
      maxFollowUps: 2,
      profileFields: [
        'qualification',
        'major',
        'institution',
        'programme',
        'careerGoals',
        'fundingSource',
        'studyGap',
      ],
      voice: 'Optional browser dictation; text input always available.',
    };
  }
  private view(s: InterviewSession) {
    const { pendingToken, pendingAt, turnAttempts, userId, user, ...visible } =
      s;
    void pendingToken;
    void turnAttempts;
    void userId;
    void user;
    return {
      ...visible,
      processing:
        !!pendingAt && Date.now() - new Date(pendingAt).getTime() < 90000,
      notice: NOTICE,
    };
  }
  async list(userId: string) {
    return this.sessions.find({
      where: { userId, status: Not('deleted') },
      select: {
        id: true,
        country: true,
        mode: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        report: true,
        revision: true,
      },
      order: { createdAt: 'DESC' },
      take: 30,
    });
  }
  async get(userId: string, id: string) {
    const s = await this.sessions.findOneBy({
      id,
      userId,
      status: Not('deleted'),
    });
    if (!s) throw new NotFoundException('Interview not found');
    return this.view(s);
  }
  async start(user: User, body: StartInterviewDto) {
    if (body.mode === 'ai') {
      if (!body.externalAiConsent)
        throw new BadRequestException(
          'Consent to external AI processing is required for AI mode.',
        );
      if (
        process.env.NODE_ENV === 'production' &&
        (!['pro', 'premium'].includes(user.plan) ||
          !user.planExpiresAt ||
          new Date(user.planExpiresAt) <= new Date())
      )
        throw new ForbiddenException(
          'An active interview-enabled plan is required.',
        );
      if (!(await this.capabilities()).aiAvailable)
        throw new ServiceUnavailableException(
          'AI provider is not configured; choose clearly labelled practice mode.',
        );
    }
    const profile = await this.profiles.findOneBy({ userId: user.id });
    const context: Record<string, string> = {};
    const fields = {
      qualification: profile?.degreeName,
      major: profile?.major,
      institution: profile?.targetUniversity,
      programme: profile?.targetCourse,
      careerGoals: profile?.careerGoals,
      fundingSource: profile?.sourceOfFunds,
      studyGap: profile?.hasAcademicGap
        ? `${profile.academicGapMonths} months reported`
        : undefined,
    };
    for (const [key, value] of Object.entries(fields))
      if (value) context[key] = redact(String(value).slice(0, 1000));
    return this.db.transaction(async (manager) => {
      await manager.findOne(User, {
        where: { id: user.id },
        lock: { mode: 'pessimistic_write' },
      });
      const repo = manager.getRepository(InterviewSession);
      if (await repo.countBy({ userId: user.id, status: 'active' }))
        throw new ConflictException(
          'Resume or end your existing active interview first.',
        );
      const count = await repo
        .createQueryBuilder('s')
        .where('s."userId"=:id AND s."createdAt">=:since', {
          id: user.id,
          since: new Date(Date.now() - 86400000),
        })
        .getCount();
      if (count >= 5)
        throw new ConflictException(
          'Practice safety limit reached: five new sessions per rolling 24 hours.',
        );
      const s = await repo.save(
        repo.create({
          userId: user.id,
          country: body.country,
          mode: body.mode,
          status: 'active',
          revision: 0,
          profileSnapshot: context,
          turns: [],
          currentQuestion: questionAt(body.country, 0),
          report: null,
          consentedAt: body.mode === 'ai' ? new Date() : null,
          questionVersion: QUESTION_VERSION,
          pendingToken: null,
          pendingAt: null,
          turnAttempts: 0,
        }),
      );
      return this.view(s);
    });
  }
  async answer(userId: string, id: string, body: AnswerInterviewDto) {
    const answer = redact(body.answer.trim());
    if (!answer)
      throw new BadRequestException('Enter an answer before submitting.');
    const claim = await this.db.transaction(async (manager) => {
      const repo = manager.getRepository(InterviewSession);
      const s = await repo.findOne({
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!s) throw new NotFoundException('Interview not found');
      const duplicate = s.turns.find((t) => t.requestId === body.requestId);
      if (duplicate) {
        if (duplicate.answer !== answer)
          throw new ConflictException(
            'Request ID already used for a different answer.',
          );
        return { session: s, token: null };
      }
      if (s.status !== 'active' || !s.currentQuestion)
        throw new ConflictException('This session has ended.');
      if (s.questionVersion !== QUESTION_VERSION)
        throw new ConflictException(
          'The question bank changed. End this session and start a new version.',
        );
      if (s.mode === 'ai') {
        if (!s.consentedAt)
          throw new ForbiddenException('External AI consent is missing.');
        const currentUser = await manager.findOneBy(User, { id: userId });
        if (!currentUser?.isActive)
          throw new ForbiddenException('Account is inactive.');
        if (
          process.env.NODE_ENV === 'production' &&
          (!['pro', 'premium'].includes(currentUser.plan) ||
            !currentUser.planExpiresAt ||
            new Date(currentUser.planExpiresAt) <= new Date())
        )
          throw new ForbiddenException(
            'An active interview-enabled plan is required.',
          );
      }
      if (s.revision !== body.revision)
        throw new ConflictException(
          'The question changed. Refresh this interview before answering.',
        );
      if (s.pendingAt && Date.now() - new Date(s.pendingAt).getTime() < 90000)
        throw new ConflictException(
          'An answer is already processing. Refresh shortly.',
        );
      if (s.turnAttempts >= 3)
        throw new ConflictException(
          'AI retry limit reached for this question. End this session and try again later.',
        );
      s.pendingToken = randomUUID();
      s.pendingAt = new Date();
      s.turnAttempts++;
      await repo.save(s);
      return { session: s, token: s.pendingToken };
    });
    if (!claim.token) return this.view(claim.session);
    try {
      const s = claim.session;
      let feedback: Feedback | null = null;
      let provider: string | null = null;
      let model: string | null = null;
      let promptVersion = 'practice-no-ai-v1';
      let usage: Turn['usage'] = null;
      if (s.mode === 'ai') {
        const response = await this.ai('turn', {
          country: s.country,
          question: s.currentQuestion!.text,
          answer,
          profile: s.profileSnapshot,
          previous_questions: s.turns.map((t) => t.question.text),
        });
        feedback = assertFeedback(response.feedback, answer);
        if (
          response.provider !== 'anthropic' ||
          typeof response.model !== 'string' ||
          response.model.length > 150 ||
          typeof response.promptVersion !== 'string' ||
          response.promptVersion.length > 100
        )
          throw Error('Invalid provider metadata');
        provider = response.provider;
        model = response.model;
        promptVersion = response.promptVersion;
        const u = response.usage as Record<string, unknown>;
        if (
          !u ||
          !Number.isSafeInteger(u.input_tokens) ||
          !Number.isSafeInteger(u.output_tokens) ||
          Number(u.input_tokens) < 0 ||
          Number(u.output_tokens) < 0
        )
          throw Error('Invalid usage');
        usage = {
          input_tokens: Number(u.input_tokens),
          output_tokens: Number(u.output_tokens),
        };
      }
      return await this.db.transaction(async (manager) => {
        const repo = manager.getRepository(InterviewSession);
        const live = await repo.findOne({
          where: { id, userId },
          lock: { mode: 'pessimistic_write' },
        });
        if (
          !live ||
          live.pendingToken !== claim.token ||
          live.status !== 'active' ||
          live.revision !== body.revision
        )
          throw new ConflictException(
            'This answer was superseded. Refresh the interview.',
          );
        const account = await manager.findOneBy(User, {
          id: userId,
          isActive: true,
        });
        if (!account)
          throw new ConflictException('This account is no longer active.');
        live.turns.push({
          question: live.currentQuestion!,
          answer,
          requestId: body.requestId,
          answeredAt: new Date().toISOString(),
          wordCount: answer.split(/\s+/).length,
          feedback,
          provider,
          model,
          promptVersion,
          usage,
        });
        live.currentQuestion = nextQuestion(live.country, live.turns);
        live.revision++;
        live.pendingToken = null;
        live.pendingAt = null;
        live.turnAttempts = 0;
        if (!live.currentQuestion) {
          live.status = 'completed';
          live.report = summary(live.turns);
          await emitNotification(
            manager,
            userId,
            `interview:${id}:ended`,
            'interview_completed',
            'Your mock interview report is ready',
            'Your practice session has ended. Sign in to review your private transcript and preparation feedback.',
            '/interviews',
          );
        }
        return this.view(await repo.save(live));
      });
    } catch (error) {
      await this.sessions
        .createQueryBuilder()
        .update()
        .set({ pendingToken: null, pendingAt: null })
        .where('id=:id AND "userId"=:userId AND "pendingToken"=:token', {
          id,
          userId,
          token: claim.token,
        })
        .execute();
      if (
        error instanceof ConflictException ||
        error instanceof ServiceUnavailableException
      )
        throw error;
      throw new ServiceUnavailableException(
        'AI feedback did not pass validation. Your question has not advanced; retry shortly.',
      );
    }
  }
  async end(userId: string, id: string) {
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(InterviewSession);
      const s = await repo.findOne({
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!s) throw new NotFoundException('Interview not found');
      if (s.status === 'active') {
        if (s.pendingAt && Date.now() - new Date(s.pendingAt).getTime() < 90000)
          throw new ConflictException(
            'Wait for the current answer to finish before ending.',
          );
        s.status = 'abandoned';
        s.report = summary(s.turns);
        s.currentQuestion = null;
        s.pendingAt = null;
        s.pendingToken = null;
        s.revision++;
        await emitNotification(
          manager,
          userId,
          `interview:${id}:ended`,
          'interview_completed',
          'Your mock interview session has ended',
          'Sign in to review your saved practice answers and any available preparation feedback.',
          '/interviews',
        );
        await repo.save(s);
      }
      return this.view(s);
    });
  }
  async remove(userId: string, id: string) {
    const s = await this.sessions.findOneBy({
      id,
      userId,
      status: Not('deleted'),
    });
    if (!s) throw new NotFoundException('Interview not found');
    if (s.status === 'active')
      throw new ConflictException(
        'End the active interview before deleting its history.',
      );
    await this.sessions.update(
      { id, userId },
      {
        status: 'deleted',
        turns: [],
        profileSnapshot: {},
        report: null,
        currentQuestion: null,
        consentedAt: null,
        pendingToken: null,
        pendingAt: null,
      },
    );
    return { deleted: true };
  }
}
