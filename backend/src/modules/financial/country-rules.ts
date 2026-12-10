// Reviewed official-source bundles. Changes require a new version; saved assessments
// embed the entire bundle so later edits cannot rewrite earlier advice.
export const COUNTRY_RULES = {
  CA: {
    country: 'CA',
    currency: 'CAD',
    version: 'CA-2026-09-v1',
    checkedOn: '2026-12-10',
    reviewAfter: '2026-12-31',
    effectiveFrom: '2026-09-01',
    sources: [
      {
        title: 'IRCC financial support',
        url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/financial-support.html',
      },
      {
        title: 'IRCC PAL/TAL and CAQ exceptions',
        url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/provincial-attestation-letter.html',
      },
    ],
    amounts: {
      annualLiving: [23448, 29192, 35888, 43572, 49419, 55736, 62054],
      extraPerson: 6318,
    },
    guidance: [
      'Outside Quebec: first-year living funds depend on accompanying family size. Add tuition and return transportation; longer programmes also need a full-duration financing plan.',
      'GIC is one funding option, not a universal requirement. Bank statements used as evidence currently cover six months; source-of-funds and local visa-office instructions also matter.',
      'PAL/TAL is usually needed. Public-DLI degree-granting masters/doctoral programmes and other listed categories have exceptions. Quebec normally requires a CAQ; use the official questionnaire.',
    ],
  },
  AU: {
    country: 'AU',
    currency: 'AUD',
    version: 'AU-2026-10-v1',
    checkedOn: '2026-12-10',
    reviewAfter: '2026-12-31',
    effectiveFrom: '2026-10-02',
    sources: [
      {
        title: 'Home Affairs subclass 500',
        url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500',
      },
      {
        title:
          'Financial instrument LIN 19/198, latest compilation F2024C00445',
        url: 'https://www.legislation.gov.au/F2019L01366/latest/details',
      },
      {
        title: 'October 2026 application and family changes',
        url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/changes-to-student-visa-application-rules-500-590',
      },
      {
        title: 'Genuine Student requirement',
        url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500/genuine-student-requirement',
      },
    ],
    amounts: { annualLiving: 29710 },
    guidance: [
      'Available-funds route: add first 12 months of unpaid course fees, travel and living costs. Short stays use annual living costs / 365 × days. Actual living costs can exceed this minimum.',
      'Since 2 October 2026, family inclusion and onshore applications require applicable exceptions. These cases need consultant review before a financial result can be treated as applicable.',
      'Check valid CoE, OSHC or its exemption, Genuine Student evidence, English-test rules/exemptions, health and character. The official document-checklist tool determines evidence requirements.',
      'Annual-income and sponsored routes are alternatives requiring evidence review; this calculator does not assess those routes.',
    ],
  },
  DE: {
    country: 'DE',
    currency: 'EUR',
    version: 'DE-2026-v1',
    checkedOn: '2026-12-10',
    reviewAfter: '2026-12-31',
    effectiveFrom: '2026-01-01',
    sources: [
      {
        title: 'German government study and admission-seeking visas',
        url: 'https://www.make-it-in-germany.com/en/visa-recognition/visa-types/studying',
      },
      {
        title: 'German Missions in India: study documents and APS exceptions',
        url: 'https://india.diplo.de/in-en/service/2756350-2756350',
      },
    ],
    amounts: { admittedAnnualLiving: 11904, seekingMonthlyLiving: 1091 },
    guidance: [
      'Admitted study under section 16b: 2026 blocked-account benchmark EUR11,904 for a year. Scholarship or declaration of commitment can be alternatives requiring evidence review.',
      'Seeking a university place under section 17(2): EUR1,091 per month, up to nine months. Do not apply the admitted-study benchmark to this route.',
      'Admission, programme language evidence and insurance need review. Indian educational records generally require APS, with listed exceptions including PhD/PostDoc and certain qualifications or public scholarships.',
      'Tuition, semester fees, travel and insurance must be budgeted separately. Dependant costs and preparatory/other visa routes require individual review.',
    ],
  },
} as const;
export type SupportedCountry = keyof typeof COUNTRY_RULES;
export function countryRuleCatalogue(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return Object.values(COUNTRY_RULES).map((rule) => ({
    ...rule,
    freshness: today > rule.reviewAfter ? 'review_due' : 'source_checked',
  }));
}
