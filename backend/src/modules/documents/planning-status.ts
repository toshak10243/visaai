export function workflowStatus(row: any): string {
  if (!row?.id || row.deletedAt) return 'missing';
  if (row.expired) return 'expired';
  if (row.pending && ['QUARANTINED', 'SCANNING'].includes(row.pending))
    return row.pending.toLowerCase();
  if (row.state !== 'READY' || row.scan_result !== 'clean')
    return (
      (
        {
          REJECTED: 'rejected',
          SCAN_FAILED: 'scan_failed',
          SCANNING: 'scanning',
          QUARANTINED: 'quarantined',
        } as any
      )[row.pending || row.state] || 'missing'
    );
  if (['STUDENT_CONFIRMED', 'HUMAN_REVIEWED'].includes(row.review_status))
    return 'student_confirmed';
  if (['REQUESTED', 'CORRECTION_REQUIRED'].includes(row.review_status))
    return 'requires_expert_review';
  if (
    ['QUEUED', 'PROCESSING', 'RUNNING', 'AUTO_REQUESTED'].includes(
      row.processing_status,
    )
  )
    return 'ocr_processing';
  if (
    ['SUCCEEDED', 'COMPLETED'].includes(row.processing_status) ||
    ['AWAITING_REVIEW', 'DRAFT'].includes(row.review_status)
  )
    return 'awaiting_student_review';
  return 'uploaded_and_clean';
}
