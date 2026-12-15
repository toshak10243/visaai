import { OcrAiCoordinator } from './ocr-ai-coordinator';
describe('provider evidence and admission boundary', () => {
  const input = {
    owner: 'fixture-owner',
    documentId: 'fixture-document',
    requestKey: 'fixture-request',
    provider: 'gemini' as const,
    consentReference: 'fixture-consent',
    necessaryText: 'Name: Local Specimen',
    allowedFields: ['fullName'],
  };
  const policy = {
    dailyUsd: '1',
    monthlyUsd: '1',
    userDailyUsd: '1',
    userMonthlyUsd: '1',
    dailyRequests: 2,
    userDailyRequests: 2,
    documentRequests: 2,
  };
  const pricing = {
    version: 'fixture',
    model: 'fixture-model',
    inputUsdPerMillion: '0.30',
    outputUsdPerMillion: '2.50',
    maximumInputTokens: 100,
    maximumOutputTokens: 100,
  };
  const imageEvidence = {
    sha256: 'a'.repeat(64),
    page: 1,
    bbox: [
      [1, 1],
      [100, 1],
      [100, 50],
      [1, 50],
    ],
    allowedFields: ['fullName'],
  };
  function setup() {
    const budget = {
      reserve: jest.fn(async () => ({
        id: 'fixture-reservation',
        reused: false,
        status: 'RESERVED',
      })),
      finish: jest.fn(async () => ({ status: 'SUCCEEDED' })),
    };
    return { budget, coordinator: new OcrAiCoordinator(budget as any, true) };
  }
  it('requires printed transcript evidence without an authorized crop', async () => {
    const { budget, coordinator } = setup();
    await expect(
      coordinator.execute(input, policy, pricing, async () => ({
        fields: [
          {
            key: 'fullName',
            original: 'Other Specimen',
            quote: 'Name: Other Specimen',
          },
        ],
        inputTokens: 10,
        outputTokens: 10,
      })),
    ).rejects.toThrow('reservation held');
    expect(budget.finish).toHaveBeenCalledWith(
      'fixture-reservation',
      'UNCERTAIN',
    );
  });
  it('labels crop-only candidates unconfirmed instead of treating the quote as verified text', async () => {
    const { coordinator } = setup();
    const result = await coordinator.execute(
      { ...input, imageEvidence },
      policy,
      pricing,
      async () => ({
        fields: [
          {
            key: 'fullName',
            original: 'Other Specimen',
            quote: 'Name: Other Specimen',
          },
        ],
        inputTokens: 10,
        outputTokens: 10,
      }),
    );
    expect(result.fields?.[0].evidence).toBe('IMAGE_REVIEW_REQUIRED');
    expect(result.reviewRequired).toBe(true);
    expect(result.fields?.[0].imageReference?.sha256).toBe(
      imageEvidence.sha256,
    );
  });
  it('does not expand the requested allowlist for image suggestions', async () => {
    const { coordinator } = setup();
    await expect(
      coordinator.execute(
        { ...input, imageEvidence },
        policy,
        pricing,
        async () => ({
          fields: [
            { key: 'passportNumber', original: 'invented', quote: 'invented' },
          ],
          inputTokens: 10,
          outputTokens: 10,
        }),
      ),
    ).rejects.toThrow('reservation held');
  });
  it('rejects invalid geometry before reservation', async () => {
    const { budget, coordinator } = setup();
    await expect(
      coordinator.execute(
        {
          ...input,
          imageEvidence: {
            ...imageEvidence,
            bbox: [
              [-1, 1],
              [100, 1],
              [100, 50],
              [1, 50],
            ],
          },
        },
        policy,
        pricing,
        jest.fn(),
      ),
    ).rejects.toThrow('bounded image');
    expect(budget.reserve).not.toHaveBeenCalled();
  });
  it('retains text-bound provenance for corroborated candidates', async () => {
    const { coordinator } = setup();
    const result = await coordinator.execute(
      input,
      policy,
      pricing,
      async () => ({
        fields: [
          {
            key: 'fullName',
            original: 'Local Specimen',
            quote: 'Name: Local Specimen',
          },
        ],
        inputTokens: 10,
        outputTokens: 10,
      }),
    );
    expect(result.fields?.[0].evidence).toBe('TEXT_BOUND');
    expect(result.fields?.[0].imageReference).toBeNull();
  });
  it('checks the administrative gate before admission', async () => {
    const { budget } = setup();
    const coordinator = new OcrAiCoordinator(budget as any, false, async () => {
      throw Error('disabled');
    });
    await expect(
      coordinator.execute(input, policy, pricing, jest.fn()),
    ).rejects.toThrow('disabled');
    expect(budget.reserve).not.toHaveBeenCalled();
  });
  it('does not redispatch a reused reservation', async () => {
    const { budget, coordinator } = setup();
    budget.reserve.mockResolvedValue({
      id: 'fixture-reservation',
      reused: true,
      status: 'SUCCEEDED',
    });
    const transport = jest.fn();
    await coordinator.execute(input, policy, pricing, transport);
    expect(transport).not.toHaveBeenCalled();
  });
});
