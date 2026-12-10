import { transitions, validateOffer } from './programme-application.service';
import { RecordOfferDto } from './programme-application.dto';
const offer = {
  type: 'conditional',
  conditions: ['Synthetic condition'],
} as RecordOfferDto;
describe('manual application state machine', () => {
  it('requires submission before recording a decision', () => {
    expect(transitions.preparing).not.toContain('rejected');
    expect(transitions.preparing).not.toContain('offer_received');
    expect(transitions.preparing).toContain('submitted');
  });
  it.each(['withdrawn', 'rejected'] as const)('keeps %s terminal', (status) =>
    expect(transitions[status]).toHaveLength(0),
  );
  it('supports additional-document resubmission', () => {
    expect(transitions.submitted).toContain('additional_documents_required');
    expect(transitions.additional_documents_required).toContain('submitted');
  });
  it('does not represent university acceptance or visa approval as a tracking state', () => {
    expect(Object.keys(transitions)).not.toContain('approved');
    expect(Object.keys(transitions)).not.toContain('accepted');
  });
  it('requires conditions for a conditional offer', () =>
    expect(() => validateOffer({ ...offer, conditions: [] })).toThrow(
      'must list',
    ));
  it('does not discard outstanding conditions on an unconditional label', () =>
    expect(() => validateOffer({ ...offer, type: 'unconditional' })).toThrow(
      'Use conditional',
    ));
  it('rejects blank conditions', () =>
    expect(() => validateOffer({ ...offer, conditions: ['   '] })).toThrow(
      'blank',
    ));
  it('allows an explicitly unconditional offer with no conditions', () =>
    expect(() =>
      validateOffer({ ...offer, type: 'unconditional', conditions: [] }),
    ).not.toThrow());
});
