import { BadRequestException } from '@nestjs/common';
import { recalculateAcademic } from './academic-reviewed';

const recordFields = new Set(['organization','title','qualification','specialization','gradeText','location','startMonth','endMonth','startYear','endYear','current','responsibilities']);
const lists = new Set(['skills','projects','certifications','awards','languages','professionalLinks']);
export function resumeReview(machine: any, patches: Record<string, unknown> = {}) {
  if (!patches || typeof patches !== 'object' || Array.isArray(patches) || Object.keys(patches).length > 300)
    throw new BadRequestException('Invalid structured corrections');
  if (!machine) {
    if (Object.keys(patches).length) throw new BadRequestException('No resume source');
    return null;
  }
  const result = structuredClone(machine);
  for (const [path,value] of Object.entries(patches)) {
    const match = /^(education|employment)\.(0|[1-9]\d?)\.([A-Za-z]+)$/.exec(path);
    const field = match?.[3] || path;
    if (!(match ? recordFields.has(field) && result[match[1]]?.[Number(match[2])] : lists.has(path)))
      throw new BadRequestException('Unsupported structured correction path');
    if (lists.has(field) || field === 'responsibilities') {
      const limit = field === 'skills' ? 100 : field === 'professionalLinks' ? 20 : 40;
      if (!Array.isArray(value) || value.length > limit || value.some(v=>typeof v !== 'string' || v.length > 1000 || !v.trim()))
        throw new BadRequestException('Invalid structured list');
    } else if (field === 'current') {
      if (typeof value !== 'boolean') throw new BadRequestException('Invalid current employment flag');
    } else if (field === 'startYear' || field === 'endYear') {
      if (value !== null && (!Number.isInteger(value) || Number(value) < 1900 || Number(value) > 2100)) throw new BadRequestException('Invalid printed year');
    } else {
      if (value !== null && (typeof value !== 'string' || value.length > 1000)) throw new BadRequestException('Invalid structured text');
      if (field.endsWith('Month') && value !== null && !/^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(String(value))) throw new BadRequestException('Use YYYY-MM for printed month dates');
    }
    if (match) result[match[1]][Number(match[2])][field] = structuredClone(value);
    else result[path] = structuredClone(value);
  }
  for (const [section,records] of Object.entries({education:result.education || [],employment:result.employment || []}) as [string,any[]][]) {
    for (const [index,record] of records.entries()) {
      const changed = (field: string)=>Object.hasOwn(patches,`${section}.${index}.${field}`);
      const changedInterval = ['startMonth','endMonth','startYear','endYear','current'].some(changed);
      if (changed('startMonth') || changed('endMonth')) {
        if (record.startMonth) record.startYear = Number(record.startMonth.slice(0,4));
        if (record.endMonth) record.endYear = Number(record.endMonth.slice(0,4));
        record.datePrecision = record.startMonth ? 'month' : record.startYear ? 'year' : 'unknown';
      }
      if ((changed('startYear') && record.startMonth && record.startYear !== Number(record.startMonth.slice(0,4))) ||
          (changed('endYear') && record.endMonth && record.endYear !== Number(record.endMonth.slice(0,4))))
        throw new BadRequestException('Printed year conflicts with the month date');
      if (changedInterval && record.startMonth && record.endMonth && record.endMonth < record.startMonth)
        throw new BadRequestException('End month precedes start month');
      if (changedInterval && record.startYear && record.endYear && record.endYear < record.startYear)
        throw new BadRequestException('End year precedes start year');
      if (record.current && record.endMonth && (changed('current') || changed('endMonth')))
        throw new BadRequestException('Current employment must not have an end month');
    }
  }
  result.experienceMonths = monthCoverage(result.employment || [],result.experienceAsOf);
  return result;
}

export function monthCoverage(records: any[], asOf: string): number | null {
  if(typeof asOf !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(asOf)) return null;
  const serial=(value: string)=>Number(value.slice(0,4))*12+Number(value.slice(5,7))-1;
  const cutoff=serial(asOf);
  const intervals=records.filter(r=>r.startMonth && (r.endMonth || r.current)).map(r=>[
    serial(r.startMonth),Math.min(cutoff,r.current ? cutoff : serial(r.endMonth)+1),
  ]).filter(([a,b])=>a<=b && a<=cutoff).sort((a,b)=>a[0]-b[0]);
  const merged:number[][]=[];
  for(const [a,b] of intervals) {
    const prior=merged.at(-1);
    if(prior && a<=prior[1]) prior[1]=Math.max(prior[1],b);
    else merged.push([a,b]);
  }
  return merged.length ? merged.reduce((sum,[a,b])=>sum+b-a,0) : null;
}

export function reviewedExtraction(data: any, review: any) {
  const effective=structuredClone(data);
  effective.fields=effective.fields.map((field: any)=>Object.hasOwn(review.corrections || {},field.key) ? {...field,normalized:review.corrections[field.key],reviewed:true} : field);
  effective.resume=resumeReview(data.resume,review.resumeCorrections || {});
  const values = new Map(effective.fields.map((f: any)=>[f.key,f.normalized]));
  effective.findings=(effective.findings || []).filter((f: any)=>!(f.ruleId==='field.missing' && values.get(f.field)));
  for(const [path,value] of Object.entries(review.tableCorrections || {})) {
    const [table,row,cell]=path.split(':').map(Number);
    if(effective.tables[table]?.rows[row]?.cells[cell] !== undefined) effective.tables[table].rows[row].cells[cell]=value;
  }
  return recalculateAcademic(effective);
}
