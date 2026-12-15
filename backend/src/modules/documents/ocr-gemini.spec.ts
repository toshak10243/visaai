import { geminiExtract } from './ocr-gemini';
describe('Gemini minimized transport', () => {
  const original = global.fetch;
  afterEach(() => {
    global.fetch = original;
    delete process.env.LOCAL_OCR_ACCEPTANCE;
  });
  const input = {
    key: 'fixture-private',
    model: 'specimen-model',
    text: 'Name: SPECIMEN',
    allowed: ['fullName'],
    signal: new AbortController().signal,
    maximumOutputTokens: 1500,
  };
  it('rejects generation before transport in local acceptance mode', async () => {
    process.env.LOCAL_OCR_ACCEPTANCE = 'true';
    global.fetch = jest.fn();
    await expect(geminiExtract(input)).rejects.toThrow('disabled');
    expect(global.fetch).not.toHaveBeenCalled();
  });
  it('counts all output including thinking and never enables tools', async () => {
    global.fetch = jest.fn(async (_url, init: any) => {
      const body = JSON.parse(init.body);
      expect(body.tools).toBeUndefined();
      expect(body.generationConfig.maxOutputTokens).toBe(1500);
      return new Response(
        JSON.stringify({
          modelVersion: 'specimen-model',
          candidates: [
            {
              finishReason: 'STOP',
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      fields: [
                        {
                          key: 'fullName',
                          original: 'SPECIMEN',
                          quote: 'Name: SPECIMEN',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
          usageMetadata: {
            promptTokenCount: 100,
            candidatesTokenCount: 20,
            totalTokenCount: 130,
          },
        }),
      );
    }) as any;
    const result = await geminiExtract(input);
    expect(result.outputTokens).toBe(30);
    expect(result.inputTokens).toBe(100);
  });
  it('rejects unknown usage instead of recording zero spend', async () => {
    global.fetch = jest.fn(
      async () =>
        new Response(
          JSON.stringify({
            modelVersion: 'specimen-model',
            candidates: [
              {
                finishReason: 'STOP',
                content: { parts: [{ text: '{"fields":[]}' }] },
              },
            ],
          }),
        ),
    ) as any;
    await expect(geminiExtract(input)).rejects.toThrow('usage');
  });
  it('does not retry quota errors or return raw provider errors', async () => {
    global.fetch = jest.fn(
      async () => new Response('private provider details', { status: 429 }),
    ) as any;
    await expect(geminiExtract(input)).rejects.toThrow('Provider refused');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
