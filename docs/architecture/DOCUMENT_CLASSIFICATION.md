# Classification and template support

Classification uses actual extracted text/pattern evidence, not the upload selector as ground truth. It returns group-level passport, academic, IELTS, PTE, TOEFL, Duolingo, resume, employment, financial, funding, university, immigration or narrative classification. Conflicting selected/detected supported groups produce a review finding. UNKNOWN remains generic text with no fabricated mandatory fields or percentage confidence.

Label-based templates support printed passport identity/dates; academic/degree/transcript labels; English-test components; resume contact/section text; employment dates/organization; financial printed balances; loan/scholarship/sponsor labels; offer/course/fees; immigration decision/refusal wording and narrative author/date. Formats without supported labels fall back to source text and missing fields. This is not a trained universal document classifier.

Fine-grained Class 10/12/diploma/bachelor/master distinctions, arbitrary national-ID layouts, free-form multi-column resume education/employer relationships, uncommon international grading tables, merged cells, many locales and handwritten content remain partial/unsupported. Hindi model accuracy is not verified. The supported registry does not promise every registered type/template has a specialized parser. No protected personal attributes are inferred.
