import { documentMime, extractionReport } from './document-rules'

describe('document extraction boundaries', () => {
  it('reads explicit labels with values on the following line', () => {
    expect(
      extractionReport(
        'Name - TEST STUDENT\nDate of Birth - 01-02-2000',
        'TEST STUDENT',
      ).fields,
    ).toEqual({ name: 'TEST STUDENT', dateOfBirth: '01-02-2000' })
    expect(
      extractionReport(
        'Name of Candidate\nTEST STUDENT\nDate of Birth\n01/02/2000\nPercentage\n82%',
        'TEST STUDENT',
      ).fields,
    ).toEqual({ name: 'TEST STUDENT', dateOfBirth: '01/02/2000', marks: '82%' })
  })
  it('does not use a parent name or the next field label as the student name', () => {
    expect(
      extractionReport(
        'Father’s Name: OTHER PERSON\nName\nDate of Birth: 01/02/2000\nGender: Male',
        'TEST STUDENT',
      ).fields,
    ).toEqual({ dateOfBirth: '01/02/2000' })
    expect(
      extractionReport('Date of Birth\nPercentage\n82%', 'TEST STUDENT').fields,
    ).toEqual({ marks: '82%' })
    expect(
      extractionReport('Name\nDate of Birth\n01/02/2000', 'TEST STUDENT')
        .fields,
    ).toEqual({ dateOfBirth: '01/02/2000' })
  })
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
