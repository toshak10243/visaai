import { DataSource } from 'typeorm';
import { randomUUID } from 'crypto';
import { VisaService } from './visa.service';
import { PrivateFileSecurity } from '../documents/private-file-security';
import { DocumentIntelligenceService } from '../documents/document-intelligence.service';
import { VisaDraft } from './visa.model';
describe('visa evidence boundary', () => {
  function fixture(state = 'READY', confirmed = true, type = 'financial') {
    const owner = randomUUID(),
      documentId = randomUUID(),
      versionId = randomUUID(),
      resultId = randomUUID();
    const query = jest
      .fn()
      .mockResolvedValue([
        {
          id: documentId,
          currentVersionId: versionId,
          verificationReport: { intelligenceResultId: resultId },
          state,
          scan_result: 'clean',
        },
      ]);
    const result = jest.fn().mockResolvedValue({
      currentVersion: true,
      revision: 2,
      reviewStatus: confirmed ? 'STUDENT_CONFIRMED' : 'DRAFT',
      confirmedData: confirmed
        ? {
            selectedType: type,
            fields: [
              { key: 'currency', normalized: 'CAD' },
              { key: 'closingBalance', normalized: '100' },
              { key: 'accountNumber', normalized: 'DO NOT EXPORT' },
            ],
          }
        : null,
    });
    const service = new VisaService(
      { query } as unknown as DataSource,
      {} as PrivateFileSecurity,
      { result } as unknown as DocumentIntelligenceService,
    );
    const d: VisaDraft = {
      step: 0,
      facts: {},
      costs: { currency: 'CAD' },
      funds: [],
      sponsors: [],
      evidence: [{ kind: 'financial', documentId, versionId, resultId }],
    };
    return { service, query, result, d, owner };
  }
  it.each(['QUARANTINED', 'REJECTED', 'DELETED', 'SCAN_FAILED'])(
    'never consumes %s evidence',
    async (state) => {
      const f = fixture(state);
      await expect((f.service as any).evidence(f.owner, f.d)).rejects.toThrow();
      expect(f.result).not.toHaveBeenCalled();
    },
  );
  it('rejects foreign or missing current source before OCR access', async () => {
    const f = fixture();
    f.query.mockResolvedValue([]);
    await expect((f.service as any).evidence(f.owner, f.d)).rejects.toThrow();
    expect(f.result).not.toHaveBeenCalled();
  });
  it('does not import unconfirmed machine candidates', async () => {
    const f = fixture('READY', false);
    const [e] = await (f.service as any).evidence(f.owner, f.d);
    expect(e.status).toBe('awaiting_review');
    expect(e.fields).toEqual([]);
  });
  it('retains minimal confirmed financial values without financial identifiers', async () => {
    const f = fixture();
    const [e] = await (f.service as any).evidence(f.owner, f.d);
    expect(e.status).toBe('student_confirmed');
    expect(e.reviewRevision).toBe(2);
    expect(e.fields.map((x) => x.key)).toEqual(['currency', 'closingBalance']);
    expect(JSON.stringify(e)).not.toContain('DO NOT EXPORT');
  });
  it('does not treat confirmed resume data as financial evidence', async () => {
    const f = fixture('READY', true, 'resume');
    const [e] = await (f.service as any).evidence(f.owner, f.d);
    expect(e.status).toBe('awaiting_review');
  });
  it('rejects a superseded version before reading extraction', async () => {
    const f = fixture();
    f.d.evidence[0].versionId = randomUUID();
    await expect((f.service as any).evidence(f.owner, f.d)).rejects.toThrow();
    expect(f.result).not.toHaveBeenCalled();
  });
});
