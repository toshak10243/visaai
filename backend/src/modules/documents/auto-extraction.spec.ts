import { DocumentIntelligenceService } from './document-intelligence.service';

describe('explicit post-scan local extraction requests',()=>{
  it('dispatches only the selected clean version through ordinary enqueue guards',async()=>{
    const query=jest.fn().mockResolvedValueOnce([{id:'version',document_id:'doc',owner_id:'owner'}]).mockResolvedValue([]);
    const service=new DocumentIntelligenceService({query} as any,{} as any);
    const enqueue=jest.spyOn(service,'enqueue').mockResolvedValue({id:'job'});
    await service.dispatchAutoRequests();
    expect(enqueue).toHaveBeenCalledWith('owner','doc',false,'auto','version');
    const sql=query.mock.calls[0][0];
    for(const guard of ["processing_status='AUTO_REQUESTED'","state='READY'","scan_result='clean'",'d."currentVersionId"=v.id','u."isActive"=true'])expect(sql).toContain(guard);
  });
  it('does not spin, alter history or bypass a failed quota/version/review guard',async()=>{
    const query=jest.fn().mockResolvedValueOnce([{id:'version',document_id:'doc',owner_id:'owner'}]).mockResolvedValue([]);
    const service=new DocumentIntelligenceService({query} as any,{} as any);
    jest.spyOn(service,'enqueue').mockRejectedValue(new Error('Private restriction'));
    await service.dispatchAutoRequests();
    expect(query.mock.calls[1][0]).toContain("processing_status='AUTO_BLOCKED'");
    expect(query.mock.calls[1][0]).toContain("processing_status='AUTO_REQUESTED'");
    expect(query.mock.calls[1][1]).toEqual(['version']);
  });
});
