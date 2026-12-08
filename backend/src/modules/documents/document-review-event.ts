import { EntityManager } from 'typeorm'
import { VisaDocument } from './entities/document.entity'
import { DocumentReviewEvent } from './entities/document-review-event.entity'

export async function recordDocumentEvent(
  manager: EntityManager,
  doc: VisaDocument,
  actor: { id: string; name: string; role: string },
  action: string,
  reason: string | null = null,
) {
  const report = doc.verificationReport || {}
  await manager.getRepository(DocumentReviewEvent).save({
    documentId: doc.id,
    ownerId: doc.userId,
    actorId: actor.id,
    actorName: actor.name.slice(0, 201),
    actorRole: actor.role,
    action,
    reason,
    revision: doc.reviewRevision,
    snapshot: {
      fileHash: report.fileHash || null,
      processingId: report.processingId || null,
      stage: report.stage || null,
      fields: report.fields || {},
      confirmedFields: report.confirmedFields || {},
      findings: report.findings || [],
      title: doc.title,
      documentType: doc.documentType,
    },
  })
}
