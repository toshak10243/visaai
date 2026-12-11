export type InterviewCountry = 'CA' | 'AU' | 'DE';
export type Question = {
  text: string;
  category: string;
  baseIndex: number;
  followUp: boolean;
};
export type Dimension = { score: number; reason: string; quote: string };
export type Feedback = {
  relevance: Dimension;
  specificity: Dimension;
  clarity: Dimension;
  strengths: string[];
  improvements: string[];
  consistency_notes: string[];
  answer_outline: string;
  follow_up: string | null;
};
export type Turn = {
  question: Question;
  answer: string;
  requestId: string;
  answeredAt: string;
  wordCount: number;
  feedback: Feedback | null;
  provider: string | null;
  model: string | null;
  promptVersion: string;
  usage: { input_tokens: number; output_tokens: number } | null;
};
export const QUESTION_VERSION = 'study-practice-v1';
export const NOTICE =
  'Practice only. Feedback describes answer quality, not visa/admission chances, truthfulness, confidence or an official interview requirement. Answer honestly; do not invent facts or memorise a false script.';
const bank: Record<InterviewCountry, { text: string; category: string }[]> = {
  CA: [
    {
      text: 'Why have you chosen this programme in Canada, and how does it connect to your previous studies?',
      category: 'study_plan',
    },
    {
      text: 'What did you check about your intended institution and course before choosing them?',
      category: 'institution',
    },
    {
      text: 'How will you pay your tuition, living and travel costs, and what evidence supports those funds?',
      category: 'funding',
    },
    {
      text: 'What is your plan for accommodation and managing your study budget?',
      category: 'preparedness',
    },
    {
      text: 'What are your actual plans after graduation, and what will you do if those plans change?',
      category: 'career',
    },
    {
      text: 'Are there study gaps, changes of field or previous application issues you need to explain truthfully?',
      category: 'history',
    },
  ],
  AU: [
    {
      text: 'Why is this course relevant to your education and your reasons for studying in Australia?',
      category: 'study_plan',
    },
    {
      text: 'Why did you select this education provider, and what do you understand about the course?',
      category: 'institution',
    },
    {
      text: 'Explain your tuition, living and travel budget and how the available funds will be accessed.',
      category: 'funding',
    },
    {
      text: 'What do you understand about living arrangements, health cover and balancing study commitments?',
      category: 'preparedness',
    },
    {
      text: 'How could completing this course benefit your future career, based on your actual circumstances?',
      category: 'career',
    },
    {
      text: 'Explain any gaps or changes in your study history and any relevant previous visa decisions.',
      category: 'history',
    },
  ],
  DE: [
    {
      text: 'Why do you want to study this subject in Germany, and how does it build on your background?',
      category: 'study_plan',
    },
    {
      text: 'What have you learned about your chosen institution, programme and its language requirements?',
      category: 'institution',
    },
    {
      text: 'How will you finance your study and living costs, and which funding route are you preparing evidence for?',
      category: 'funding',
    },
    {
      text: 'What have you prepared for accommodation, insurance and the practical costs of your arrival?',
      category: 'preparedness',
    },
    {
      text: 'What skills do you hope to gain, and how do they relate to your actual career plans?',
      category: 'career',
    },
    {
      text: 'Which academic records, gaps or changes in your study plans would you need to explain?',
      category: 'history',
    },
  ],
};
export function questionAt(
  country: InterviewCountry,
  index: number,
): Question | null {
  const row = bank[country][index];
  return row ? { ...row, baseIndex: index, followUp: false } : null;
}
export function nextQuestion(
  country: InterviewCountry,
  turns: Turn[],
): Question | null {
  const last = turns.at(-1);
  if (!last) return questionAt(country, 0);
  const follow = last.feedback?.follow_up?.trim();
  if (
    follow &&
    !last.question.followUp &&
    turns.filter((t) => t.question.followUp).length < 2 &&
    !turns.some((t) => t.question.text.toLowerCase() === follow.toLowerCase())
  )
    return {
      text: follow,
      category: last.question.category,
      baseIndex: last.question.baseIndex,
      followUp: true,
    };
  return questionAt(country, last.question.baseIndex + 1);
}
export function summary(turns: Turn[]) {
  const graded = turns.filter((t) => t.feedback);
  const score = (t: Turn) =>
    t.feedback
      ? t.feedback.relevance.score +
        t.feedback.specificity.score +
        t.feedback.clarity.score
      : 0;
  const sorted = [...graded].sort((a, b) => score(b) - score(a));
  return {
    rubricVersion: 'answer-quality-v1',
    answerQualityScore: graded.length
      ? Math.round(
          (graded.reduce((s, t) => s + score(t), 0) / (graded.length * 12)) *
            100,
        )
      : null,
    evaluatedAnswers: graded.length,
    totalAnswers: turns.length,
    strongestQuestions: sorted.slice(0, 2).map((t) => t.question.text),
    practicePriorities: [
      ...new Set(
        [...sorted].reverse().flatMap((t) => t.feedback?.improvements ?? []),
      ),
    ].slice(0, 3),
    notice: NOTICE,
  };
}
export function assertFeedback(raw: unknown, answer: string): Feedback {
  if (!raw || typeof raw !== 'object') throw Error('Invalid feedback');
  const f = raw as Feedback;
  for (const key of ['relevance', 'specificity', 'clarity'] as const) {
    const d = f[key];
    if (
      !d ||
      !Number.isInteger(d.score) ||
      d.score < 0 ||
      d.score > 4 ||
      typeof d.reason !== 'string' ||
      !d.reason.trim() ||
      d.reason.length > 500 ||
      typeof d.quote !== 'string' ||
      !d.quote.trim() ||
      d.quote.length > 500 ||
      !answer.includes(d.quote)
    )
      throw Error('Invalid feedback evidence');
  }
  for (const key of [
    'strengths',
    'improvements',
    'consistency_notes',
  ] as const) {
    const arr = f[key];
    if (
      !Array.isArray(arr) ||
      arr.length > 3 ||
      (key === 'improvements' && !arr.length) ||
      arr.some((v) => typeof v !== 'string' || !v.trim() || v.length > 500)
    )
      throw Error('Invalid feedback items');
  }
  if (
    typeof f.answer_outline !== 'string' ||
    !f.answer_outline.trim() ||
    f.answer_outline.length > 1200 ||
    (f.follow_up !== null &&
      (typeof f.follow_up !== 'string' || f.follow_up.length > 350))
  )
    throw Error('Invalid feedback outline');
  // Copy only expected fields, never store extra provider-controlled properties.
  return {
    relevance: {
      score: f.relevance.score,
      quote: f.relevance.quote,
      reason: f.relevance.reason,
    },
    specificity: {
      score: f.specificity.score,
      quote: f.specificity.quote,
      reason: f.specificity.reason,
    },
    clarity: {
      score: f.clarity.score,
      quote: f.clarity.quote,
      reason: f.clarity.reason,
    },
    strengths: f.strengths,
    improvements: f.improvements,
    consistency_notes: f.consistency_notes,
    answer_outline: f.answer_outline,
    follow_up: f.follow_up,
  };
}
