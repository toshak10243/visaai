import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { VisaDocument, DocumentStatus } from '../documents/entities/document.entity'
import { ApplicationStatus, VisaApplication } from '../applications/entities/application.entity'
import { ProfilesService } from '../profiles/profiles.service'
import { countryRuleCatalogue } from '../financial/country-rules'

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
    const countryNames:Record<string,string>={CA:'Canada',AU:'Australia',DE:'Germany',Canada:'Canada',Australia:'Australia',Germany:'Germany'}
    const targetCountry=countryNames[profile.targetCountry || '']
    if(!targetCountry) throw new BadRequestException('Select Canada, Australia or Germany in your profile before opening the checklist.')

    // Get or create active application
    let app = await this.appRepo.findOne({
      where: { userId, targetCountry },
    })
    if (!app) {
      app = this.appRepo.create({
        userId,
        targetCountry,
        visaType: 'Student document preparation',
        status: ApplicationStatus.DRAFT,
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
      requirementsStatus: 'personalized_review_pending',
      countryGuidance: countryRuleCatalogue().find(r=>({CA:'Canada',AU:'Australia',DE:'Germany'}[r.country])===targetCountry),
      visaType: 'Student document preparation',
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
    const item=(documentType:string,title:string,category:ChecklistItemDef['category'],whyRequired:string):ChecklistItemDef=>({documentType,title,category,whyRequired,formatRequirements:'Upload a clear PDF, JPG or PNG. Final format and evidence requirements require consultant confirmation.',whereToObtain:'Obtain the document from its original issuer.',typicalProcessingTime:'Confirm with the issuer.',countryNotes:`${country}: source-linked country guidance and financial comparisons are available in Financial readiness. Your applicable document requirements and exemptions require consultant review.`,isMandatory:false})
    const list=[item('passport','Passport','Identity','Prepare identity details for consultant review.'),item('transcript','Academic transcripts and marksheets','Academic','Prepare previous study records relevant to your programme.'),item('ielts_trf','English test results, if applicable','Academic','Accepted tests, exemptions and score requirements depend on verified programme rules.'),item('bank_statement','Funding evidence','Financial','Prepare evidence of the funds declared in your budget. Reconcile transfers to avoid double counting.')]
    if(sourceOfFunds==='loan')list.push(item('loan_letter','Education loan confirmation','Financial','Prepare the lender letter and disclose unresolved approval or disbursement conditions.'))
    if(hasGap)list.push(item('gap_letter','Study or employment gap explanation','Academic','Explain your actual history with supporting records for consultant review.'))
    return list
  }
}
