import type { OcrJob, OcrResult } from './document-intelligence'

export function selectedProcessingJob(jobs: OcrJob[], result: Pick<OcrResult,'jobId'|'versionId'|'currentVersion'> | null) {
  if (!result) return jobs[0]
  if (result.currentVersion) {
    const running = jobs.find(job => job.versionId === result.versionId && ['pending','processing'].includes(job.status))
    if (running) return running
  }
  return jobs.find(job => job.id === result.jobId) ||
    (!result.jobId && result.currentVersion ? jobs.find(job => job.versionId === result.versionId) : undefined)
}
