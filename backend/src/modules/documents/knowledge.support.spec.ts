import { assessSupport, describeEvidenceQuery, traceEvidenceSupport } from "./knowledge.support";
const source = { page: 1, method: "synthetic" };
const chunks = [
  {
    id: "p",
    section: "projects",
    text: "Built a Python inventory project for warehouse stock tracking.",
    source,
  },
  { id: "s", section: "skills", text: "Python PostgreSQL skills", source },
];
describe("evidence support separate from candidate ranking", () => {
  it("retains native digit constraints and does not use an orientation guess", () => {
    const c={id:"number",section:"projects",text:"Library project supporting 90 accounts",source};
    expect(assessSupport("Library project ९०",[c]).accepted).toEqual([c]);
    expect(assessSupport("Library project ०६",[c]).accepted).toEqual([]);
    expect(describeEvidenceQuery("Library ०६").originalQuery).toBe("Library ०६");
  });
  it.each(["grade", "qualification", "role", "dates", "project", "amount"])(
    "preserves explicit scoped %s conflicts as conflicts, not facts", (predicate)=>{
      const facts=[{subject:"same-confirmed-record",scope:"same-reviewed-scope",predicate,value:"first value"}];
      const a={id:"one",section:"projects",text:"Confirmed project evidence",source,facts};
      const b={...a,id:"two",facts:[{...facts[0],value:"different value"}]};
      expect(assessSupport("project evidence",[a,b]).outcome).toBe("CONFLICTING_EVIDENCE");
      expect(assessSupport("project evidence",[a,b]).accepted).toEqual([]);
    });
  it.each([
    ["नेटवर्क तकनीशियन का अनुभव", "Employment as a network technician included router maintenance."],
    ["राउटर रखरखाव की नौकरी", "Employment as a network technician included router maintenance."],
    ["साइकिल की उपलब्धता वाला काम", "Built a bicycle sharing availability dashboard."],
    ["मेरे अंक कितने हैं", "Academic marks 81"],
    ["khana donation schedule wala tool", "Developed a meal donation scheduling tool."],
  ])("aligns reviewed concepts while preserving factual constraints: %s", (query, text) => {
    const c = {id:"native", section:"employment projects education", text, source};
    expect(assessSupport(query,[c]).accepted).toEqual([c]);
    for (const suffix of [" UnknownCompany", " 999999", " नहीं", " quantum", " अज्ञातप्रतिबंध"])
      expect(assessSupport(query+suffix,[c],{id:c.id,score:.999,margin:.5}).accepted).toEqual([]);
    expect(traceEvidenceSupport(query+" UnknownCompany",c).absentTerms).toContain("unknowncompany");
  });
  it("keeps relevant technical evidence without asserting factual verification", () => {
    const r = assessSupport("Python inventory project", chunks);
    expect(r.outcome).toBe("RELEVANT_SUPPORT");
    expect(r.accepted.map((c) => c.id)).toEqual(["p"]);
    expect(r.factualVerification).toBe(false);
  });
  it.each([
    "weather tomorrow",
    "Which Nobel award did the Python project win?",
    "Was a PhD qualification completed?",
    "inventory project supporting 9000 accounts",
    "Explain quantum chemistry",
  ])("abstains for unsupported query %s", (q) =>
    expect(assessSupport(q, chunks).accepted).toEqual([]),
  );
  it("does not treat every difficult query as unsupported", () =>
    expect(assessSupport("पायथन परियोजना", chunks).accepted).toHaveLength(1));
  it("preserves conflict as a separate abstention outcome", () => {
    const r = assessSupport("employment role", [
      {
        id: "c",
        section: "employment",
        text: "Conflicting employment role records: Analyst and Designer.",
        source,
      },
    ]);
    expect(r.outcome).toBe("CONFLICTING_EVIDENCE");
    expect(r.accepted).toEqual([]);
  });
  it("abstains from ambiguous empty intent", () =>
    expect(assessSupport("Tell me about it", chunks).outcome).toBe(
      "INSUFFICIENT_EVIDENCE",
    ));
  it("keeps separated semantic paraphrases partial and never verified", () => {
    const r = assessSupport("warehouse replenishment", chunks, {
      id: "p",
      score: 0.86,
      margin: 0.04,
    });
    expect(r.outcome).toBe("PARTIAL_SUPPORT");
    expect(r.accepted.map((c) => c.id)).toEqual(["p"]);
    expect(r.factualVerification).toBe(false);
  });
  it("does not use weak or ambiguous semantic matches as support", () => {
    expect(
      assessSupport("warehouse replenishment", chunks, {
        id: "p",
        score: 0.79,
        margin: 0.04,
      }).accepted,
    ).toEqual([]);
    expect(
      assessSupport("warehouse replenishment", chunks, {
        id: "p",
        score: 0.9,
        margin: 0.001,
      }).accepted,
    ).toEqual([]);
  });
  it("semantic similarity cannot supply an absent number or award category", () => {
    for (const query of ["inventory 9999", "inventory award"])
      expect(
        assessSupport(query, chunks, { id: "p", score: 0.99, margin: 0.1 })
          .accepted,
      ).toEqual([]);
  });
  it.each([
    "inventory project uses COBOL",
    "Python skills include ballet choreography",
    "warehouse employment at NASA mission control",
    "inventory exact bank balance",
    "inventory project detects all diseases",
    "Python education from Harvard doctorate",
    "inventory project guarantees permanent residency",
    "inventory project does not use Python",
  ])(
    "does not turn topical similarity into an unsupported relationship: %s",
    (query) => {
      expect(
        assessSupport(query, chunks, { id: "p", score: 0.99, margin: 0.2 })
          .accepted,
      ).toEqual([]);
    },
  );
  it("keeps aspirations separate from completed credentials", () => {
    const c = {
      id: "a",
      section: "aspirations",
      text: "Student wishes to study ocean engineering; motivation only.",
      source,
    };
    expect(
      assessSupport("ocean engineering completed doctorate", [c], {
        id: "a",
        score: 0.99,
        margin: 0.2,
      }).accepted,
    ).toEqual([]);
  });
  it("keeps source-bound conflict candidates visible without usable evidence", () => {
    const c = {
      id: "c",
      section: "employment",
      text: "Conflicting employment role records: Analyst and Designer.",
      source,
    };
    const r = assessSupport("analyst role conflict", [c]);
    expect(r.accepted).toEqual([]);
    expect(r.conflicting).toEqual([c]);
    expect(r.factualVerification).toBe(false);
  });
  it("normalizes morphology without confusing skill evidence and employment", () => {
    const c = {
      id: "c",
      section: "skills",
      text: "Technical skills include PostgreSQL query planning and indexes.",
      source,
    };
    expect(
      assessSupport("postgres query planning skill", [c]).accepted,
    ).toEqual([c]);
    expect(
      assessSupport("PostgreSQL employment at NASA", [c], {
        id: "c",
        score: 0.99,
        margin: 0.2,
      }).accepted,
    ).toEqual([]);
  });
  it.each(["never", "not", "nahi"])(
    "rejects positive use of a negative source: %s",
    (negation) => {
      const c = {
        id: "negative",
        section: "projects",
        text: `Python project ${negation} uses Java.`,
        source,
      };
      expect(
        assessSupport("Python project uses Java", [c], {
          id: "negative",
          score: 0.99,
          margin: 0.3,
        }).accepted,
      ).toEqual([]);
    },
  );
  it("keeps a printed camel-case project name usable without inventing attributes", () => {
    const c = {
      id: "c",
      section: "projects",
      text: "SolarFlow: Built a Python customer management backend.",
      source,
    };
    expect(assessSupport("Python solar backend project", [c]).accepted).toEqual(
      [c],
    );
    expect(
      assessSupport("Python solar backend project uses COBOL", [c]).accepted,
    ).toEqual([]);
  });
  it("normalizes common linguistic concepts without translating unknown entities", () => {
    const query = "SQL anubhav at UnknownCompany 2024";
    const trace = describeEvidenceQuery(query);
    expect(trace.originalQuery).toBe(query);
    expect(trace.normalizedTerms).toEqual(
      expect.arrayContaining(["sql", "employment", "unknowncompany", "2024"]),
    );
    expect(trace.translationVerified).toBe(false);
    expect(
      describeEvidenceQuery(
        "constructor prototype toString",
      ).normalizedTerms.every((t) => typeof t === "string"),
    ).toBe(true);
    const c = {
      id: "generic",
      section: "employment",
      text: "Employment as a technical writer included SQL documentation.",
      source,
    };
    expect(assessSupport("technical writing ka kaam", [c]).accepted).toEqual([
      c,
    ]);
    expect(assessSupport("SQL anubhav", [c]).accepted).toEqual([c]);
    expect(
      assessSupport("SQL anubhav at FictionalOtherCompany", [c]).accepted,
    ).toEqual([]);
    expect(assessSupport("तकनीकी लिखने की नौकरी", [c]).accepted).toEqual([c]);
    expect(
      assessSupport("तकनीकी लिखने की नौकरी परमाणु", [c], {
        id: "generic",
        score: 0.999,
        margin: 0.5,
      }).accepted,
    ).toEqual([]);
  });
  it("surfaces scoped structured conflicts without requiring the word conflict", () => {
    const facts = [
      {
        subject: "employment:Fictional Studio",
        predicate: "role",
        scope: "2023-01/2024-01",
        value: "Analyst",
      },
    ];
    const a = {
      id: "a",
      section: "employment",
      text: "Analyst at Fictional Studio",
      source,
      facts,
    };
    const b = {
      id: "b",
      section: "employment",
      text: "Designer at Fictional Studio",
      source,
      facts: [{ ...facts[0], value: "Designer" }],
    };
    const result = assessSupport("Analyst employment", [a, b]);
    expect(result.accepted).toEqual([]);
    expect(result.conflicting.map((c) => c.id)).toEqual(["a", "b"]);
    expect(result.outcome).toBe("CONFLICTING_EVIDENCE");
    expect(
      assessSupport("Analyst employment", [
        a,
        { ...b, facts: [{ ...b.facts[0], scope: "2024-01/2025-01" }] },
      ]).accepted,
    ).toEqual([a]);
    expect(
      assessSupport("Analyst employment", [
        a,
        {
          ...b,
          facts: [{ ...b.facts[0], subject: "employment:Different Studio" }],
        },
      ]).accepted,
    ).toEqual([a]);
  });
  it.each([
    "Python project परमाणु अनुसंधान",
    "Python project नोबेल पुरस्कार",
    "Python project गारंटी",
  ])(
    "does not discard an unsupported native-script constraint: %s",
    (query) => {
      const c = {
        id: "c",
        section: "projects",
        text: "Built a Python project.",
        source,
      };
      expect(
        assessSupport(query, [c], { id: "c", score: 0.999, margin: 0.5 })
          .accepted,
      ).toEqual([]);
    },
  );
});

describe('plain "where did you work" questions', () => {
  const source = [
    {
      id: 'x',
      section: 'Experience',
      text: 'Software Developer at Northwind Labs, Pune. Built internal tools.',
    },
  ] as any
  const outcome = (q: string) => assessSupport(q, source).outcome
  it('finds the printed role despite helper words', () => {
    expect(outcome('Where did the candidate work as a software developer?')).toBe('RELEVANT_SUPPORT')
    expect(outcome('Where did I work as a developer?')).toBe('RELEVANT_SUPPORT')
  })
  it('still abstains on an employer or role that is not printed', () => {
    expect(outcome('Did the candidate work at Google as a software developer?')).toBe('NO_RELEVANT_EVIDENCE')
    expect(outcome('Did the candidate work as a doctor?')).toBe('NO_RELEVANT_EVIDENCE')
  })
})
