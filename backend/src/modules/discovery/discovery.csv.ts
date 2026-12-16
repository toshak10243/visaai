import { BadRequestException } from '@nestjs/common';

// A lossless CSV transport: nested admission rules remain JSON, never guessed columns.
// No filesystem, network access, spreadsheet execution or formula evaluation.
export function parseCatalogueCsv(input: string): unknown[] {
  if (typeof input !== 'string' || Buffer.byteLength(input, 'utf8') > 1_000_000)
    throw new BadRequestException('CSV must be at most 1 MB');
  const rows: string[][] = [];
  let row: string[] = [],
    value = '',
    quoted = false,
    closed = false;
  const cell = () => {
    row.push(value);
    value = '';
    closed = false;
  };
  const line = () => {
    cell();
    if (row.some((v) => v.length)) rows.push(row);
    row = [];
  };
  const text = input.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        value += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else value += c;
    } else if (c === '"' && !value && !closed) quoted = true;
    else if (c === ',') cell();
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      line();
    } else if (closed || c === '"')
      throw new BadRequestException('Malformed CSV quoting');
    else value += c;
    if (rows.length > 101 || row.length > 1)
      throw new BadRequestException(
        'Use one record_json column, at most 100 records',
      );
  }
  if (quoted) throw new BadRequestException('Unclosed CSV quote');
  if (value || row.length || closed) line();
  if (
    rows.length < 2 ||
    rows.length > 101 ||
    rows[0].length !== 1 ||
    rows[0][0] !== 'record_json'
  )
    throw new BadRequestException(
      'CSV header must be record_json, followed by 1–100 JSON records',
    );
  return rows.slice(1).map((r, i) => {
    if (r.length !== 1)
      throw new BadRequestException(`CSV row ${i + 2} must have one column`);
    try {
      return JSON.parse(r[0]) as unknown;
    } catch {
      throw new BadRequestException(`Invalid JSON in CSV row ${i + 2}`);
    }
  });
}
