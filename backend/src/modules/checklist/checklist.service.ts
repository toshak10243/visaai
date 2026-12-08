import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { VisaDocument, DocumentStatus } from '../documents/entities/document.entity'
import { VisaApplication } from '../applications/entities/application.entity'
import { ProfilesService } from '../profiles/profiles.service'

export interface ChecklistItemDef {
  documentType: string
  title: string
  category: 'Identity' | 'Academic' | 'Financial' | 'Visa Official' | 'Health & Legal'
  whyRequired: string
  formatRequirements: string
  whereToObtain: string
  typicalProcessingTime: string
  countryNotes: string
  isMandatory: boolean
}

@Injectable()
export class ChecklistService {
  constructor(
    @InjectRepository(VisaDocument)
    private readonly docRepo: Repository<VisaDocument>,
    @InjectRepository(VisaApplication)
    private readonly appRepo: Repository<VisaApplication>,
    private readonly profilesService: ProfilesService,
  ) {}

  async getChecklistForUser(userId: string) {
    const profile = await this.profilesService.getProfileByUserId(userId)
    const targetCountry = profile.targetCountry || 'UK'

    // Get or create active application
    let app = await this.appRepo.findOne({
      where: { userId, targetCountry },
    })
    if (!app) {
      const visaTypeMap: Record<string, string> = {
        UK: 'UK Student Visa (formerly Tier 4)',
        Australia: 'Student Visa (Subclass 500)',
        USA: 'F-1 Academic Student Visa',
        Canada: 'Post-Secondary Study Permit',
        'New Zealand': 'Fee Paying Student Visa',
      }
      app = this.appRepo.create({
        userId,
        targetCountry,
        visaType:
          targetCountry === 'Canada' || targetCountry === 'CA'
            ? 'Canada Study Permit (SDS / Non-SDS)'
            : targetCountry === 'Germany' || targetCountry === 'DE'
            ? 'German National Student Visa (APS & Sperrkonto)'
            : targetCountry === 'Ireland' || targetCountry === 'IE'
            ? 'Ireland Student Visa (Stamp 2)'
            : 'Study Visa',
        status: 'draft' as any,
      })
      await this.appRepo.save(app)
    }

    // Generate checklist rules based on country and funding source
    const definitions = this.generateChecklistDefinitions(targetCountry, profile.sourceOfFunds, profile.hasAcademicGap)

    // Sync with existing saved documents in database
    const existingDocs = await this.docRepo.find({
      where: { userId, applicationId: app.id },
    })

    const checklist = []
    let collectedCount = 0

    for (const def of definitions) {
      let doc = existingDocs.find((d) => d.documentType === def.documentType)
      if (!doc) {
        doc = this.docRepo.create({
          userId,
          applicationId: app.id,
          documentType: def.documentType,
          title: def.title,
          description: def.whyRequired,
          status: DocumentStatus.NOT_STARTED,
        })
        await this.docRepo.save(doc)
      }

      if (doc.status === DocumentStatus.COLLECTED || doc.status === DocumentStatus.UPLOADED || doc.status === DocumentStatus.PASSED) {
        collectedCount++
      }

      checklist.push({
        ...def,
        id: doc.id,
        status: doc.status,
        s3Key: doc.s3Key,
        originalFileName: doc.originalFileName,
        verifiedAt: doc.verifiedAt,
        verificationReport: doc.verificationReport,
      })
    }

    const readinessPercentage = Math.round((collectedCount / (definitions.length || 1)) * 100)
    app.documentReadinessPercentage = readinessPercentage
    await this.appRepo.save(app)

    return {
      targetCountry,
      visaType: app.visaType,
      readinessPercentage,
      totalDocuments: definitions.length,
      collectedCount,
      checklist,
    }
  }

  async updateDocumentStatus(userId: string, documentId: string, status: DocumentStatus) {
    const doc = await this.docRepo.findOne({ where: { id: documentId, userId } })
    if (!doc) throw new NotFoundException('Document not found')
    if (![DocumentStatus.NOT_STARTED, DocumentStatus.IN_PROGRESS, DocumentStatus.COLLECTED].includes(status)) throw new BadRequestException('Use the document processing workflow for this status')
    if (doc.s3Key || doc.fileUrl) throw new BadRequestException('Uploaded document status is managed by document processing')
    doc.status = status
    await this.docRepo.save(doc)
    return doc
  }

  private generateChecklistDefinitions(country: string, sourceOfFunds: string, hasGap: boolean): ChecklistItemDef[] {
    const list: ChecklistItemDef[] = [
      {
        documentType: 'passport',
        title: 'Original Indian Passport',
        category: 'Identity',
        whyRequired: 'Primary identity document confirming Indian citizenship and travel authorization.',
        formatRequirements: 'Clear colour scan of front and back cover, bio-data pages, and all prior stamped pages.',
        whereToObtain: 'Passport Seva Kendra (PSK) / Regional Passport Office.',
        typicalProcessingTime: '3 to 14 working days.',
        countryNotes: `Must have at least 6 months validity beyond your intended course end date and at least two blank consecutive pages.`,
        isMandatory: true,
      },
    ]

    // 1. Country-Specific Official Visa Document (FR-CHK-03)
    if (country === 'UK') {
      list.push({
        documentType: 'cas_letter',
        title: 'CAS Statement (Confirmation of Acceptance for Studies)',
        category: 'Visa Official',
        whyRequired: 'Mandatory 14-digit reference number generated by your licensed UK sponsor university.',
        formatRequirements: 'Official PDF electronic statement issued directly by the university admissions office.',
        whereToObtain: 'Target UK university after satisfying all offer conditions.',
        typicalProcessingTime: '5 to 10 days after fee deposit.',
        countryNotes: 'Must be issued no more than 6 months before course start date. Check course title, fees, and IELTS requirements match.',
        isMandatory: true,
      })
      list.push({
        documentType: 'tb_certificate',
        title: 'Tuberculosis (TB) Test Certificate',
        category: 'Health & Legal',
        whyRequired: 'Mandatory for Indian residents coming to the UK for longer than 6 months.',
        formatRequirements: 'Original clinic report signed by an approved UKVI physician.',
        whereToObtain: 'IOM or approved diagnostic center in India (e.g. Max Healthcare, Apollo).',
        typicalProcessingTime: '1 to 2 days after chest X-ray.',
        countryNotes: 'Certificate is valid for 6 months from test date.',
        isMandatory: true,
      })
    } else if (country === 'Australia') {
      list.push({
        documentType: 'coe_letter',
        title: 'Electronic Confirmation of Enrolment (CoE)',
        category: 'Visa Official',
        whyRequired: 'Official proof of registration with a CRICOS-registered Australian education provider.',
        formatRequirements: 'Original PRISMS system PDF issued with unique CoE code.',
        whereToObtain: 'Australian University upon payment of initial tuition deposit.',
        typicalProcessingTime: '3 to 7 working days.',
        countryNotes: 'CoE must remain valid and active throughout your student visa (Subclass 500) processing.',
        isMandatory: true,
      })
      list.push({
        documentType: 'oshc_policy',
        title: 'Overseas Student Health Cover (OSHC) Certificate',
        category: 'Health & Legal',
        whyRequired: 'Mandatory medical insurance covering the entire duration of stay in Australia.',
        formatRequirements: 'Policy document issued by approved providers (Allianz, Bupa, Medibank, Nib).',
        whereToObtain: 'Directly via insurer portal or through university admissions package.',
        typicalProcessingTime: 'Instant upon payment.',
        countryNotes: 'Must cover from intended arrival date until 2 months past course completion.',
        isMandatory: true,
      })
    } else if (country === 'USA') {
      list.push({
        documentType: 'i20_form',
        title: 'Form I-20 (Certificate of Eligibility for Nonimmigrant Student)',
        category: 'Visa Official',
        whyRequired: 'Mandatory SEVIS document issued by your Designated School Official (DSO).',
        formatRequirements: 'Signed digital or printed Form I-20 bearing SEVIS ID barcode.',
        whereToObtain: 'US University admissions office after submitting financial affidavit.',
        typicalProcessingTime: '1 to 3 weeks.',
        countryNotes: 'Sign and date page 1 at the bottom. Verify start date matches I-901 SEVIS fee receipt.',
        isMandatory: true,
      })
      list.push({
        documentType: 'sevis_fee_receipt',
        title: 'I-901 SEVIS Fee Payment Confirmation ($350 USD)',
        category: 'Visa Official',
        whyRequired: 'Mandatory DHS fee payment proof required before scheduling US visa interview.',
        formatRequirements: 'Official PDF receipt from fmjfee.com.',
        whereToObtain: 'Official US ICE SEVIS payment website (fmjfee.com).',
        typicalProcessingTime: 'Instant receipt generation.',
        countryNotes: 'Bring printed physical receipt to your OFC biometrics and Consular interview appointments.',
        isMandatory: true,
      })
    } else if (country === 'Canada' || country === 'CA') {
      list.push({
        documentType: 'gic_certificate',
        title: 'Guaranteed Investment Certificate (GIC) Proof ($20,635 CAD)',
        category: 'Financial',
        whyRequired: 'Mandatory proof of first-year living expenses under IRCC guidelines.',
        formatRequirements: 'Official Confirmation Letter and Attestation from an approved Canadian Bank.',
        whereToObtain: 'Scotiabank, CIBC, ICICI Bank Canada, or SBI Canada Bank.',
        typicalProcessingTime: '3 to 5 business days after wire transfer.',
        countryNotes: 'Ensure student name, date of birth, and account number match passport.',
        isMandatory: true,
      })
      list.push({
        documentType: 'pal_letter',
        title: 'Provincial Attestation Letter (PAL)',
        category: 'Visa Official',
        whyRequired: 'Mandatory provincial cap allocation letter required for study permit applications.',
        formatRequirements: 'PDF issued by the provincial government through your Designated Learning Institution (DLI).',
        whereToObtain: 'Your college/university in Ontario, British Columbia, etc.',
        typicalProcessingTime: 'Issued alongside unconditional acceptance letter.',
        countryNotes: 'Applications submitted without a valid PAL are immediately rejected by IRCC.',
        isMandatory: true,
      })
    } else if (country === 'Germany' || country === 'DE') {
      list.push({
        documentType: 'aps_certificate',
        title: 'APS Certificate (Akademische Prüfstelle)',
        category: 'Visa Official',
        whyRequired: 'Mandatory document verification certificate required by German Embassy and VFS for all Indian applicants.',
        formatRequirements: 'Digital verification certificate with verification QR code and official APS signature.',
        whereToObtain: 'APS India (German Embassy New Delhi).',
        typicalProcessingTime: '3 to 6 weeks from submission.',
        countryNotes: 'Must be verified before visa appointment booking. Check university recognizes APS verification.',
        isMandatory: true,
      })
      list.push({
        documentType: 'blocked_account',
        title: 'German Blocked Account (Sperrkonto €11,208)',
        category: 'Financial',
        whyRequired: 'Mandatory proof of financial resources to cover cost of living for 1 year in Germany.',
        formatRequirements: 'Official 06-Blocked Account Confirmation PDF document.',
        whereToObtain: 'Expatrio, Coracle, Fintiba, or Deutsche Bank.',
        typicalProcessingTime: '24 to 48 hours after international funds transfer.',
        countryNotes: 'Account must have minimum €11,208 deposited (€934/month allowance).',
        isMandatory: true,
      })
      list.push({
        documentType: 'german_health_insurance',
        title: 'German Statutory Health Insurance Confirmation',
        category: 'Health & Legal',
        whyRequired: 'Mandatory health coverage for visa and university matriculation.',
        formatRequirements: 'Official insurance confirmation (Meldung zur Krankenversicherung) from TK, Barmer, or DAK.',
        whereToObtain: 'Techniker Krankenkasse (TK) or Expatrio/Coracle insurance package.',
        typicalProcessingTime: '1 to 2 business days.',
        countryNotes: 'Valid statutory health insurance is legally required to enroll in German universities.',
        isMandatory: true,
      })
    } else if (country === 'Ireland' || country === 'IE') {
      list.push({
        documentType: 'irish_offer_letter',
        title: 'Irish University Unconditional Offer & Fee Receipt',
        category: 'Visa Official',
        whyRequired: 'Proof of unconditional admission with evidence of minimum €6,000 tuition fees already transferred.',
        formatRequirements: 'Original university letter plus electronic fee transfer receipt or PayToStudy/Flywire receipt.',
        whereToObtain: 'Irish Higher Education Institution (HEI).',
        typicalProcessingTime: '1 to 2 weeks.',
        countryNotes: 'If course fees are below €6,000, full fees must be paid in advance.',
        isMandatory: true,
      })
      list.push({
        documentType: 'ireland_proof_of_funds',
        title: 'Proof of Funds & Access to €10,000',
        category: 'Financial',
        whyRequired: 'Irish immigration requires immediate access to at least €10,000 for living expenses.',
        formatRequirements: 'Bank statements covering previous 6 months showing steady financial history or Education Bond.',
        whereToObtain: 'Student or sponsor bank in India.',
        typicalProcessingTime: 'Immediate from bank.',
        countryNotes: 'Large unexplained lump-sum deposits will cause immediate refusal under INIS policy.',
        isMandatory: true,
      })
      list.push({
        documentType: 'irish_medical_insurance',
        title: 'Private Medical Insurance Policy (€25,000 coverage)',
        category: 'Health & Legal',
        whyRequired: 'Mandatory private health insurance covering accident and disease during stay in Ireland.',
        formatRequirements: 'Insurance policy schedule showing minimum €25,000 hospitalization coverage.',
        whereToObtain: 'O\'Driscoll O\'Neil, Study & Protect, or university group plan.',
        typicalProcessingTime: 'Instant upon payment.',
        countryNotes: 'Must be valid from intended date of arrival in Ireland.',
        isMandatory: true,
      })
    }

    // 2. Financial Branching (FR-CHK-04)
    if (sourceOfFunds === 'loan') {
      list.push({
        documentType: 'loan_sanction_letter',
        title: 'Education Loan Sanction Letter',
        category: 'Financial',
        whyRequired: 'Evidence that study fees and living expenses are fully underwritten by an approved bank.',
        formatRequirements: 'Original bank letterhead with branch manager seal, loan sanction terms, and zero margin money clause.',
        whereToObtain: 'Nationalised or approved scheduled commercial bank (SBI, HDFC Credila, Bank of Baroda).',
        typicalProcessingTime: '2 to 4 weeks.',
        countryNotes: 'Must clearly state that loan is sanctioned and available for immediate disbursement without unresolved conditions.',
        isMandatory: true,
      })
    } else if (sourceOfFunds === 'sponsor') {
      list.push({
        documentType: 'sponsor_affidavit',
        title: 'Sponsor Affidavit of Support & Relationship Proof',
        category: 'Financial',
        whyRequired: 'Legal undertaking that parents or third-party sponsor will bear all educational liabilities.',
        formatRequirements: 'Notarised non-judicial stamp paper affidavit accompanied by birth certificate showing relationship.',
        whereToObtain: 'District court notary or authorized magistrate.',
        typicalProcessingTime: '1 day.',
        countryNotes: 'Must include 3 years of ITR Acknowledgments and 6 months bank statement of the sponsor.',
        isMandatory: true,
      })
    } else {
      // Self-funded / Parents personal savings
      list.push({
        documentType: 'bank_statement',
        title: 'Personal Savings Bank Statements (28-day holding)',
        category: 'Financial',
        whyRequired: 'Verifiable liquid financial assets to support education without unauthorized work.',
        formatRequirements: 'Original computerized bank statements with branch round stamp and bank solvency letter.',
        whereToObtain: 'Applicant or parent savings bank branch.',
        typicalProcessingTime: 'Same day.',
        countryNotes: 'UK requires funds held continuously for at least 28 days without falling below the minimum threshold by even ₹1.',
        isMandatory: true,
      })
    }

    // 3. Academic Credentials
    list.push({
      documentType: 'academic_transcripts',
      title: 'Consolidated Degree Transcripts & Mark Sheets',
      category: 'Academic',
      whyRequired: 'Evidence of previous academic qualification meeting prerequisite grade thresholds.',
      formatRequirements: 'Original university transcripts, provisional degree certificate, and 10th/12th mark sheets.',
      whereToObtain: 'Undergraduate University / School Board (CBSE/ICSE/State).',
      typicalProcessingTime: 'Immediate if already graduated.',
      countryNotes: 'Coloured scans of both original front and back sides.',
      isMandatory: true,
    })

    list.push({
      documentType: 'english_test_score',
      title: 'English Language Proficiency Score Card (IELTS/PTE/TOEFL)',
      category: 'Academic',
      whyRequired: 'Proof of English communication ability matching Tier 4 / Subclass 500 / IRCC requirements.',
      formatRequirements: 'Official digital TRF (Test Report Form) PDF with verifiable verification code/TRFN.',
      whereToObtain: 'IDP IELTS, Pearson PTE, or ETS portal.',
      typicalProcessingTime: 'Available online within 2 to 5 days of test.',
      countryNotes: 'Must be within 2 years of test sitting date.',
      isMandatory: true,
    })

    // 4. Gap Letter Detection (FR-CHK-06)
    if (hasGap) {
      list.push({
        documentType: 'gap_letter',
        title: 'Gap Explanation Affidavit & Employment Records',
        category: 'Academic',
        whyRequired: 'Critical explanation required by visa officers for gaps between previous degree and current study.',
        formatRequirements: 'Notarised gap affidavit detailing activities, supported by work experience certificates and salary slips.',
        whereToObtain: 'Prior employer HR department and legal notary.',
        typicalProcessingTime: '2 to 5 days.',
        countryNotes: 'Every single month of gap must be accounted for with tangible documentation (internships, work, medical, or study prep).',
        isMandatory: true,
      })
    }

    return list
  }
}

