// Single source of truth for what a student pays DigiAbroad on each route.
// The browser never sends an amount; the server reads it from here.
export type StudyRoute = 'partner' | 'own'

export const ROUTE_FEES: Record<
  StudyRoute,
  { serviceFeeInr: number; visaFeeInr: number; applications: number }
> = {
  // The partner university pays DigiAbroad, so the student pays no service fee.
  partner: { serviceFeeInr: 0, visaFeeInr: 0, applications: 5 },
  // Application pack (SOP and LOR included) and the visa service fee.
  own: { serviceFeeInr: 2999, visaFeeInr: 40000, applications: 5 },
}
// The ₹499 document check is not listed: the owner's document both charges it
// and calls it free. Do not add it until the owner decides.
