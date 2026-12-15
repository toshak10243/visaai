import {resumeReview,reviewedExtraction,monthCoverage} from './ocr-reviewed';
import {normalizedCompare} from './document-intelligence.service';
const source={text:'Synthetic original',method:'pdf-text'};
const machine=()=>({education:[{qualification:'Example degree',source}],employment:[{organization:'Example Systems',title:'Engineer',startMonth:'2020-01',endMonth:null,current:true,responsibilities:['Delivered a scheduling tool'],source}],skills:['TypeScript'],projects:['Example tool: served 200 requests'],experienceAsOf:'2026-12-15'});
describe('structured encrypted review contract',()=>{
 it('applies separate nested and list corrections without changing machine/source values',()=>{
  const original=machine();const revised=resumeReview(original,{'employment.0.title':'Senior Engineer','employment.0.responsibilities':['Delivered a scheduling tool','Reviewed releases'],skills:['TypeScript','Python'],projects:['Example tool: served 200 requests']});
  expect(revised.employment[0].title).toBe('Senior Engineer');expect(original.employment[0].title).toBe('Engineer');expect(revised.employment[0].source).toEqual(source);expect(revised.experienceMonths).toBe(83);
 });
 it.each([{'employment.0.source':'forged'},{'employment.9.title':'injected'},{'__proto__.polluted':'yes'},{'employment.0.current':'true'},{'employment.0.startMonth':'2026-13'},{skills:[42]}])('rejects unsafe patch %j',(patch)=>expect(()=>resumeReview(machine(),patch)).toThrow());
 it('rejects reversed dates',()=>expect(()=>resumeReview(machine(),{'employment.0.startMonth':'2025-03','employment.0.endMonth':'2024-01','employment.0.current':false})).toThrow());
 it('retains invalid historical machine candidates for review without counting reversed experience',()=>{
  const original=machine();original.employment[0]={...original.employment[0],startMonth:'2024-06',endMonth:'2024-01',current:false};
  expect(resumeReview(original,{}).experienceMonths).toBeNull();
  expect(resumeReview(original,{'employment.0.endMonth':'2024-12'}).experienceMonths).toBe(7);
 });
 it('unions overlaps, includes completed end months, excludes the current incomplete month and future intervals',()=>{
  expect(monthCoverage([{startMonth:'2024-01',endMonth:'2024-06',current:false},{startMonth:'2024-05',endMonth:'2024-12',current:false}],'2025-02-12')).toBe(12);
  expect(monthCoverage([{startMonth:'2025-02',current:true}],'2025-02-12')).toBe(0);
  expect(monthCoverage([{startMonth:'2026-01',current:true}],'2025-02-12')).toBeNull();
 });
 it('removes obsolete missing findings after correction while preserving original evidence',()=>{
  const data={fields:[{key:'location',normalized:null}],tables:[],findings:[{ruleId:'field.missing',field:'location'}]};
  expect(reviewedExtraction(data,{corrections:{location:'Exampletown, Region'}}).findings).toEqual([]);expect(data.findings).toHaveLength(1);
 });
 it('compares valid national phones using an explicit international reference without suffix matching',()=>{
  expect(normalizedCompare('9876543210','+919876543210','phone')).toBe('NORMALIZED_MATCH');
  expect(normalizedCompare('9876543210','9876543210','phone')).toBe('EXACT_MATCH');
  expect(normalizedCompare('9876543210','919876543210','phone')).toBe('MISMATCH');
  expect(normalizedCompare('9876543211','+919876543210','phone')).toBe('MISMATCH');
 });
});
