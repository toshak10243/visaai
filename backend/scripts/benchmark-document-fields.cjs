// Actual application parser; stdin avoids sensitive values in process arguments/logs.
const {
  extractionReport,
} = require('../dist/modules/documents/document-rules.js')
let input = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => {
  input += chunk
  if (input.length > 250000) process.exit(1)
})
process.stdin.on('end', () => {
  try {
    const payload = JSON.parse(input)
    if (typeof payload.rawText !== 'string' || payload.rawText.length > 60000)
      throw Error()
    process.stdout.write(
      JSON.stringify(extractionReport(payload.rawText, '').fields),
    )
  } catch {
    process.stderr.write('Invalid benchmark parser input')
    process.exitCode = 1
  }
})
