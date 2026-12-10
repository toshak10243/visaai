export const DOCUMENT_TYPES = [
  'passport',
  'marksheet_10',
  'marksheet_12',
  'transcript',
  'degree',
  'ielts_trf',
  'bank_statement',
  'loan_letter',
  'resume',
  'gap_letter',
  'pcc',
] as const

export function documentMime(buffer: Buffer): string | null {
  if (buffer.subarray(0, 5).toString() === '%PDF-') return 'application/pdf'
  if (
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'image/png'
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255)
    return 'image/jpeg'
  return null
}

export function extractionReport(rawText: string, applicant: string) {
  const text = rawText.replace(/\r/g, '')
  // Explicit labels only. Never extract a parent's name or infer an unlabelled table value.
  const labels: Record<string, RegExp> = {
    name: /^(?:full[ \t]+)?name(?:[ \t]+of(?:[ \t]+the)?[ \t]+(?:candidate|student|applicant))?$/i,
    dateOfBirth: /^(?:date[ \t]+of[ \t]+birth|d\.?o\.?b\.?)$/i,
    passportNumber: /^passport[ \t]*(?:no\.?|number)$/i,
    marks: /^(?:total[ \t]+marks|percentage)$/i,
  }
  const valid: Record<string, RegExp> = {
    name: /^[\p{L}\p{M} .,'’-]{2,100}$/u,
    dateOfBirth:
      /^(?:\d{1,2}[/. -]\d{1,2}[/. -]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2} [a-z]{3,9} \d{4})$/i,
    passportNumber: /^[A-Z0-9]{6,12}$/i,
    marks: /^\d+(?:\.\d+)?(?:[ \t]*%|[ \t]*\/[ \t]*\d+(?:\.\d+)?)?$/,
  }
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const fields: Record<string, string> = {}
  for (let index = 0; index < lines.length; index++) {
    const pair =
      lines[index].match(/^([^:：]{1,90})[:：][ \t]*(.*)$/) ||
      lines[index].match(/^(.{1,90}?)[ \t]+[-–][ \t]+(.+)$/)
    const label = (pair?.[1] || lines[index]).trim()
    for (const [key, pattern] of Object.entries(labels)) {
      if (!pattern.test(label)) continue
      const candidate = (pair?.[2] || lines[index + 1] || '').trim()
      if (Object.values(labels).some((other) => other.test(candidate))) continue
      if (valid[key].test(candidate) && !fields[key]) fields[key] = candidate
    }
  }
  const normalize = (value: string) =>
    value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const findings: string[] = []
  if (!text.trim())
    findings.push('No readable text found. Upload a clearer scan.')
  if (!fields.name)
    findings.push(
      'Name was not reliably identified. Check and enter it manually.',
    )
  else if (normalize(fields.name) !== normalize(applicant))
    findings.push(
      'Extracted name differs from your account name. Check spelling and document details.',
    )
  findings.push(
    'Confirm extracted details. OCR does not prove authenticity or visa eligibility; consultant review is required.',
  )
  return { fields, findings }
}
