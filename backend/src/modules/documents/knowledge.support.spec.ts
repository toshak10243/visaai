import { assessSupport } from "./knowledge.support";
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
    const r = assessSupport("warehouse replenishment", chunks, {id:"p",score:0.86,margin:0.04});
    expect(r.outcome).toBe("PARTIAL_SUPPORT");
    expect(r.accepted.map(c => c.id)).toEqual(["p"]);
    expect(r.factualVerification).toBe(false);
  });
  it("does not use weak or ambiguous semantic matches as support", () => {
    expect(assessSupport("warehouse replenishment", chunks,{id:"p",score:0.79,margin:0.04}).accepted).toEqual([]);
    expect(assessSupport("warehouse replenishment", chunks,{id:"p",score:0.9,margin:0.001}).accepted).toEqual([]);
  });
  it("semantic similarity cannot supply an absent number or award category", () => {
    for(const query of ["inventory 9999","inventory award"])
      expect(assessSupport(query,chunks,{id:"p",score:0.99,margin:0.1}).accepted).toEqual([]);
  });
});
