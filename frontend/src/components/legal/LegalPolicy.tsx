import { Logo } from '@/components/logo'
import Link from 'next/link'
export const DRAFT_POLICY_VERSION = '2026-12-14-draft1'
const terms = [
  [
    'About this draft and the operator',
    'These draft Terms describe the intended DigiAbroad study-abroad platform. They are for development and review, and are not approved for public production registration. The legal operating entity, service address, authorized contact, applicable jurisdiction and dispute process have not yet been supplied. They must be approved and published before launch. Nothing here invents those details or limits mandatory consumer rights.',
  ],
  [
    'Account registration and eligibility',
    'Provide accurate account and contact information and keep login credentials private. Email ownership must be verified. Accounts are personal; consultant and administrator access is provisioned through authorized processes. Age eligibility, guardian consent where required and supported contracting regions need client/legal confirmation before production. Do not upload another person’s records without authority or use the service to impersonate someone.',
  ],
  [
    'Preparation services and destinations',
    'DigiAbroad is intended to assist with profile preparation, documents, sourced programme comparison, applications and interview practice. Planned destinations are Canada, Ireland, UAE (including Dubai), Australia and the United Kingdom. A named destination does not mean every rule or programme is available. Official university, immigration and banking decisions remain with their respective authorities. Obtain current official requirements and qualified advice for your particular case.',
  ],
  [
    'Documents and truthful submissions',
    'You are responsible for the accuracy and lawful use of passports, academic records, financial evidence, resumes, references and application statements you supply. Do not fabricate, alter or conceal material facts. Review OCR-extracted fields and corrections carefully. A consultant’s preparation review does not certify issuer authenticity. Final submission requires your review and authorization; no automatic submission to a university is promised.',
  ],
  [
    'AI OCR, recommendations and readiness',
    'AI extraction, semantic checks, university suggestions and preliminary visa-readiness feedback can be incomplete or wrong. Outputs depend on document quality, supplied facts and current verified rules. Where data is missing, results should say so. Preparation scores are not visa approval probabilities or university admission predictions. Recommendations should be based on student fit and disclose any commercial relationships that could affect a suggestion. No undisclosed paid placement is authorized by these Terms.',
  ],
  [
    'AI interviews, camera and microphone',
    'Mock interviews are practice with an AI system, not an official interview or a human representative. Camera and microphone permissions must be explained before use. Recording, transcription, retention and provider processing must be separately disclosed and consented to where appropriate. Device or face-presence warnings may be inaccurate and must not be treated as proof of dishonesty, personality or cheating. Availability of a voice, recording or camera feature depends on the implemented configuration.',
  ],
  [
    'Consultants, SOP/LOR and academic support',
    'Human consultants and separate SOP/LOR specialists may review preparation and provide guidance within their assigned access. Their qualifications, availability and service commitments require verification. Academic support is intended as mentoring and learning guidance, not impersonation or submission of work as the student. Job, internship, scholarship and partner referrals are assistance only and carry no guaranteed outcome.',
  ],
  [
    'Plans, payments and service limits',
    'The intended document plan is ₹999 with six-month validity from purchase; the intended complete plan is ₹1,999 with 30-month validity from purchase. These prices are proposed service prices, not university, immigration, bank, accommodation or other third-party fees. Included pages, retries, review rounds, support sessions, taxes and service availability must be published before sales activation. Limited academic sessions are intended to be included and additional sessions may be paid. The first six months emphasize admission/visa preparation and the following 24 months settlement/academic/career assistance. Arrival does not automatically restart validity.',
  ],
  [
    'Refunds, cancellations and payment disputes',
    'The final refund/cancellation schedule, service commencement rules, failed-payment handling and complaint contact are pending client/legal approval. Do not infer a blanket non-refundable policy or a guaranteed refund from this draft. Checkout must disclose approved pricing, limits and refund terms before accepting payment. Statutory rights, chargeback rights and remedies that cannot lawfully be excluded remain unaffected. Access must be fulfilled only after authentic server-side payment verification.',
  ],
  [
    'Third-party services and referrals',
    'Universities, payment processors, email, AI/OCR providers, accommodation, SIM, lending and banking partners may have separate terms and eligibility checks. Provider availability and approval are not guaranteed. Any referral compensation or fee-payment discount must be documented and clearly disclosed; no partnership or discount exists merely because it appears in a concept image. Do not send money to unverified payment instructions.',
  ],
  [
    'Privacy, security and retention',
    'Read the separate draft Privacy Policy for categories of data, processing purposes, permissions, provider access, international transfers and rights. DigiAbroad must apply access controls and appropriate security measures, but no online service can promise zero risk. Retention periods, lawful bases and incident contacts must be approved before production; deletion requests are reviewed against legitimate legal and record-retention obligations.',
  ],
  [
    'Account security, suspension and deletion',
    'Keep devices secure and review active sessions. Use the account-security workflow for sensitive changes. Access may be restricted through authorized, audited processes for abuse or account-security reasons. A deletion request does not immediately erase payment, application or legally retained records. Final suspension notices, review/appeal channels and retention procedures require approval before launch.',
  ],
  [
    'Acceptable use and service content',
    'Do not attack the platform, bypass authorization, harvest other users’ data, send spam or upload unlawful content. Use reports and preparation materials for their intended personal guidance purpose. Ownership and permitted use of uploaded student content and generated work need a finalized license clause; this draft does not transfer ownership of your documents to DigiAbroad or authorize unrelated model training.',
  ],
  [
    'No outcome guarantee; changes and disputes',
    'DigiAbroad does not guarantee university admission, visa approval, employment, financial products or scholarships. No exclusion in these drafts is intended to remove non-excludable legal rights. Liability wording, governing law, dispute contacts and procedures require qualified legal approval. Material policy changes should identify new versions and obtain renewed acceptance when required. Draft acceptance is recorded for testing and does not establish production legal approval.',
  ],
]
const privacy = [
  [
    'Draft status, controller and contact',
    'This draft Privacy Policy is tailored to the intended DigiAbroad services and is pending client and qualified legal approval. The legal controller/operator, postal address, privacy contact and applicable jurisdictions have not been supplied. They must be published before production. No regulatory registration, certification or legal address is asserted here.',
  ],
  [
    'Account and profile information',
    'The platform may collect names, email, international phone details, authentication and consent records, study preferences, education/work history, English scores, budgets and account settings. Email OTP confirms email ownership only. SMS verification is outside the current scope. Collect only data necessary for the feature being used; registration should not ask for passport or financial evidence.',
  ],
  [
    'Passport, academic and financial documents',
    'When you choose document services, uploads may include identity/passport details, transcripts, marksheets, degree certificates, bank/funding evidence, resumes, SOP/LOR and offer records. These can contain sensitive or high-impact personal information. Only upload records you are entitled to share, minimize unnecessary information and avoid including other people’s information without authority. The production document inventory and permissions require validation.',
  ],
  [
    'Purposes and lawful basis review',
    'Intended purposes include creating and protecting accounts, verifying email, processing requested preparation services, keeping applications and support records, fulfilling verified payments, preventing abuse and responding to requests. The appropriate lawful basis for each purpose and each launch region must be determined before publication. Optional marketing consent is separate from account/service acceptance and must not be preselected or required for service access.',
  ],
  [
    'OCR, semantic checks and human review',
    'Uploaded files may be rendered and processed by configured OCR/AI systems to extract fields, detect possible mismatches and prepare findings. Students review extracted details and consultants may review assigned records. Extraction is not a guarantee of authenticity. Providers must be approved with suitable processing terms before real student data is sent to them. The presence of a provider adapter is not evidence that it is enabled.',
  ],
  [
    'University matching and readiness assessments',
    'Profile information may be compared against sourced country/programme requirements and used for preparation suggestions. Missing rules must be shown as missing rather than invented. Automated preparation feedback should remain explainable and subject to human review where appropriate. It is not an official immigration decision or a visa-approval probability. The production process for correcting and contesting significant automated outputs requires approval.',
  ],
  [
    'Interviews, audio, video and permissions',
    'Interview features may process resume/profile context, spoken answers, transcripts and scoring evidence. Camera/microphone access requires a clear permission step. Whether raw audio/video is recorded, where it is processed, provider access and retention must be disclosed before starting; browser permission alone is not blanket consent to recording or unrelated reuse. Observable device warnings must not be used to infer honesty, intelligence, personality or emotional state. Do not describe planned monitoring as already active.',
  ],
  [
    'Access, sharing and commercial independence',
    'Assigned consultants, authorized administrators and specialists should access only information necessary for their tasks. Sharing with universities, banks, lenders, accommodation or other partners requires an appropriate disclosed workflow and authority. Do not infer partnerships from example screens. Commercial influence and referral arrangements should be disclosed; independent recommendations must not hide a payment-driven placement preference. Student documents must not be sold or reused for unrelated model training under this draft.',
  ],
  [
    'Service providers and international transfers',
    'Email, hosting/storage, payment, identity and optional AI/OCR providers may process data under appropriate agreements. Production must disclose the actual enabled providers, processing locations/subprocessors and applicable transfer safeguards before sending data across borders. No particular data-residency location, international-transfer mechanism or provider approval is asserted before those arrangements are verified.',
  ],
  [
    'Payments and financial assistance',
    'Payment processing should use the configured gateway and server verification. The platform may retain necessary transaction references, amounts and fulfillment status; it should not collect or store full card credentials through its own forms. Loan/GIC/banking assistance has separate eligibility and partner requirements. Any additional financial-data sharing must be disclosed and authorized.',
  ],
  [
    'Security, authentication and device records',
    'Implemented security controls include password hashing, email verification, role/ownership checks and session controls; document and queued-mail encryption require correct key configuration and operations. Authentication events may include a limited browser/device description and timestamps. Avoid unnecessary fingerprinting or biometric identification. Security is not an absolute guarantee. Production incident notification, key custody, backups and access review procedures need operational approval.',
  ],
  [
    'Cookies and local browser storage',
    'The authentication design uses a restricted HttpOnly refresh cookie and an in-memory access token. Remember-me extends permitted persistence within an absolute lifetime. Necessary session/storage use should be explained separately from optional analytics or advertising. Do not introduce optional tracking or describe it as necessary without an appropriate consent decision. Production cookie names, lifetimes and any analytics inventory must match deployed behaviour.',
  ],
  [
    'Retention, backups and deletion',
    'Keep data for documented, necessary purposes and approved legal obligations. Authentication codes expire; queued sensitive mail payloads are encrypted and removed after delivery/expiry or bounded failure. Full retention schedules for documents, sessions, audit events, payment records, recordings and backups remain pending approval. A deletion request triggers review rather than unapproved cascade deletion; clarify retained categories and backup treatment when responding. No invented retention duration or immediate-erasure guarantee is made.',
  ],
  [
    'Choices, corrections and privacy rights',
    'Use profile/account tools to correct permitted information, manage devices and marketing preferences, and request account deletion. Depending on applicable law, rights may include access, correction, erasure, restriction, objection or portability and withdrawal of consent. Identity verification may be needed to protect records. A verified privacy contact, response process and any applicable complaint/supervisory-authority information must be approved before launch. This draft does not assume that a particular law applies to every student.',
  ],
  [
    'Age eligibility, updates and approval',
    'Age thresholds, guardian procedures and handling of minors require a confirmed policy before production. This version is for development/testing. Material changes should publish a new version and request renewed acknowledgement where required. The actual operating entity, contacts, legal bases, retention schedule, provider/transfer inventory and rights-handling procedures must be reviewed before changing draft status or enabling public production signup.',
  ],
]
export function LegalPolicy({ kind }: { kind: 'terms' | 'privacy' }) {
  const title = kind === 'terms' ? 'Terms of Service' : 'Privacy Policy',
    sections = kind === 'terms' ? terms : privacy
  return (
    <main className="bg-bg-base text-text-primary min-h-dvh">
      <header className="border-border border-b bg-white">
        <nav
          className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5"
          aria-label="Public navigation"
        >
          <Link href="/" className="text-primary text-2xl font-semibold">
            <Logo size={32} />
          </Link>
          <div className="flex gap-5 text-sm">
            <Link href="/terms" aria-current={kind === 'terms' ? 'page' : undefined}>
              Terms
            </Link>
            <Link href="/privacy" aria-current={kind === 'privacy' ? 'page' : undefined}>
              Privacy
            </Link>
            <Link href="/login">Sign in</Link>
          </div>
        </nav>
      </header>
      <article className="mx-auto max-w-4xl space-y-8 px-5 py-10 sm:px-8">
        <div>
          <p className="text-accent-fg text-xs font-semibold">
            DRAFT — PENDING CLIENT AND LEGAL APPROVAL
          </p>
          <h1 className="mt-3 text-balance text-3xl font-semibold sm:text-4xl">{title}</h1>
          <p className="text-text-muted mt-3 text-sm">
            Version {DRAFT_POLICY_VERSION} · Draft prepared 14 December 2026
          </p>
        </div>
        <aside className="border-warning-border bg-warning-bg rounded-lg border p-5 text-sm leading-7">
          For development and testing only. These drafts are not approved launch policies. Public
          production registration must remain blocked until approved policies and their versions are
          deployed.
        </aside>
        <nav aria-label="Policy contents" className="border-border rounded-lg border bg-white p-6">
          <h2 className="mb-3 font-semibold">In this policy</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6">
            {sections.map(([heading], i) => (
              <li key={heading}>
                <a
                  href={'#section-' + (i + 1)}
                  className="text-primary underline underline-offset-4"
                >
                  {heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {sections.map(([heading, body], i) => (
          <section id={'section-' + (i + 1)} key={heading} className="scroll-mt-6">
            <h2 className="mb-3 text-balance text-xl font-semibold">
              {i + 1}. {heading}
            </h2>
            <p className="text-text-secondary text-pretty text-sm leading-8">{body}</p>
          </section>
        ))}
        <footer className="border-border border-t pt-6 text-sm">
          <Link className="text-primary underline" href={kind === 'terms' ? '/privacy' : '/terms'}>
            Read the draft {kind === 'terms' ? 'Privacy Policy' : 'Terms of Service'}
          </Link>
          <p className="text-text-muted mt-3">From Application to Graduation and Beyond.</p>
        </footer>
      </article>
    </main>
  )
}
