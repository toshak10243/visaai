import {reviewedExtraction} from './ocr-reviewed';
const machine=()=>({fields:[{key:'obtainedMarks',origin:'calculated',normalized:'78'}],findings:[],tables:[{tableType:'academic-subjects',maximumBasis:{kind:'PRINTED_ROW_MAXIMUM'},calculation:{scope:'Synthetic subject rows'},rows:[{cells:['101','ENGLISH','061','017','078','SEVENTY EIGHT','B2','100'],source:{text:'Synthetic row',method:'fixture'}}]}]});
describe('saved academic row corrections',()=>{
 it('recalculates corrected evidence while keeping immutable machine data',()=>{
  const original=machine();const effective=reviewedExtraction(original,{tableCorrections:{'0:0:2':'062','0:0:4':'079','0:0:5':'SEVENTY NINE'}});
  expect(effective.tables[0].calculation).toMatchObject({obtained:79,maximum:100,percentage:'79.00'});
  expect(effective.fields[0].normalized).toBe('79');expect(original.fields[0].normalized).toBe('78');
 });
 it('withholds stale aggregates after an invalid correction',()=>{
  const effective=reviewedExtraction(machine(),{tableCorrections:{'0:0:4':'080'}});
  expect(effective.fields[0].normalized).toBeNull();expect(effective.tables[0].calculation.obtained).toBeNull();
  expect(effective.findings.some((f:any)=>f.ruleId==='academic.words')).toBe(true);
 });
 it('never assumes a maximum when the document does not support one',()=>{
  const input=machine();input.tables[0].maximumBasis=null as any;
  const effective=reviewedExtraction(input,{});expect(effective.tables[0].calculation.maximum).toBeNull();expect(effective.tables[0].calculation.percentage).toBeNull();
 });
});
