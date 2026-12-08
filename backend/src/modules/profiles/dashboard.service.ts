import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { VisaDocument } from '../documents/entities/document.entity'
import { VisaApplication } from '../applications/entities/application.entity'
import { VisaDeadline } from '../deadlines/entities/deadline.entity'
import { ProfilesService } from './profiles.service'

@Injectable()
export class DashboardService {
  constructor(
    private readonly profiles: ProfilesService,
    @InjectRepository(VisaDocument) private readonly documents: Repository<VisaDocument>,
    @InjectRepository(VisaApplication) private readonly applications: Repository<VisaApplication>,
    @InjectRepository(VisaDeadline) private readonly deadlines: Repository<VisaDeadline>,
  ) {}
  async getSummary(userId: string) {
    const [profile, documents, applications, deadlines] = await Promise.all([
      this.profiles.getProfileByUserId(userId),
      this.documents.find({ where: { userId }, select: { id: true, title: true, status: true, fileUrl: true, s3Key: true, updatedAt: true, verificationReport: true }, order: { updatedAt: 'DESC' } }),
      this.applications.find({ where: { userId }, select: { id: true, targetCountry: true, targetUniversity: true, targetCourse: true, status: true, updatedAt: true }, order: { updatedAt: 'DESC' }, take: 5 }),
      this.deadlines.find({ where: { userId, isCompleted: false }, select: { id: true, title: true, category: true, deadlineDate: true }, order: { deadlineDate: 'ASC' }, take: 5 }),
    ])
    const uploaded = documents.filter(doc => doc.fileUrl || doc.s3Key)
    return {
      profile,
      documentReviews: {
        pending: uploaded.filter(d => d.verificationReport?.stage === 'review_requested').length,
        accepted: uploaded.filter(d => d.verificationReport?.stage === 'accepted').length,
        needsAction: uploaded.filter(d => ['correction_required','unreadable','needs_clearer_scan'].includes(d.verificationReport?.stage)).length,
        items: uploaded.filter(d => ['review_requested','accepted','correction_required','unreadable'].includes(d.verificationReport?.stage)).slice(0,5).map(d => ({ id:d.id, title:d.title, stage:d.verificationReport?.stage, reason:d.verificationReport?.latestDecision?.reason || null })),
      },
      stats: { uploadedDocuments: uploaded.length, checklistItems: documents.length, completedChecklistItems: documents.filter(d => ['collected', 'uploaded', 'passed'].includes(d.status)).length },
      recentDocuments: uploaded.slice(0, 5).map(({ id, title, status, updatedAt }) => ({ id, title, status, updatedAt })),
      applications, deadlines,
      nextSteps: profile.completion.sections.filter(section => section.missing.length).map(section => ({
        label: 'Complete ' + section.label.toLowerCase(), detail: section.missing.join(', '),
        href: '/onboarding?step=' + (profile.completion.sections.indexOf(section) + 1),
      })),
    }
  }
}
