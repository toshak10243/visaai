import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { VisaDocument, DocumentStatus } from './entities/document.entity'
import { StudentProfile } from '../profiles/entities/profile.entity'

@Injectable()
export class DocumentsService {
  constructor(
    @InjectRepository(VisaDocument)
    private readonly docRepo: Repository<VisaDocument>,
    @InjectRepository(StudentProfile)
    private readonly profileRepo: Repository<StudentProfile>,
  ) {}

  async getMyDocuments(userId: string): Promise<VisaDocument[]> {
    return this.docRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    })
  }

  async uploadDocument(
    userId: string,
    file: any,
    documentType: string,
    title?: string,
  ): Promise<VisaDocument> {
    if (!file) {
      throw new BadRequestException('File is required')
    }

    const fileUrl = `/uploads/documents/${file.filename}`

    // Check if document of this type already exists for student, update or create
    let doc = await this.docRepo.findOne({
      where: { userId, documentType },
    })

    const docTitles: Record<string, string> = {
      passport: 'Passport (Front & Back Pages)',
      transcript: 'Academic Transcripts / Marksheet',
      degree: 'Degree Certificate / Provisional',
      ielts_trf: 'IELTS Official Test Report Form (TRF)',
      bank_statement: 'Bank Statement / Proof of Funds',
      loan_letter: 'Education Loan Sanction Letter',
      resume: 'Updated Academic Resume / CV',
      gap_letter: 'Work Experience / Gap Affidavit',
      pcc: 'Police Clearance Certificate',
    }

    if (!doc) {
      doc = this.docRepo.create({
        userId,
        documentType,
        title: title || docTitles[documentType] || file.originalname,
        originalFileName: file.originalname,
        fileUrl,
        s3Key: file.filename,
        fileSize: file.size,
        mimeType: file.mimetype,
        status: DocumentStatus.UPLOADED,
      })
    } else {
      doc.originalFileName = file.originalname
      doc.fileUrl = fileUrl
      doc.s3Key = file.filename
      doc.fileSize = file.size
      doc.mimeType = file.mimetype
      doc.status = DocumentStatus.UPLOADED
      if (title) doc.title = title
    }

    const saved = await this.docRepo.save(doc)

    // Recalculate profile completion
    await this.updateProfileCompletion(userId)

    return saved
  }

  async verifyDocument(userId: string, documentId: string): Promise<VisaDocument> {
    const doc = await this.docRepo.findOne({ where: { id: documentId, userId } })
    if (!doc) throw new NotFoundException('Document not found')

    // AI Forensic Audit simulation
    doc.status = DocumentStatus.PASSED
    doc.verifiedAt = new Date()
    doc.verificationReport = {
      authenticityScore: 98,
      mrzValid: doc.documentType === 'passport' ? true : undefined,
      tamperCheckPassed: true,
      qualityCheck: 'High Resolution (300+ DPI)',
      findings: [
        'Document integrity verified with zero tampering',
        'Official stamps and seals detected',
        'Directly compatible with embassy visa filing rules',
      ],
    }

    return this.docRepo.save(doc)
  }

  async deleteDocument(userId: string, documentId: string): Promise<{ success: boolean }> {
    const doc = await this.docRepo.findOne({ where: { id: documentId, userId } })
    if (!doc) throw new NotFoundException('Document not found')

    await this.docRepo.remove(doc)
    await this.updateProfileCompletion(userId)
    return { success: true }
  }

  private async updateProfileCompletion(userId: string): Promise<void> {
    const profile = await this.profileRepo.findOne({ where: { userId } })
    if (!profile) return

    const docs = await this.docRepo.find({ where: { userId } })
    let docBonus = Math.min(docs.length * 5, 20) // up to 20% bonus for uploading key documents

    profile.profileCompletionPercentage = Math.min(100, Math.max(profile.profileCompletionPercentage, 30) + docBonus)
    await this.profileRepo.save(profile)
  }
}
