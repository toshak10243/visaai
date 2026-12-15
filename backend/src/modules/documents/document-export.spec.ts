import { DocumentsService } from './documents.service';
import { renderDocumentReport } from './document-report';
import { hasStructuredExtraction } from './extraction-usability';
import { DocumentIntelligenceService } from './document-intelligence.service';

describe('version-bound encrypted preparation export', () => {
  it('does not treat missing field placeholders or empty resume containers as usable',()=>{
    expect(hasStructuredExtraction({fields:[{original:null,normalized:null}],resume:{education:[],skills:[]},tables:[]})).toBe(false);
    expect(hasStructuredExtraction({fields:[{normalized:'Printed text'}]})).toBe(true);
  });
  it('rejects explicit confirmation of raw-text-only results before any database write',async()=>{
    const service = new DocumentIntelligenceService({} as any,{} as any);
    jest.spyOn(service,'result').mockResolvedValue({data:{rawText:'Unclassified text',fields:[],tables:[]}} as any);
    await expect(service.review({id:'owner'} as any,'doc','result',{revision:0,action:'STUDENT_CONFIRMED',corrections:{}})).rejects.toThrow('No structured extraction');
  });
  function fixture(overrides: Record<string, unknown> = {}, dataOverrides: Record<string, unknown> = {}) {
    const data = {schemaVersion:'ocr-v2',rawText:'Synthetic extracted text',pages:[{number:1,text:'Synthetic extracted text'}],fields:[{key:'fullName',normalized:'Synthetic Example'}],resume:{education:[{qualification:'Example degree'}]},tables:[],...dataOverrides};
    const row = {id:'result',version_id:'version',state:'READY',scan_result:'clean',payload:Buffer.from(JSON.stringify(data)),...overrides};
    const doc = {id:'doc',userId:'owner',currentVersionId:'version',verificationReport:{intelligenceSchema:'ocr-v2',intelligenceResultId:'result'},title:'Synthetic',documentType:'resume'};
    const manager:any = {getRepository:()=>({findOne:async()=>doc,find:async()=>[],save:async()=>({})}),query:jest.fn(async(sql:string)=>sql.includes('document_extraction_results')?[row]:[])};
    const service = new DocumentsService({manager:{transaction:(fn:any)=>fn(manager)}} as any,{decrypt:(b:Buffer)=>b} as any,{} as any);
    return {service,data,manager};
  }
  it('exports the actual v2 payload including nested records, not empty legacy slots',async()=>{
    const {service,data,manager}=fixture();
    const report:any=await service.exportReport('owner','doc');
    expect(report.reportVersion).toBe('document-preparation-v2');
    expect(report.ocr).toEqual(data);
    expect(renderDocumentReport(report)).toContain('Example degree');
    expect(manager.query.mock.calls[0][1]).toEqual(['result','doc','owner','version']);
  });
  it.each([{state:'REJECTED'},{scan_result:'infected'},{deleted_at:new Date()}])('rejects unavailable security source %j',async(overrides)=>{
    await expect(fixture(overrides).service.exportReport('owner','doc')).rejects.toThrow('security-approved');
  });
  it('rejects an empty payload instead of producing an empty successful report',async()=>{
    await expect(fixture({}, {rawText:'',pages:[]}).service.exportReport('owner','doc')).rejects.toThrow('No usable extraction');
  });
});
