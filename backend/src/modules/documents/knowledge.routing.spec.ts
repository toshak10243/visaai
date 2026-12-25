import { knowledgeRoute } from "./knowledge.routing";

describe("multilingual exact-data routing stays deterministic", () => {
  it.each([
    ["कौन से दस्तावेज बाकी हैं", "checklist"],
    ["मेरे प्रतिशत कितने हैं", "confirmed-extraction"],
    ["मेरी नौकरी की तारीख क्या है", "confirmed-extraction"],
    ["अनुभव कितने महीने है", "confirmed-extraction"],
    ["funding mein kami kitni hai", "visa"],
    ["employment dates", "confirmed-extraction"],
    ["Maine MCA kahan se kiya hai?", "confirmed-extraction"],
    ["Mere paas kitne saal ka confirmed experience hai?", "confirmed-extraction"],
    ["मैंने किस कंपनी में काम किया है?", "confirmed-extraction"],
    ["मेरे पास कितने वर्ष का अनुभव है?", "confirmed-extraction"],
    ["शैक्षणिक इतिहास", "confirmed-extraction"],
    ["ऋण की राशि", "visa"],
  ])("routes %s without generation", (query, service) => {
    expect(knowledgeRoute("student-private", query)).toEqual({
      method: "structured",
      service,
      generation: false,
    });
  });
  it("keeps catalogue and immigration sources authoritative for their domains", () => {
    expect(knowledgeRoute("university", "marks")).toMatchObject({
      method: "verified-catalogue",
      requiresSources: true,
      generation: false,
    });
    expect(knowledgeRoute("immigration", "balance")).toMatchObject({
      method: "versioned-rules",
      requiresSources: true,
      generation: false,
    });
  });
});
