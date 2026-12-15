/** Future authorized issuer transport boundary. OCR/reviewer decisions never implement this contract. */
export type IssuerVerificationRequest = {
  documentVersionId: string;
  ownerId: string;
  consentReference: string;
  issuer: 'academic' | 'english-test' | 'university' | 'financial';
  purpose: 'owner-requested-document-verification';
};
export type IssuerVerificationResult = {
  status:
    | 'NOT_CONFIGURED'
    | 'NOT_PERFORMED'
    | 'VERIFIED_BY_ISSUER'
    | 'ISSUER_MISMATCH'
    | 'UNAVAILABLE';
  provider: string | null;
  checkedAt: string | null;
  // Evidence is a separately encrypted receipt reference, never a raw identity/financial payload.
  receiptReference: string | null;
  documentVersionId: string;
};
export interface IssuerVerificationAdapter {
  verify(
    request: IssuerVerificationRequest,
    signal: AbortSignal,
  ): Promise<IssuerVerificationResult>;
}
/** Fail closed until institutional access, terms, consent and transport are approved. No network calls. */
export class UnconfiguredIssuerVerification implements IssuerVerificationAdapter {
  async verify(
    request: IssuerVerificationRequest,
    _signal: AbortSignal,
  ): Promise<IssuerVerificationResult> {
    return {
      status: 'NOT_CONFIGURED',
      provider: null,
      checkedAt: null,
      receiptReference: null,
      documentVersionId: request.documentVersionId,
    };
  }
}
