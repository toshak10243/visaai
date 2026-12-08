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
  const patterns: Record<string, RegExp> = {
    name: /(?:name\s*(?:of\s*(?:the\s*)?(?:candidate|student|applicant))?)\s*[:-]\s*([^\n]{2,100})/i,
    dateOfBirth: /(?:date\s*of\s*birth|d\.?o\.?b\.?)\s*[:-]\s*([^\n]{4,30})/i,
    passportNumber:
      /(?:passport\s*(?:no\.?|number))\s*[:-]\s*([A-Z0-9]{6,12})/i,
    marks: /(?:total\s*marks|percentage)\s*[:-]\s*([^\n]{1,40})/i,
  }
  const fields: Record<string, string> = {}
  for (const [key, pattern] of Object.entries(patterns)) {
    const found = text.match(pattern)
    if (found) fields[key] = found[1].trim()
  }
  const normalize = (value: string) =>
    value.toLowerCase().replace(/[^a-z]/g, '')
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
