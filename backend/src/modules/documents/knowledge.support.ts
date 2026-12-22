// Deterministic support screening, separate from candidate ranking. Not factual
// verification, natural-language inference or an authority to generate content.
import type { Chunk } from "./knowledge.engine";
export type SupportOutcome =
  | "RELEVANT_SUPPORT"
  | "PARTIAL_SUPPORT"
  | "CONFLICTING_EVIDENCE"
  | "INSUFFICIENT_EVIDENCE"
  | "NO_RELEVANT_EVIDENCE";
const ignored = new Set(
  "what which where when who how why is are was were do does did a an the of to for and or in on at with about tell me my our their this that it please details information describe explain ka ki ke kya hai hain mein mujhe batao bata kis kahan kaise aur ne ko par se wala wali कौन क्या है हैं में का की के को पर और मुझे बताओ बारे किस कहाँ कैसे".split(
    " ",
  ),
);
const aliases: Record<string, string> = {
  projects: "project",
  परियोजना: "project",
  परियोजनाएं: "project",
  परियोजनाओं: "project",
  banaya: "project",
  बनाया: "project",
  education: "education",
  academic: "education",
  padhai: "education",
  पढ़ाई: "education",
  शिक्षा: "education",
  studies: "education",
  studied: "education",
  qualification: "education",
  qualifications: "education",
  अनुभव: "employment",
  experience: "employment",
  work: "employment",
  worked: "employment",
  job: "employment",
  naukri: "employment",
  kaam: "employment",
  रोजगार: "employment",
  काम: "employment",
  skills: "skill",
  कौशल: "skill",
  स्किल: "skill",
  technology: "skill",
  technologies: "skill",
  technical: "skill",
  awards: "award",
  achievements: "award",
  achievement: "award",
  पुरस्कार: "award",
  उपलब्धि: "award",
  research: "research",
  शोध: "research",
  database: "database",
  डेटाबेस: "database",
  पायथन: "python",
  software: "software",
  सॉफ्टवेयर: "software",
  developer: "developer",
  डेवलपर: "developer",
  robot: "robot",
  रोबोट: "robot",
  solar: "solar",
  सौर: "solar",
  mobile: "mobile",
  मोबाइल: "mobile",
  application: "app",
  applications: "app",
  ऐप: "app",
  cloud: "cloud",
  क्लाउड: "cloud",
  security: "security",
  सुरक्षा: "security",
  study: "education",
  career: "career",
  करियर: "career",
  motivation: "motivation",
  प्रेरणा: "motivation",
  aspiration: "motivation",
  इच्छा: "motivation",
};
function terms(text: string) {
  return [
    ...new Set(
      (
        text
          .normalize("NFKC")
          .toLocaleLowerCase()
          .match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}+#.-]*/gu) || []
      )
        .map((t) => t.replace(/[.-]+$/, ""))
        .filter((t) => !ignored.has(t))
        .map((t) => aliases[t] || t),
    ),
  ];
}
export function assessSupport<T extends Chunk>(
  query: string,
  candidates: T[],
  semantic?: { id: string; score: number; margin: number },
): {
  outcome: SupportOutcome;
  accepted: T[];
  candidateCount: number;
  reason: string;
  factualVerification: false;
} {
  const q = terms(query);
  const matches: T[] = [];
  let partial = false;
  const intent = q.includes("award")
    ? "award"
    : q.includes("education")
      ? "education"
      : q.includes("employment")
        ? "employment"
        : q.includes("skill")
          ? "skill"
          : q.includes("project")
            ? "project"
            : q.includes("motivation")
              ? "motivation"
              : null;
  for (const c of candidates) {
    const words = new Set(terms(c.text + " " + c.section));
    if (q.some((t) => /\d/.test(t) && !words.has(t))) continue;
    if (intent && !words.has(intent)) continue;
    const hits = q.filter((t) => words.has(t)).length;
    // A category word alone cannot substantiate a named achievement, degree or
    // project attribute. Unknown query terms stay unknown; do not invent synonyms.
    const coverage = hits / Math.max(q.length, 1);
    if (!q.length || !hits || coverage < 0.6) continue;
    matches.push(c);
    partial ||= coverage < 1;
  }
  // Pinned local E5 development calibration. Semantic paraphrases may have no
  // lexical translation overlap; return only the separated top candidate and
  // explicitly classify it as partial support, never an answer or verified fact.
  if (
    !matches.length &&
    q.length &&
    semantic &&
    Number.isFinite(semantic.score) &&
    Number.isFinite(semantic.margin) &&
    semantic.score >= 0.82 &&
    semantic.margin >= 0.02
  ) {
    const c = candidates.find((c) => c.id === semantic.id);
    if (c) {
      const words = new Set(terms(c.text + " " + c.section));
      const unsupportedNumber = q.some((t) => /\d/.test(t) && !words.has(t));
      const categoryMismatch =
        (intent === "award" || intent === "education") && !words.has(intent);
      if (!unsupportedNumber && !categoryMismatch) {
        matches.push(c);
        partial = true;
      }
    }
  }
  const conflict = matches.some((c) =>
    /\bconflict(?:s|ing)?\b|विरोधाभास/i.test(c.text),
  );
  return {
    outcome: conflict
      ? "CONFLICTING_EVIDENCE"
      : matches.length
        ? partial
          ? "PARTIAL_SUPPORT"
          : "RELEVANT_SUPPORT"
        : q.length
          ? "NO_RELEVANT_EVIDENCE"
          : "INSUFFICIENT_EVIDENCE",
    accepted: conflict ? [] : matches,
    candidateCount: candidates.length,
    reason: conflict
      ? "Resolve conflicting source records before use"
      : matches.length
        ? "Supported query terms and declared source intent; still requires human interpretation"
        : "Support not established; abstain",
    factualVerification: false,
  };
}
