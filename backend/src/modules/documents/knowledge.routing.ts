// Deterministic routing contracts, not a conversational assistant or rule engine.
export type KnowledgeDomain = "student-private" | "university" | "immigration";
export function knowledgeRoute(domain: KnowledgeDomain, question: string) {
  if (
    domain === "student-private" &&
    /दस्तावेज.*(?:बाकी|लंबित|गायब)/i.test(question)
  )
    return { method: "structured", service: "checklist", generation: false };
  if (
    domain === "student-private" &&
    /प्रतिशत|अंक|शिक्षा.*तारीख|नौकरी.*तारीख|अनुभव.*महीने|सीजीपीए/i.test(
      question,
    )
  )
    return {
      method: "structured",
      service: "confirmed-extraction",
      generation: false,
    };
  if (domain === "university")
    return {
      method: "verified-catalogue",
      service: "discovery",
      requiresSources: true,
      requiresFreshness: true,
      generation: false,
    };
  if (domain === "immigration")
    return {
      method: "versioned-rules",
      service: "visa",
      requiresSources: true,
      requiresFreshness: true,
      generation: false,
    };
  if (
    /missing documents?|checklist|pending documents?|kaunse.*documents.*(?:baaki|pending)/i.test(
      question,
    )
  )
    return { method: "structured", service: "checklist", generation: false };
  if (
    /financial|funding gap|balance|loan|passport|date of birth|cgpa|percentage|marks|score|funding.*kami|kitne.*(?:marks|ank)|percentage.*kitna|employment dates?|education dates?|experience duration/i.test(
      question,
    )
  )
    return {
      method: "structured",
      service: /financial|funding gap|balance|loan|funding.*kami/i.test(
        question,
      )
        ? "visa"
        : "confirmed-extraction",
      generation: false,
    };
  return {
    method: "hybrid",
    service: "authorized-document-knowledge",
    generation: false,
  };
}
