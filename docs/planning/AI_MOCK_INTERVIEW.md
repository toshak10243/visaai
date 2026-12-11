# AI mock interview: initial implementation, 11 December 2026

## Student flow

Open `/interviews` from the sidebar. Choose Canada, Australia or Germany. A session contains six curated practice questions about study plans, institution, funding, practical preparation, career and history. In AI mode the model can ask up to two additional follow-ups, one at a time. These are authored practice prompts, not a claim about actual officer questions or a requirement that every applicant undergoes an interview. The initial bank has **18 questions**, not the old document's 300-question launch target.

Two explicitly different modes are supported:

- **AI coaching:** requires configured provider, explicit external-processing consent and, in production, an active Pro/Premium plan. Answers plus a limited profile snapshot are sent for feedback. Relevance, specificity and written clarity are graded 0–4, with exact supporting answer excerpts. The report averages these actual rubric scores into an answer-quality score out of 100. It does not assess visa probability, authenticity, personality, accent, confidence or official readiness. Improvements, apparent self-reported-profile inconsistencies and a truthful answer outline are returned; missing facts remain prompts rather than invented examples.
- **Question practice:** works without a provider. It saves answers and progresses through the curated bank, with word counts, history and a report containing **no AI score**. Provider failure never silently substitutes practice output for AI feedback.

Students can resume an active session, end early, inspect every saved answer/feedback and print the page/report. The interface has optional browser read-aloud and microphone dictation. Dictation requires separate consent and browser permission; it can use the browser vendor's remote speech service and has limited browser support. The transcript remains editable before submission. The application stores text, **not audio/video**. Camera, anti-cheat/proctoring, server STT, realtime voice conversation, avatar and voice recording replay are not implemented in this release.

## AI integration and privacy

The existing constant-score Python endpoints were retired with HTTP 410. Authenticated backend sessions call internal `/api/v1/interview/status` and `/turn` using the existing service key. The provider adapter uses the [Anthropic Messages API](https://platform.claude.com/docs/en/api/messages/create) and a schema-constrained tool response; Pydantic and backend validation reject incomplete, malformed or non-evidenced feedback. Prompts treat answers/profile values as untrusted data and instruct truthful coaching without invented financial/legal claims. This is an instruction and validation layer, not proof that every model response will be unbiased or safe.

Only qualification, major, intended institution/programme, career goals, funding source and reported study gap are snapshotted. No passport files, bank documents, account IDs, contact profile or refusal narrative is fetched. Basic email/long-number redaction runs before persistence/provider submission; it is **not comprehensive PII detection**. UI asks students not to include sensitive identifiers. No answer/prompt/provider body is logged intentionally; TypeORM query logging is now disabled because SQL parameter logs can expose private data. Production database encryption/backup/retention remains an operator responsibility.

AI answers retain model, prompt version, question version, processing usage and timestamp. Saved transcripts are owner-scoped; list responses omit full answers/profile. Deletion clears transcript, profile snapshot, feedback/report and consent timestamp, hiding the session. Minimal ID/owner/time/status metadata remains for operational rate limits; account deletion cascades it. Completion/early-end emits a generic, deduplicated in-app notification and email-outbox item according to preferences. Notifications contain no transcript or scores. Actual inbox delivery acceptance remains a separate pending integration check.

## Concurrency and cost controls

- User-row locking serializes starts: one active session and five new sessions per rolling 24 hours. The five-session cap is an abuse/engineering safety limit, **not finalized commercial plan allowances**. Deleted transcript metadata still counts.
- Turn processing uses a short transaction to claim a 90-second lease, then calls the provider outside the transaction. Commit requires matching lease token, session revision and active status; inactive accounts cannot receive new committed feedback. Expired plan/consent are checked before new paid calls.
- Client request IDs make accepted-answer retries idempotent; changed answer/revision conflicts are rejected. Three failed attempts per question are allowed; failures do not advance the question or invent feedback. Stale leases can be reclaimed. A question-bank version change requires a new session.
- Backend request timeout is 50 seconds; provider request timeout 40 seconds; output budget 1,800 tokens; two concurrent calls per AI-service process, without automatic provider retries. Horizontal deployments multiply this per-process cap; global commercial quotas/budgets still need final policy and monitoring.

## Configuration / operation

No new model training or fine-tuning is used. This version integrates a configurable Claude model and versioned coaching rubric. **Current local provider credentials/model are missing; live AI quality and cost are not validated.**

1. In ignored `ai-service/.env`, set `ANTHROPIC_API_KEY`, a currently available/evaluated `INTERVIEW_MODEL`, and `INTERVIEW_AI_ENABLED=true` after provider/privacy review.
2. Keep matching `OCR_SERVICE_KEY` in backend and AI service. Set backend `INTERVIEW_AI_ENABLED=true`; `OCR_SERVICE_URL` must point to the trusted internal service. Never expose the service key to the frontend or commit real credentials.
3. Restart both services. Status only checks configuration reachability; it does not prove credentials/model access. Validate using an authorized synthetic AI session before enabling student use.
4. Apply `backend/scripts/migrations/20261211-interview-sessions.sql` in production before starting with TypeORM synchronization disabled. Local development synchronization creates the table.

## Validation and remaining acceptance gates

- 155 backend unit tests across 17 suites pass, including interview progression, score arithmetic, follow-up bounds and DTO/evidence validation.
- 23 Python tests pass, including ten interview adapter tests using synthetic provider responses. No paid AI calls were made.
- 44 isolated PostgreSQL/service checks pass for idempotency, owner isolation, concurrency, failure/retry, stale and superseded leases, notifications, deletion and daily-cap bypass prevention.
- 47 local HTTP checks pass for authentication, strict payload validation, private/no-store responses, practice progression, generic notifications and transcript deletion. Test users opted out of email and were removed.
- Backend/frontend production builds, backend lint and targeted frontend lint pass. Complete visual, microphone/read-aloud and live-device checks remain deferred/unverified.

Before commercial release: configure a real provider and evaluate answer relevance, hallucinations, prompt injection, consistency feedback, latency and actual cost against a consultant-reviewed holdout set across CA/AU/DE. Review/expand the question bank and country guidance, finalize session/retention/plan policies, and verify email inbox delivery and mobile accessibility. Do not represent mock-response tests as an AI quality benchmark. SOP/LOR and post-arrival partner/academic-support workflows remain subsequent modules.

Browser behavior references: [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition), [SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis).
