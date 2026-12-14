import { usdUnits } from './ocr-ai-budget';
import { providerCost } from './ocr-ai-coordinator';
describe('external OCR fixed-precision budget amounts', () => {
  it('uses exact eight-decimal integer units without floating point', () => {
    expect(usdUnits('0.00000001')).toBe(1n);
    expect(usdUnits('12.34567890')).toBe(1234567890n);
    expect(usdUnits('0.1') + usdUnits('0.2')).toBe(usdUnits('0.3'));
  });
  it('rejects ambiguous, negative and overprecision amounts', () => {
    for (const value of [
      '-1',
      'NaN',
      'Infinity',
      '1e3',
      '0.000000001',
      '1,000.00',
      '100000000',
    ])
      expect(() => usdUnits(value)).toThrow();
  });
  it('prices measured tokens exactly and enforces the reserved ceiling', () => {
    const price = {
      version: 'fixture-not-live',
      model: 'fixture',
      inputUsdPerMillion: '0.1',
      outputUsdPerMillion: '0.2',
      maximumInputTokens: 1000,
      maximumOutputTokens: 1000,
    };
    expect(providerCost(100, 100, price)).toBe('0.00003000');
    expect(() => providerCost(1001, 0, price)).toThrow();
  });
});
