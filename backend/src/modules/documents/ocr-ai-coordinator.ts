import { OcrAiBudget, AiBudgetPolicy, usdUnits } from './ocr-ai-budget';
export type ApprovedOcrPricing = {
  version: string;
  model: string;
  inputUsdPerMillion: string;
  outputUsdPerMillion: string;
  maximumInputTokens: number;
  maximumOutputTokens: number;
};
const formatUnits = (value: bigint) =>
  `${value / 100000000n}.${String(value % 100000000n).padStart(8, '0')}`;
export function providerCost(
  inputTokens: number,
  outputTokens: number,
  pricing: ApprovedOcrPricing,
) {
  for (const value of [
    inputTokens,
    outputTokens,
    pricing.maximumInputTokens,
    pricing.maximumOutputTokens,
  ])
    if (!Number.isSafeInteger(value) || value < 0 || value > 1000000)
      throw Error('Bounded measured token counts required');
  if (
    inputTokens > pricing.maximumInputTokens ||
    outputTokens > pricing.maximumOutputTokens
  )
    throw Error(
      'Provider usage exceeds approved reservation ceiling; operator reconciliation required',
    );
  return formatUnits(
    (BigInt(inputTokens) * usdUnits(pricing.inputUsdPerMillion) +
      BigInt(outputTokens) * usdUnits(pricing.outputUsdPerMillion) +
      999999n) /
      1000000n,
  );
}
/** Admission and evidence boundary. Controlled fixtures remain isolated; live use
 * requires the application gate plus persistent consent and budget reservation.
 */
export class OcrAiCoordinator {
  constructor(
    private budget: OcrAiBudget,
    private controlledFixture = false,
    private liveGate?: () => Promise<void>,
  ) {}
  async execute(
    input: {
      owner: string;
      documentId: string;
      requestKey: string;
      provider: 'openai' | 'gemini';
      consentReference: string;
      necessaryText: string;
      allowedFields: string[];
      imageEvidence?: {
        sha256: string;
        page: number;
        bbox: number[][];
        allowedFields: string[];
      };
    },
    policy: AiBudgetPolicy,
    pricing: ApprovedOcrPricing,
    transport: (permit: {
      reservationId: string;
      model: string;
      maximumOutputTokens: number;
      signal: AbortSignal;
    }) => Promise<{
      fields: { key: string; original: string; quote: string }[];
      inputTokens: number;
      outputTokens: number;
    }>,
  ) {
    if (
      (!this.controlledFixture || process.env.NODE_ENV === 'production') &&
      !this.liveGate
    )
      throw Error(
        'External OCR dispatch disabled; reviewed live orchestration not authorized',
      );
    if (this.liveGate) await this.liveGate();
    if (
      input.imageEvidence &&
      (!/^[a-f0-9]{64}$/.test(input.imageEvidence.sha256) ||
        input.imageEvidence.page !== 1 ||
        !input.imageEvidence.allowedFields.length ||
        input.imageEvidence.allowedFields.some(
          (key) => !input.allowedFields.includes(key),
        ) ||
        input.imageEvidence.bbox.length !== 4 ||
        input.imageEvidence.bbox.some(
          (point) =>
            point.length !== 2 ||
            point.some((value) => !Number.isFinite(value) || value < 0),
        ))
    )
      throw Error('Server-derived bounded image evidence required');
    if (
      input.necessaryText.length > 12000 ||
      !input.allowedFields.length ||
      input.allowedFields.length > 40 ||
      new Set(input.allowedFields).size !== input.allowedFields.length
    )
      throw Error('Minimized explicit extraction request required');
    const maximumUsd = providerCost(
      pricing.maximumInputTokens,
      pricing.maximumOutputTokens,
      pricing,
    );
    const reservation = await this.budget.reserve(
      {
        ...input,
        model: pricing.model,
        maximumUsd,
        pricingVersion: pricing.version,
      },
      policy,
    );
    if (reservation.reused)
      return {
        reservationId: reservation.id,
        status: reservation.status,
        reused: true,
      };
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      if (this.liveGate) await this.liveGate();
      // One bounded physical attempt. Ambiguous errors retain full reservation; retries need new admissions.
      const controller = new AbortController(),
        signal = controller.signal;
      timeout = setTimeout(() => controller.abort(), 15000);
      const response = await Promise.race([
        transport({
          reservationId: reservation.id,
          model: pricing.model,
          maximumOutputTokens: pricing.maximumOutputTokens,
          signal,
        }),
        new Promise<never>((_, reject) =>
          signal.addEventListener(
            'abort',
            () => reject(Error('Provider timeout')),
            { once: true },
          ),
        ),
      ]);
      if (signal.aborted) throw Error('Provider timed out');
      if (!Array.isArray(response.fields) || response.fields.length > 40)
        throw Error('Invalid extraction contract');
      const seen = new Set<string>();
      for (const field of response.fields) {
        if (
          Object.keys(field).some(
            (k) => !['key', 'original', 'quote'].includes(k),
          ) ||
          !input.allowedFields.includes(field.key) ||
          seen.has(field.key) ||
          typeof field.original !== 'string' ||
          !field.original ||
          field.original.length > 2000 ||
          typeof field.quote !== 'string' ||
          field.quote.length > 2000 ||
          !field.quote.includes(field.original) ||
          (!input.necessaryText.includes(field.quote) &&
            !input.imageEvidence?.allowedFields.includes(field.key))
        )
          throw Error('Unsubstantiated provider extraction');
        seen.add(field.key);
      }
      const actualUsd = providerCost(
        response.inputTokens,
        response.outputTokens,
        pricing,
      );
      await this.budget.finish(reservation.id, 'SUCCEEDED', actualUsd);
      return {
        reservationId: reservation.id,
        status: 'SUCCEEDED',
        fields: response.fields.map((field) => ({
          ...field,
          evidence: input.necessaryText.includes(field.quote)
            ? 'TEXT_BOUND'
            : 'IMAGE_REVIEW_REQUIRED',
          imageReference: input.necessaryText.includes(field.quote)
            ? null
            : input.imageEvidence,
        })),
        actualUsd,
        reviewRequired: true,
      };
    } catch (error) {
      await this.budget.finish(reservation.id, 'UNCERTAIN');
      const reason =
        error instanceof Error &&
        /^Provider refused or unavailable:(HTTP_\d{3}|THINKING_CONFIGURATION|SCHEMA_CONFIGURATION[A-Z_]*)$/.test(
          error.message,
        )
          ? error.message.split(':')[1]
          : 'TRANSPORT_OR_VALIDATION';
      throw Error(
        'External OCR unavailable; reservation held for reconciliation, local review remains available (' +
          reason +
          ')',
      );
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }
}
