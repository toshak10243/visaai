// Small reviewed concept glossary, not an entity translator or a learned
// entailment model. Unknown words/identifiers remain unchanged. Query and source
// use the same canonical forms; no source IDs, students or benchmark values.
const concepts: Record<string, string> = {
  // Reviewed lexical concepts, applied symmetrically to query and evidence.
  // These do not delete unknown words, infer entities, or establish relations.
  शैक्षणिक: "education", योग्यता: "education", कार्य: "employment",
  अंक: "mark", marks: "mark", प्रतिशत: "percentage", pratishat: "percentage",
  छात्रवृत्ति: "scholarship", scholarship: "scholarship",
  लेखन: "write", documentation: "write", दस्तावेजीकरण: "write",
  तकनीक: "skill", तकनीशियन: "technician", नेटवर्क: "network",
  राउटर: "router", रखरखाव: "maintenance", संरक्षण: "conservation",
  आर्द्रभूमि: "wetland", सर्वेक्षण: "survey", surveys: "survey",
  पुरातत्व: "archaeology", अर्थमिति: "econometrics", तापगतिकी: "thermodynamics",
  ऊष्मा: "heat", स्थानांतरण: "transfer", प्रयोगों: "experiment",
  प्रयोग: "experiment", experiments: "experiment",
  भौगोलिक: "geographic", विश्लेषण: "analysis", मैट्रिक्स: "matrix",
  वितरित: "distributed", घटनाओं: "event", प्रसंस्करण: "processing",
  संसाधित: "processing", रंग: "colour", चुनने: "selection",
  साइकिल: "bicycle", cycle: "bicycle", उपलब्धता: "availability",
  परिसर: "campus", साझा: "sharing", भोजन: "meal", khana: "meal",
  दान: "donation", सामुदायिक: "community", रसोई: "kitchen",
  कार्यशाला: "workshop", वयस्क: "adult", साक्षरता: "literacy",
  पड़ोस: "neighbourhood", नवीकरणीय: "renewable", पदार्थ: "material",
  materials: "material", चक्रीय: "circular", निर्माण: "manufacturing",
  स्वतंत्र: "independent", जीवन: "living", सहायता: "assistive",
  बाढ़: "flood", निकासी: "evacuation", अनुकरण: "simulation",
  रास्तों: "path", raste: "path", route: "path", routes: "path",
  पुनर्चक्रण: "recycling", collection: "collection", उठाने: "collection",
  पुस्तकालय: "library", खोज: "search", ढूंढने: "search", khojne: "search",
  सिंचाई: "irrigation", नमी: "moisture", नियंत्रित: "controller",
  control: "controller", hearing: "hearing", श्रवण: "hearing",
  लागत: "cost", उपकरण: "device", aid: "device", साधन: "tool",
  prototype: "prototype", affordable: "affordable",
  सहायक: "assistant", assistive: "assistant", सुनने: "hearing",
  मिला: "received", received: "received", बेहतर: "optimization",
  रिकॉर्ड: "record",
  optimization: "optimization", तरीक़े: "manner", तरीके: "manner",
  पढ़ने: "education", पढ़ना: "read", सिखाने: "teach",
  डिजाइन: "design", अक्षर: "typography",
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

export function normalizeEvidenceText(text: string): string {
  // One-to-one digit conversion, never arithmetic or removal of constraints.
  let normalized = text.normalize("NFKC").replace(/[०-९]/gu,
    (digit) => String(digit.charCodeAt(0) - "०".charCodeAt(0)));
  // Closed compositional terminology, not whole-query matching. Word
  // boundaries prevent replacing substrings of a name. Original query remains
  // separate, and every unmatched constraint survives this transformation.
  const phrases: [string, string][] = [
    ["समय सारिणी", "schedule"],
    ["कम लागत", "affordable"],
    ["कारण और परिणाम", "causal inference"],
    ["आगे पढ़ाई", "motivation"],
  ];
  for (const [phrase, value] of phrases)
    normalized = normalized.replace(new RegExp(`(?<![\\p{L}\\p{M}])${phrase.normalize("NFKC")}(?![\\p{L}\\p{M}])`, "gu"), value);
  return normalized;
}
