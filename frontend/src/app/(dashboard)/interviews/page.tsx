'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/axios';
import { apiErrorMessage } from '@/lib/api-error';
import { ConfirmDialog } from '@/components/layout/ConfirmDialog';
type Dimension = { score: number; reason: string; quote: string };
type Feedback = {
  relevance: Dimension;
  specificity: Dimension;
  clarity: Dimension;
  strengths: string[];
  improvements: string[];
  consistency_notes: string[];
  answer_outline: string;
};
type Turn = {
  question: { text: string; category: string; followUp: boolean };
  answer: string;
  wordCount: number;
  feedback: Feedback | null;
  answeredAt: string;
};
type Report = {
  answerQualityScore: number | null;
  evaluatedAnswers: number;
  totalAnswers: number;
  strongestQuestions: string[];
  practicePriorities: string[];
  notice: string;
};
type Session = {
  id: string;
  country: string;
  mode: 'ai' | 'practice';
  status: string;
  revision: number;
  processing: boolean;
  createdAt: string;
  profileSnapshot: Record<string, string>;
  currentQuestion: { text: string; category: string; followUp: boolean } | null;
  turns: Turn[];
  report: Report | null;
};
type Listed = Pick<
  Session,
  'id' | 'country' | 'mode' | 'status' | 'createdAt' | 'revision' | 'report'
>;
type Capabilities = { aiAvailable: boolean; provider: string; notice: string };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
const names: Record<string, string> = {
  CA: 'Canada',
  AU: 'Australia',
  DE: 'Germany',
};
function FeedbackCard({ turn }: { turn: Turn }) {
  const f = turn.feedback;
  if (!f)
    return (
      <p>
        Question practice saved your answer ({turn.wordCount} words). No AI
        model was called; no evaluation or score is available.
      </p>
    );
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {(['relevance', 'specificity', 'clarity'] as const).map((k) => (
          <div key={k}>
            <h4 className="font-semibold capitalize">
              {k}: {f[k].score}/4
            </h4>
            <blockquote className="break-words">“{f[k].quote}”</blockquote>
            <p>{f[k].reason}</p>
          </div>
        ))}
      </div>
      <h4>What worked</h4>
      <ul className="list-disc pl-5">
        {f.strengths.map((v, i) => (
          <li key={i}>{v}</li>
        ))}
      </ul>
      <h4>Improve next time</h4>
      <ul className="list-disc pl-5">
        {f.improvements.map((v, i) => (
          <li key={i}>{v}</li>
        ))}
      </ul>
      {f.consistency_notes.length > 0 && (
        <>
          <h4>Check against your self-reported profile</h4>
          <ul>
            {f.consistency_notes.map((v, i) => (
              <li key={i}>{v}</li>
            ))}
          </ul>
        </>
      )}
      <h4>Answer outline — fill gaps truthfully</h4>
      <p className="whitespace-pre-wrap">{f.answer_outline}</p>
    </div>
  );
}
export default function InterviewPage() {
  const [cap, setCap] = useState<Capabilities | null>(null),
    [history, setHistory] = useState<Listed[]>([]),
    [session, setSession] = useState<Session | null>(null);
  const [country, setCountry] = useState('CA'),
    [mode, setMode] = useState('practice'),
    [consent, setConsent] = useState(false),
    [voiceConsent, setVoiceConsent] = useState(false);
  const [answer, setAnswer] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [recording, setRecording] = useState(false),
    [voiceSupported, setVoiceSupported] = useState(false);
  const recognition = useRef<Recognition | null>(null),
    request = useRef<{
      sessionId: string;
      revision: number;
      answer: string;
      id: string;
    } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    const [c, h] = await Promise.all([
      api.get<Capabilities>('/interviews/capabilities'),
      api.get<Listed[]>('/interviews'),
    ]);
    setCap(c.data);
    setHistory(h.data);
  }, []);
  useEffect(() => {
    let alive = true;
    Promise.all([
      api.get<Capabilities>('/interviews/capabilities'),
      api.get<Listed[]>('/interviews'),
    ])
      .then(([c, h]) => {
        if (alive) {
          setCap(c.data);
          setHistory(h.data);
          const w = window as SpeechWindow;
          setVoiceSupported(
            !!(w.SpeechRecognition || w.webkitSpeechRecognition),
          );
        }
      })
      .catch((e) => {
        if (alive) setError(apiErrorMessage(e, 'Could not load interviews.'));
      });
    return () => {
      alive = false;
      recognition.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);
  const stopVoice = () => {
    if (recognition.current) {
      recognition.current.onresult = null;
      recognition.current.onend = null;
      recognition.current.onerror = null;
    }
    recognition.current?.abort();
    recognition.current = null;
    setRecording(false);
    window.speechSynthesis?.cancel();
  };
  async function perform(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Could not complete this action. Your draft is preserved.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  async function load(id: string) {
    stopVoice();
    await perform(async () => {
      const { data } = await api.get<Session>(`/interviews/${id}`);
      setSession(data);
      setAnswer('');
      request.current = null;
    });
  }
  function dictate() {
    if (!voiceConsent || !voiceSupported || recording || busy) return;
    const Constructor =
      (window as SpeechWindow).SpeechRecognition ||
      (window as SpeechWindow).webkitSpeechRecognition;
    if (!Constructor) return;
    window.speechSynthesis?.cancel();
    const r = new Constructor();
    recognition.current = r;
    r.lang = 'en-IN';
    r.continuous = false;
    r.interimResults = false;
    const before = answer;
    r.onresult = (e) => {
      const text = Array.from(e.results)
        .map((row) => row[0].transcript)
        .join(' ');
      setAnswer((before + ' ' + text).trim().slice(0, 4000));
    };
    r.onerror = () => {
      setError(
        'Microphone dictation failed or permission was denied. You can type your answer.',
      );
      setRecording(false);
    };
    r.onend = () => setRecording(false);
    try {
      r.start();
      setRecording(true);
    } catch {
      setError('Microphone could not start. Please type your answer.');
    }
  }
  function speak(text: string) {
    if (!window.speechSynthesis) {
      setError('Read-aloud is not available in this browser.');
      return;
    }
    stopVoice();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  }
  const active = session?.status === 'active',
    last = session?.turns.at(-1),
    words = answer.trim() ? answer.trim().split(/\s+/).length : 0;
  return (
    <div className="workspace-page space-y-6">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">STUDY VISA PRACTICE</p>
          <h1>Mock interview studio</h1>
          <p>
            Practise explaining your real plans, receive answer-specific
            coaching and keep a private preparation history.
          </p>
        </div>
        <Link href="/dashboard">Back to dashboard</Link>
      </header>
      <section className="workspace-panel">
        <p>
          {cap?.notice ||
            'Practice only. This is not an official interview or a prediction of your visa outcome.'}
        </p>
        <p className="mt-2">
          AI feedback uses relevance, specificity and written clarity (0–4
          each). The summary scales their average to 100 for practice
          comparison. Confidence, accent, emotion and document authenticity are
          not assessed.
        </p>
      </section>
      {error && (
        <div role="alert" className="workspace-panel">
          <p>{error}</p>
          <button
            type="button"
            className="underline"
            disabled={busy}
            onClick={() => void perform(refresh)}
          >
            Reload status and history
          </button>
        </div>
      )}
      {!active && (
        <section className="workspace-panel">
          <h2>Start a session</h2>
          <p>
            Six topic questions, with up to two AI follow-ups. Only one active
            session is allowed; resume it from history.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              stopVoice();
              void perform(async () => {
                const { data } = await api.post<Session>('/interviews', {
                  country,
                  mode,
                  externalAiConsent: consent,
                });
                setSession(data);
                setAnswer('');
                request.current = null;
                await refresh();
              });
            }}
          >
            <fieldset disabled={busy || !cap} className="space-y-4 mt-4">
              <legend>Interview setup</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label>
                  Country
                  <select
                    className="block border rounded p-3 w-full"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  >
                    {Object.entries(names).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Session mode
                  <select
                    className="block border rounded p-3 w-full"
                    value={mode}
                    onChange={(e) => {
                      setMode(e.target.value);
                      setConsent(false);
                    }}
                  >
                    <option value="ai" disabled={!cap?.aiAvailable}>
                      AI interview and feedback
                      {!cap?.aiAvailable ? ' — not enabled' : ''}
                    </option>
                    <option value="practice">
                      Question practice — no AI evaluation
                    </option>
                  </select>
                </label>
              </div>
              {!cap?.aiAvailable && (
                <p>
                  AI coaching is not available yet. Question practice lets you
                  rehearse and save your answers without an AI score.
                </p>
              )}
              {mode === 'ai' && (
                <label className="block">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />{' '}
                  I agree to send my answers and limited profile context to{' '}
                  {cap?.provider}: qualification, major, intended
                  institution/programme, career goals, funding source and
                  reported study gap. Do not include identity numbers, bank
                  details or other private identifiers.
                </label>
              )}
              <button
                className="ws-button"
                type="submit"
                disabled={mode === 'ai' && (!cap?.aiAvailable || !consent)}
              >
                Start {mode === 'ai' ? 'AI interview' : 'question practice'}
              </button>
            </fieldset>
          </form>
        </section>
      )}
      {session && (
        <section className="workspace-panel space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="ws-eyebrow">
                {names[session.country]} ·{' '}
                {session.mode === 'ai'
                  ? 'AI COACHING'
                  : 'QUESTION PRACTICE — NO AI'}
              </p>
              <h2>{active ? 'Your interview' : 'Session report'}</h2>
              <p>
                {session.turns.length} answers saved · {session.status}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                disabled={busy || recording}
                className="ws-button secondary"
                onClick={() => void load(session.id)}
              >
                Refresh session
              </button>
              {!active && (
                <button
                  className="ws-button secondary"
                  onClick={() => window.print()}
                >
                  Print report
                </button>
              )}
            </div>
          </div>
          <details>
            <summary>Profile context captured for this session</summary>
            <p>
              Self-reported context; not verified. Later profile changes do not
              alter this snapshot.
            </p>
            <dl>
              {Object.entries(session.profileSnapshot).map(([k, v]) => (
                <div key={k}>
                  <dt className="font-semibold">{k}</dt>
                  <dd className="whitespace-pre-wrap break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </details>
          {last && (
            <article className="border rounded p-4 bg-slate-50">
              <h3 className="mb-3">Latest answer feedback</h3>
              <FeedbackCard turn={last} />
            </article>
          )}
          {active && session.currentQuestion && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                stopVoice();
                void perform(async () => {
                  const text = answer.trim();
                  let current = request.current;
                  if (
                    !current ||
                    current.sessionId !== session.id ||
                    current.revision !== session.revision ||
                    current.answer !== text
                  ) {
                    current = {
                      sessionId: session.id,
                      revision: session.revision,
                      answer: text,
                      id: crypto.randomUUID(),
                    };
                    request.current = current;
                  }
                  const { data } = await api.post<Session>(
                    `/interviews/${session.id}/answers`,
                    {
                      requestId: current.id,
                      revision: current.revision,
                      answer: current.answer,
                    },
                    { timeout: 60000 },
                  );
                  setSession(data);
                  setAnswer('');
                  request.current = null;
                  await refresh();
                });
              }}
            >
              <h3 className="text-xl font-semibold">
                {session.currentQuestion.followUp ? 'Follow-up: ' : ''}
                {session.currentQuestion.text}
              </h3>
              <div className="flex flex-wrap gap-3">
                <button
                  className="ws-button secondary"
                  type="button"
                  onClick={() => speak(session.currentQuestion!.text)}
                >
                  Read question aloud
                </button>
                <button
                  type="button"
                  onClick={() => window.speechSynthesis?.cancel()}
                >
                  Stop read-aloud
                </button>
              </div>
              <label className="block">
                Your answer
                <textarea
                  required
                  maxLength={4000}
                  value={answer}
                  disabled={busy || session.processing || recording}
                  onChange={(e) => setAnswer(e.target.value)}
                  className="block w-full min-h-40 border rounded p-3 mt-2"
                  placeholder="Explain your actual circumstances. If something is undecided, say so."
                />
              </label>
              <p>
                {words} words · {answer.length}/4000 characters
              </p>
              <details>
                <summary>Optional microphone dictation</summary>
                <p>
                  Browser support varies. Your browser may send audio to its
                  speech-recognition provider. AbroadOS does not record or store
                  audio here. Review the transcript before submitting.
                </p>
                <label className="block my-2">
                  <input
                    type="checkbox"
                    checked={voiceConsent}
                    onChange={(e) => {
                      setVoiceConsent(e.target.checked);
                      if (!e.target.checked) stopVoice();
                    }}
                  />{' '}
                  I agree to browser speech processing for dictation.
                </label>
                <button
                  type="button"
                  className="ws-button secondary"
                  disabled={
                    !voiceSupported ||
                    !voiceConsent ||
                    busy ||
                    recording ||
                    session.processing
                  }
                  onClick={dictate}
                >
                  Start microphone
                </button>
                {recording && (
                  <button
                    type="button"
                    onClick={() => recognition.current?.stop()}
                  >
                    Stop dictation
                  </button>
                )}
                {!voiceSupported && (
                  <p>
                    Dictation unavailable in this browser; type your answer
                    instead.
                  </p>
                )}
              </details>
              <p role="status" aria-live="polite">
                {recording
                  ? 'Listening… review the transcript when dictation stops.'
                  : busy
                    ? 'Processing answer…'
                    : session.processing
                      ? 'An answer is processing. Refresh shortly.'
                      : ''}
              </p>
              <button
                className="ws-button"
                disabled={
                  busy || recording || session.processing || !answer.trim()
                }
              >
                {session.mode === 'ai'
                  ? 'Submit for AI feedback'
                  : 'Save answer and continue'}
              </button>
              <button
                type="button"
                className="ws-button secondary ml-3"
                disabled={busy || recording || session.processing}
                onClick={() =>
                  void perform(async () => {
                    stopVoice();
                    const { data } = await api.post<Session>(
                      `/interviews/${session.id}/end`,
                    );
                    setSession(data);
                    setAnswer('');
                    await refresh();
                  })
                }
              >
                End session early
              </button>
            </form>
          )}
          {session.report && (
            <article className="border rounded p-4">
              <h3>Preparation summary</h3>
              <p>
                Answer-quality score:{' '}
                {session.report.answerQualityScore === null
                  ? 'Not evaluated'
                  : `${session.report.answerQualityScore}/100`}
              </p>
              <p>
                {session.report.evaluatedAnswers} evaluated /{' '}
                {session.report.totalAnswers} answered. This is not a
                visa-readiness percentage.
              </p>
              <h4 className="mt-3">Practice priorities</h4>
              <ul>
                {session.report.practicePriorities.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
              <h4 className="mt-3">Stronger responses within this session</h4>
              <ul>
                {session.report.strongestQuestions.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
              <p>{session.report.notice}</p>
            </article>
          )}
          <details>
            <summary>Full saved transcript and feedback</summary>
            {session.turns.map((t, i) => (
              <article key={i} className="border-b py-4 space-y-3">
                <h4>
                  {i + 1}. {t.question.text}
                </h4>
                <p className="whitespace-pre-wrap break-words">{t.answer}</p>
                <p>
                  {t.wordCount} words ·{' '}
                  {new Date(t.answeredAt).toLocaleString()}
                </p>
                <FeedbackCard turn={t} />
              </article>
            ))}
          </details>
        </section>
      )}
      <section className="workspace-panel">
        <h2>Private session history</h2>
        <p>
          Resume sessions, review transcripts or delete an ended session. Scores
          are model-dependent practice feedback, not calibrated visa
          predictions.
        </p>
        {history.length === 0 && <p>No sessions yet.</p>}
        <div className="space-y-3 mt-4">
          {history.map((s) => (
            <article
              key={s.id}
              className="border rounded p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <h3>
                  {names[s.country]} ·{' '}
                  {s.mode === 'ai' ? 'AI' : 'Question practice'} · {s.status}
                </h3>
                <p>
                  {new Date(s.createdAt).toLocaleString()} · {s.revision} saved
                  steps
                  {s.report?.answerQualityScore != null
                    ? ` · Answer quality ${s.report.answerQualityScore}/100`
                    : ''}
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  className="ws-button secondary"
                  disabled={busy || recording}
                  onClick={() => void load(s.id)}
                >
                  {s.status === 'active' ? 'Resume' : 'Review'}
                </button>
                {s.status !== 'active' && (
                  <button
                    disabled={busy || recording}
                    onClick={() => setDeleteId(s.id)}
                  >
                    Delete transcript
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
      <ConfirmDialog
        open={!!deleteId}
        title="Delete this transcript?"
        description="Your saved answers and feedback will be removed. This action cannot be undone."
        confirmLabel="Delete transcript"
        busy={busy}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (!deleteId) return;
          const id = deleteId;
          void perform(async () => {
            await api.delete(`/interviews/${id}`);
            if (session?.id === id) setSession(null);
            await refresh();
          }).finally(() => setDeleteId(null));
        }}
      />
    </div>
  );
}
