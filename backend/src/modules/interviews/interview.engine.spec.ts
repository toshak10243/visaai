import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AnswerInterviewDto, StartInterviewDto } from './interview.dto';
import {
  assertFeedback,
  Feedback,
  InterviewCountry,
  nextQuestion,
  questionAt,
  summary,
  Turn,
} from './interview.engine';
const feedback = (): Feedback => ({
  relevance: { score: 3, quote: 'statistics', reason: 'Related subject.' },
  specificity: {
    score: 2,
    quote: 'statistics',
    reason: 'Could name a module.',
  },
  clarity: { score: 4, quote: 'statistics', reason: 'Clear wording.' },
  strengths: ['Relevant subject.'],
  improvements: ['Name a module.'],
  consistency_notes: [],
  answer_outline: '[Course module] and statistics.',
  follow_up: null,
});
const turn = (index = 0): Turn => ({
  question: questionAt('CA', index)!,
  answer: 'I studied statistics.',
  requestId: '1',
  answeredAt: '2026-12-11T00:00:00Z',
  wordCount: 3,
  feedback: feedback(),
  provider: 'anthropic',
  model: 'fake-model',
  promptVersion: 'v1',
  usage: { input_tokens: 10, output_tokens: 10 },
});
describe('interview practice progression and rubric', () => {
  it.each(['CA', 'AU', 'DE'] as InterviewCountry[])(
    'has six distinct country practice questions for %s',
    (country) => {
      const questions = Array.from(
        { length: 6 },
        (_, i) => questionAt(country, i)!.text,
      );
      expect(new Set(questions).size).toBe(6);
      expect(questionAt(country, 6)).toBeNull();
      expect(questions.join(' ')).not.toMatch(
        /20,635|guaranteed|return to India/,
      );
    },
  );
  it('advances a practice session without invented scores', () => {
    const turns: Turn[] = [];
    let q = nextQuestion('CA', turns);
    while (q) {
      turns.push({ ...turn(q.baseIndex), question: q, feedback: null });
      q = nextQuestion('CA', turns);
    }
    expect(turns.length).toBe(6);
    expect(summary(turns).answerQualityScore).toBeNull();
    expect(summary(turns).evaluatedAnswers).toBe(0);
  });
  it('asks at most two nonconsecutive follow-ups and completes', () => {
    const turns: Turn[] = [];
    let q = nextQuestion('AU', turns);
    while (q) {
      const t = { ...turn(q.baseIndex), question: q };
      t.feedback!.follow_up = `Could you explain detail ${turns.length}?`;
      turns.push(t);
      q = nextQuestion('AU', turns);
      if (turns.length > 8) throw Error('Unbounded session');
    }
    expect(turns).toHaveLength(8);
    expect(turns.filter((t) => t.question.followUp)).toHaveLength(2);
  });
  it('does not repeat an already asked follow-up', () => {
    const t = turn();
    t.feedback!.follow_up = t.question.text;
    expect(nextQuestion('CA', [t])!.baseIndex).toBe(1);
  });
  it('averages actual rubric values rather than returning a fixed visa score', () => {
    expect(summary([turn()]).answerQualityScore).toBe(75);
    const low = turn();
    low.feedback!.clarity.score = 0;
    expect(summary([low]).answerQualityScore).toBe(42);
    expect(summary([]).answerQualityScore).toBeNull();
  });
  it('excludes practice-only answers from evaluation denominator', () => {
    expect(
      summary([turn(), { ...turn(1), feedback: null }]).answerQualityScore,
    ).toBe(75);
    expect(summary([turn(), { ...turn(1), feedback: null }]).totalAnswers).toBe(
      2,
    );
  });
  it('rejects non-evidenced quotes and invalid dimensions', () => {
    const f = feedback();
    f.relevance.quote = 'fabricated';
    expect(() => assertFeedback(f, 'I studied statistics.')).toThrow();
    f.relevance.quote = 'statistics';
    f.relevance.score = 99;
    expect(() => assertFeedback(f, 'I studied statistics.')).toThrow();
  });
  it('validates and whitelists model output', () => {
    const f = { ...feedback(), secret: 'unexpected' };
    expect(assertFeedback(f, 'I studied statistics.')).not.toHaveProperty(
      'secret',
    );
    expect(() =>
      assertFeedback({ ...f, improvements: [] }, 'I studied statistics.'),
    ).toThrow();
  });
  it.each([
    { answer: '', revision: 0, requestId: 'invalid' },
    {
      answer: 'x',
      revision: -1,
      requestId: '17db740f-de22-497f-9a8d-23e623287d33',
    },
    {
      answer: 'x'.repeat(4001),
      revision: 0,
      requestId: '17db740f-de22-497f-9a8d-23e623287d33',
    },
  ])('rejects malformed answers', async (data) => {
    expect(
      (await validate(plainToInstance(AnswerInterviewDto, data))).length,
    ).toBeGreaterThan(0);
  });
  it('rejects unsupported countries and untyped consent', async () => {
    expect(
      (
        await validate(
          plainToInstance(StartInterviewDto, {
            country: 'UK',
            mode: 'ai',
            externalAiConsent: 'true',
          }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });
});
