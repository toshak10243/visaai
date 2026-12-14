# Dashboard redesign — 14 December 2026

Dashboard-first visual reset requested by the user. The student overview now has four linked summary cards, an SVG profile-completion ring, explicit complete/missing profile sections, checklist progress, a document-review horizontal bar chart, priority actions, preparation tools, study plans, saved deadlines, consultant details, membership, recent documents and visa preparation records. Desktop navigation/header spacing and active states are refreshed across the workspace; mobile menu and shortcuts remain available.

All displayed metrics use the existing permission-scoped `/profiles/dashboard` response. No historical growth, visa probability, sample applications or synthetic activity is introduced. Review bars include other uploaded documents so uploads not submitted to review remain accounted for. Empty data stays zero/empty with an actionable next step. Section bars mean complete versus missing, not invented partial scores. Existing staff overview remains role-specific. Ireland is added to the display-name mapping only; this does not enable its eligibility rules.

Implementation is split into a dashboard view, scoped stylesheet and shared API response type. Existing API error/retry, retained-data refresh failure, loading and consultant-assignment behaviour remain available. No backend schema/API changes or added dependencies.

Validation: frontend production build, ESLint and existing workspace checks are run for this batch; see the accompanying completion report for actual outcomes. Browser preview could not start because the browser tool returned `failed to write kernel assets: The system cannot find the path specified (os error 3)`. Authenticated desktop/mobile visual verification therefore remains pending; compilation and HTTP responses do not replace it.

Completed checks: frontend production build and TypeScript passed; full frontend ESLint passed; 47 existing form/navigation checks passed; local `/dashboard` returned HTTP 200. Authenticated visual verification is still pending as described above. This is a dashboard-first redesign and shared frame refresh, not a claim that every module's UI has been redesigned.
