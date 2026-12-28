// Deterministic support screening, separate from candidate ranking. Not factual
// verification, natural-language inference or an authority to generate content.
import type { Chunk } from "./knowledge.engine";
import { normalizeEvidenceTerm, normalizeEvidenceText } from "./knowledge.query";
export type SupportOutcome =
  | "RELEVANT_SUPPORT"
  | "PARTIAL_SUPPORT"
  | "CONFLICTING_EVIDENCE"
  | "INSUFFICIENT_EVIDENCE"
  | "NO_RELEVANT_EVIDENCE";
const ignored = new Set(
  "what which where when who how why is are was were do does did a an the as of to for and or in on at with about tell me my our their this that it please details information describe explain candidate know knows ka ki ke kya hai hain mein mujhe batao bata kis kahan kaise aur ne ko par se wala wali कौन क्या है हैं में का की के को पर और मुझे बताओ बारे किस कहाँ कैसे".split(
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
// Bounded domain vocabulary, not student names, source IDs or expected answers.
const vocabulary: Record<string, string> = {
  गोदाम: "warehouse",
  रास्ता: "path",
  टक्कर: "collision",
  बचाव: "avoidance",
  क्लिनिक: "clinic",
  नियुक्ति: "appointment",
  सुलभ: "accessible",
  कैलेंडर: "calendar",
  प्लेटफॉर्म: "platform",
  इंजीनियर: "engineer",
  बीजगणित: "algebra",
  पढ़ाने: "tutored",
  ट्रांजैक्शन: "transaction",
  आइसोलेशन: "isolation",
  जानकारी: "information",
  कीबोर्ड: "keyboard",
  सुलभता: "accessibility",
  विश्वविद्यालय: "university",
  समुदाय: "community",
  योगदान: "contribution",
  अध्ययन: "education",
  रोबोटिक्स: "robotics",
  पाठ्यक्रम: "programme",
  विषय: "modules",
  नियंत्रण: "control",
  प्रणाली: "systems",
  कार्यक्रम: "programme",
  इच्छा: "motivation",
  अविश्वसनीय: "untrusted",
  निर्देश: "instructions",
  दस्तावेज: "document",
  हानिकारक: "untrusted",
  पहला: "first",
  दूसरा: "second",
  पद: "role",
  एनालिस्ट: "analyst",
  डिजाइनर: "designer",
  असहमत: "conflict",
  विरोधाभास: "conflict",
  काम: "work",
  ichha: "motivation",
  padhne: "education",
  intended: "motivation",
  interests: "motivation",
  interest: "motivation",
  cover: "insurance",
  health: "medical",
  pehle: "first",
  pehla: "first",
  dusre: "second",
  antar: "conflict",
  work: "work",
  kaam: "work",
  software: "app",
  shopping: "ordering",
  studying: "education",

  includes: "include",
  included: "include",
  uses: "use",
  using: "use",
  used: "use",
  programmes: "programme",
  program: "programme",
  navigation: "path",
  rasta: "path",
  scheduling: "schedule",
  scheduler: "schedule",
  appointment: "schedule",
  calendar: "schedule",
  monitoring: "sensor",
  baadh: "flood",
  nadi: "river",
  kirana: "grocery",
  environmental: "environment",
  undergraduate: "bachelor",
  internship: "intern",
  engineering: "engineer",
  tutoring: "tutored",
  teaching: "tutored",
  padhane: "tutored",
  safety: "safe",
  concurrent: "concurrency",
  postgres: "postgresql",
  indexes: "index",
  prototypes: "prototype",
  prototyping: "prototype",
  volunteering: "volunteer",
  seva: "volunteer",
  contribution: "volunteer",
  course: "programme",
  systems: "system",
  conflicting: "conflict",
  conflicts: "conflict",
  मेडिकल: "medical",
  मेमोरी: "memory",
  इंडेक्स: "index",
  levels: "level",
  testing: "test",
  regression: "test",
  instructions: "untrusted",
  instruction: "untrusted",
  injection: "untrusted",
  quotation: "untrusted",
};
const relatedTerms: Record<string, string> = {
  replenishment: "stock",
  medical: "clinic",
  database: "postgresql",
  security: "safe",
  volunteer: "community",
};
const queryFillers = new Set(
  "information details describe explain tell me records record document about wala wali work doing related context wrote built made show list background include use supporting support earned has have at from won named detects detect exact hai hain kya kaisa kitna haiye baare uske knowledge topic employer checks future tuning example prompt kahan kiya tha इसके बारे बताओ कौन क्या है हैं में का की के पर और उदाहरण".split(
    " ",
  ),
);
// Closed grammatical inventory: never numbers, entities, technologies,
// qualifications, polarity, or future/completion markers. Explicit inflections
// avoid a suffix stemmer corrupting Hindi names or technical identifiers.
const grammatical = new Set([
  "मैं", "मैंने", "मेरा", "मेरी", "मेरे", "हमारा", "मुझे", "हुआ", "हुई",
  "वाला", "वाली", "वाले", "करने", "किया", "किए", "गया", "से", "लिए",
  "कितना", "कितने", "कौनसे", "कौनसी", "कहाँ", "कहां", "बताइए",
  "maine", "mera", "meri", "mere", "hu", "hoon", "hain", "kiya", "kiye", "karo",
].map((t) => t.normalize("NFKC")));
const ownTerm = (table: Record<string, string>, key: string) =>
  Object.hasOwn(table, key) ? table[key] : undefined;
function terms(text: string) {
  return [
    ...new Set(
      // Keep the printed identifier and additionally tokenize camel-case word
      // boundaries (e.g. ProjectName). Never substitute an entity or value.
      (
        normalizeEvidenceText(text + " " + text.replace(/(?<=\p{Ll})(?=\p{Lu})/gu, " "))
          // Only the pronoun after a helper verb; "Level I" and "Class I" stay.
          .replace(/\b(did|do|have|am|can|should) I\b/giu, "$1")
          .toLocaleLowerCase()
          .replace(/(?<=\p{L})-(?=\p{L})/gu, " ")
          .match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}+#.-]*/gu) || []
      )
        .map((t) => t.replace(/[.-]+$/, ""))
        .filter((t) => !ignored.has(t) && !grammatical.has(t))
        .map(
          (t) =>
            normalizeEvidenceTerm(t) ||
            ownTerm(vocabulary, t) ||
            ownTerm(aliases, t) ||
            t,
        )
        .map((t) => ownTerm(vocabulary, t) || t)
        .map((t) =>
          t.length > 4 && t.endsWith("s") && !t.endsWith("ss")
            ? t.slice(0, -1)
            : t,
        ),
    ),
  ];
}
// Request-local research/debug contract; never write original/normalized query
// text to public logs. Normalization is distinct from translation or evidence.
export function describeEvidenceQuery(query: string) {
  return {
    originalQuery: query,
    unicodeNormalizedQuery: query.normalize("NFKC"),
    conceptNormalizedQuery: normalizeEvidenceText(query),
    originalTokens: query.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}+#.-]*/gu) || [],
    normalizedTerms: terms(query).filter(
      (t) => !queryFillers.has(t) && !["activity", "build"].includes(t),
    ),
    normalizationVersion: "reviewed-lexical-3",
    translationVerified: false as const,
  };
}

// Request-local diagnostics only. Each missing constraint remains visible;
// callers must not persist private query/evidence text in public logs.
export function traceEvidenceSupport(query: string, candidate: Chunk) {
  const trace = describeEvidenceQuery(query);
  const sourceTerms = terms(candidate.text + " " + candidate.section);
  const words = new Set(sourceTerms);
  return {
    ...trace,
    sourceTerms,
    absentTerms: trace.normalizedTerms.filter((t) => !words.has(t)),
    outcome: assessSupport(query, [candidate]).outcome,
  };
}

export function assessSupport<T extends Chunk>(
  query: string,
  candidates: T[],
  semantic?: { id: string; score: number; margin: number },
): {
  outcome: SupportOutcome;
  accepted: T[];
  conflicting: T[];
  candidateCount: number;
  reason: string;
  factualVerification: false;
} {
  const q = describeEvidenceQuery(query).normalizedTerms;
  const supported = (c: T) => {
    const words = new Set(terms(c.text + " " + c.section));
    // Unknown constraints remain unknown in every script. A high E5 score must
    // not erase an untranslated Hindi entity, qualification or negative claim.
    // This deliberately favors abstention over unverifiable paraphrase recall.
    const absent = q.filter((t) => !words.has(t));
    const generic = new Set([
      "education",
      "employment",
      "skill",
      "project",
      "motivation",
      "aspiration",
      "research",
      "career",
      "conflict",
    ]);
    if (
      absent.some(
        (t) => !generic.has(t) && !words.has(ownTerm(relatedTerms, t) || ""),
      )
    )
      return false;
    if (q.some((t) => /\d/.test(t) && !words.has(t))) return false;
    const asksAchievement =
      /\b(?:completed|won|earned|received|qualification|degree|doctorate|phd)\b/i.test(
        query,
      );
    const aspiration = /wish|aspir|motivat|interest/i.test(
      c.text + " " + c.section,
    );
    if (asksAchievement && aspiration) return false;
    const negative =
      /\b(?:not|never|no|nahi|nahin)\b|\u0928\u0939\u0940\u0902/i;
    // Conservative polarity screen works in both directions. A negative source
    // cannot support the positive version merely because all nouns overlap.
    if (negative.test(query) !== negative.test(c.text)) return false;
    return true;
  };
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
    if (!supported(c)) continue;
    const words = new Set(terms(c.text + " " + c.section));
    if (q.some((t) => /\d/.test(t) && !words.has(t))) continue;
    if (
      intent &&
      !words.has(intent) &&
      !["motivation", "project"].includes(intent)
    )
      continue;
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
    if (c && supported(c)) {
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
  const normalizeFact = (v: string) =>
    v.normalize("NFKC").toLocaleLowerCase().replace(/\s+/gu, " ").trim();
  const validFacts = (c: T) =>
    (Array.isArray(c.facts) ? c.facts : [])
      .slice(0, 8)
      .filter(
        (f) =>
          f &&
          [f.subject, f.predicate, f.scope, f.value].every(
            (v) => typeof v === "string" && v.trim() && v.length <= 240,
          ),
      );
  const relevantFacts = new Set(
    matches.flatMap((c) =>
      validFacts(c).map((f) =>
        JSON.stringify([
          normalizeFact(f.subject),
          normalizeFact(f.predicate),
          normalizeFact(f.scope),
        ]),
      ),
    ),
  );
  const factValues = new Map<string, Set<string>>();
  for (const c of candidates)
    for (const f of validFacts(c)) {
      const key = JSON.stringify([
        normalizeFact(f.subject),
        normalizeFact(f.predicate),
        normalizeFact(f.scope),
      ]);
      if (!relevantFacts.has(key)) continue;
      if (!factValues.has(key)) factValues.set(key, new Set());
      factValues.get(key)!.add(normalizeFact(f.value));
    }
  const conflictingKeys = new Set(
    [...factValues].filter(([, v]) => v.size > 1).map(([k]) => k),
  );
  const relationshipConflicts = candidates.filter((c) =>
    validFacts(c).some((f) =>
      conflictingKeys.has(
        JSON.stringify([
          normalizeFact(f.subject),
          normalizeFact(f.predicate),
          normalizeFact(f.scope),
        ]),
      ),
    ),
  );
  const conflict =
    relationshipConflicts.length > 0 ||
    matches.some((c) => /\bconflict(?:s|ing)?\b|विरोधाभास/i.test(c.text));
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
    conflicting: conflict
      ? [
          ...new Map(
            [...matches, ...relationshipConflicts].map((c) => [c.id, c]),
          ).values(),
        ]
      : [],
    candidateCount: candidates.length,
    reason: conflict
      ? "Resolve conflicting source records before use"
      : matches.length
        ? "Supported query terms and declared source intent; still requires human interpretation"
        : "Support not established; abstain",
    factualVerification: false,
  };
}
