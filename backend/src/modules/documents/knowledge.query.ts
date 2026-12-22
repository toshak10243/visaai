// Small reviewed concept glossary, not an entity translator or a learned
// entailment model. Unknown words/identifiers remain unchanged. Query and source
// use the same canonical forms; no source IDs, students or benchmark values.
const concepts: Record<string, string> = {
  anubhav: "employment",
  अनुभव: "employment",
  नौकरी: "employment",
  kaushal: "skill",
  कौशल: "skill",
  yogdan: "activity",
  योगदान: "activity",
  technical: "technical",
  तकनीकी: "technical",
  writing: "write",
  writer: "write",
  writes: "write",
  लिखने: "write",
  लिखना: "write",
  computing: "compute",
  computation: "compute",
  गणना: "compute",
  numerical: "numeric",
  संख्यात्मक: "numeric",
  maps: "map",
  mapping: "map",
  cartography: "map",
  नक्शे: "map",
  नक्शा: "map",
  बनाना: "build",
  बनाने: "build",
  banane: "build",
};
const normalized = new Map(
  Object.entries(concepts).map(([key, value]) => [
    key.normalize("NFKC"),
    value,
  ]),
);
export function normalizeEvidenceTerm(term: string): string | undefined {
  return normalized.get(term.normalize("NFKC").toLocaleLowerCase());
}
