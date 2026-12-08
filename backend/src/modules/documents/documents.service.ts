import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ServiceUnavailableException,
  ConflictException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { createHash, randomUUID } from 'crypto'
import { mkdir, readFile, writeFile, unlink } from 'fs/promises'
import { resolve } from 'path'
import { VisaDocument, DocumentStatus } from './entities/document.entity'
import {
  DOCUMENT_TYPES,
  documentMime,
  extractionReport,
} from './document-rules'

@Injectable()
export class DocumentsService {
  private readonly root = resolve('private-storage/documents')
  private readonly busy = new Set<string>()
  constructor(
    @InjectRepository(VisaDocument)
    private readonly docRepo: Repository<VisaDocument>,
  ) {}

  async getMyDocuments(userId: string) {
    const docs = await this.docRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    })
    return docs.map((doc) => this.publicDocument(doc))
  }

  private publicDocument(doc: VisaDocument) {
    const { s3Key, ...safe } = doc
    if (safe.verificationReport?.authenticityScore !== undefined) {
      safe.status = DocumentStatus.WARNING
      safe.verifiedAt = null
      safe.verificationReport = {
        stage: 'legacy_demo_result',
        authenticityVerified: false,
        findings: [
          'Previous demonstration output is not verification evidence. Re-upload and extract this document.',
        ],
      }
    }
    return { ...safe, fileUrl: s3Key ? `/documents/${doc.id}/file` : null }
  }

  private async owned(userId: string, id: string) {
    const doc = await this.docRepo.findOne({ where: { id, userId } })
    if (!doc) throw new NotFoundException('Document not found')
    return doc
  }

  private storagePath(key: string | null) {
    if (!key || !/^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(key))
      throw new BadRequestException(
        'Re-upload this legacy document to private storage',
      )
    return resolve(this.root, key)
  }

  async download(userId: string, id: string) {
    const doc = await this.owned(userId, id)
    const path = this.storagePath(doc.s3Key)
    try {
      return {
        buffer: await readFile(path),
        mime: doc.mimeType || 'application/octet-stream',
      }
    } catch {
      throw new NotFoundException('File is unavailable; upload it again')
    }
  }

  async uploadDocument(
    userId: string,
    file: Express.Multer.File,
    documentType: string,
    title?: string,
  ) {
    if (!file?.buffer || !file.size || file.size > 10 * 1024 * 1024)
      throw new BadRequestException('Upload a file up to 10 MB')
    if (
      !DOCUMENT_TYPES.includes(documentType as (typeof DOCUMENT_TYPES)[number])
    )
      throw new BadRequestException('Unsupported document category')
    if (
      title !== undefined &&
      (typeof title !== 'string' || title.length > 150)
    )
      throw new BadRequestException(
        'Title must be a string under 150 characters',
      )
    const mime = documentMime(file.buffer)
    if (!mime)
      throw new BadRequestException(
        'Only genuine PDF, JPG and PNG file formats are supported',
      )
    const hash = createHash('sha256').update(file.buffer).digest('hex')
    const existing = await this.docRepo.find({ where: { userId } })
    if (
      existing.some(
        (d) =>
          d.verificationReport?.fileHash === hash &&
          d.documentType === documentType,
      )
    )
      throw new ConflictException(
        'This document is already uploaded. Use its Extract / retry action.',
      )
    const key = `${randomUUID()}.${mime === 'application/pdf' ? 'pdf' : mime === 'image/png' ? 'png' : 'jpg'}`
    await mkdir(this.root, { recursive: true })
    const path = this.storagePath(key)
    await writeFile(path, file.buffer, { flag: 'wx' })
    try {
      const doc = await this.docRepo.save(
        this.docRepo.create({
          userId,
          documentType,
          title: title?.trim() || documentType.replace(/_/g, ' '),
          originalFileName: Array.from(file.originalname)
            .filter((char) => char.charCodeAt(0) >= 32)
            .join('')
            .slice(0, 255),
          s3Key: key,
          fileSize: file.size,
          mimeType: mime,
          status: DocumentStatus.UPLOADED,
          verificationReport: {
            fileHash: hash,
            stage: 'uploaded',
            authenticityVerified: false,
          },
        }),
      )
      return this.publicDocument(doc)
    } catch (error) {
      await unlink(path).catch(() => undefined)
      throw error
    }
  }

  async verifyDocument(userId: string, id: string, applicant = '') {
    const doc = await this.owned(userId, id)
    const key = process.env.OCR_SERVICE_KEY
    if (!key)
      throw new ServiceUnavailableException(
        'OCR service is not configured. Your uploaded document is saved.',
      )
    if (this.busy.has(id))
      throw new ConflictException('This document is already processing')
    this.busy.add(id)
    const previous = doc.verificationReport || {}
    try {
      const { buffer, mime } = await this.download(userId, id)
      doc.status = DocumentStatus.VERIFYING
      doc.verificationReport = {
        fileHash: previous.fileHash,
        stage: 'processing',
        attempts: (previous.attempts || 0) + 1,
      }
      await this.docRepo.save(doc)
      const form = new FormData()
      form.append(
        'file',
        new Blob([new Uint8Array(buffer)], { type: mime }),
        'document',
      )
      const response = await fetch(
        `${process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000'}/api/v1/documents/extract`,
        {
          method: 'POST',
          headers: { 'X-Service-Key': key },
          body: form,
          signal: AbortSignal.timeout(120000),
        },
      )
      if (!response.ok)
        throw new Error(
          'OCR temporarily unavailable or file unreadable. Check the scan and retry.',
        )
      const result = (await response.json()) as {
        rawText: string
        pageCount: number
        provider: string
        pages: unknown[]
      }
      if (
        typeof result.rawText !== 'string' ||
        result.rawText.length > 60000 ||
        !Number.isInteger(result.pageCount) ||
        result.pageCount > 5
      )
        throw new Error('Invalid OCR response')
      doc.verificationReport = {
        ...doc.verificationReport,
        ...result,
        ...extractionReport(result.rawText, applicant),
        stage: result.rawText.trim()
          ? 'awaiting_confirmation'
          : 'needs_clearer_scan',
        authenticityVerified: false,
        processedAt: new Date().toISOString(),
        requiresHumanReview: true,
      }
      doc.status = DocumentStatus.WARNING
      doc.verifiedAt = null
      return this.publicDocument(await this.docRepo.save(doc))
    } catch {
      doc.status = DocumentStatus.FAILED
      doc.verificationReport = {
        ...doc.verificationReport,
        stage: 'failed',
        error:
          'Extraction failed. Check your scan and retry; no verification decision was made.',
      }
      await this.docRepo.save(doc)
      throw new ServiceUnavailableException(
        'Extraction failed. Your file is saved; check the scan and retry.',
      )
    } finally {
      this.busy.delete(id)
    }
  }

  async confirm(userId: string, id: string, fields: Record<string, string>) {
    const doc = await this.owned(userId, id)
    if (
      !['awaiting_confirmation', 'review_requested'].includes(
        doc.verificationReport?.stage,
      )
    )
      throw new BadRequestException(
        'Extract the document before confirming details',
      )
    const allowed = ['name', 'dateOfBirth', 'passportNumber', 'marks']
    if (
      !fields ||
      typeof fields !== 'object' ||
      Array.isArray(fields) ||
      Object.keys(fields).some((k) => !allowed.includes(k)) ||
      Object.values(fields).some((v) => typeof v !== 'string' || v.length > 150)
    )
      throw new BadRequestException('Invalid confirmation fields')
    if (!fields.name?.trim())
      throw new BadRequestException('Confirm the document holder name')
    doc.verificationReport = {
      ...doc.verificationReport,
      confirmedFields: fields,
      confirmedAt: new Date().toISOString(),
      stage: 'review_requested',
      authenticityVerified: false,
    }
    doc.status = DocumentStatus.WARNING
    return this.publicDocument(await this.docRepo.save(doc))
  }

  async deleteDocument(userId: string, id: string) {
    if (this.busy.has(id))
      throw new ConflictException('Wait for processing to finish')
    const doc = await this.owned(userId, id)
    if (doc.s3Key && /^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(doc.s3Key))
      await unlink(this.storagePath(doc.s3Key)).catch(
        (e: NodeJS.ErrnoException) => {
          if (e.code !== 'ENOENT') throw e
        },
      )
    await this.docRepo.remove(doc)
    return { success: true }
  }
}
