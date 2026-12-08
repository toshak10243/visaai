import { documentMime, extractionReport } from './document-rules'

describe('document extraction boundaries', () => {
  it('rejects executable/text disguised as documents and detects signatures', () => {
    expect(documentMime(Buffer.from('MZ fake.pdf'))).toBeNull()
    expect(documentMime(Buffer.from('%PDF-1.7'))).toBe('application/pdf')
    expect(documentMime(Buffer.from([255, 216, 255, 0]))).toBe('image/jpeg')
  })
  it('does not invent fields or approve unreadable documents', () => {
    const report = extractionReport('', 'Asha Sharma')
    expect(report.fields).toEqual({})
    expect(report.findings.join(' ')).toContain('No readable text')
    expect(report.findings.join(' ')).toContain('does not prove authenticity')
  })
  it('extracts labelled evidence and flags name differences without declaring fraud', () => {
    const report = extractionReport(
      'Name: Asha Kumar\nDOB: 01/02/2000\nPassport No: X1234567\nPercentage: 82%',
      'Asha Sharma',
    )
    expect(report.fields).toEqual({
      name: 'Asha Kumar',
      dateOfBirth: '01/02/2000',
      passportNumber: 'X1234567',
      marks: '82%',
    })
    expect(report.findings.join(' ')).toContain('differs')
  })
})
