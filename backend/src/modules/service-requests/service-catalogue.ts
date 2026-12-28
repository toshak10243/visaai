// Services a student can ask for. Phase P6 adds entries here; the screens follow.
export const SERVICES = ['visa', 'loan', 'forex'] as const
export type Service = (typeof SERVICES)[number]

export const consentText = (service: Service) =>
  `I agree that DigiAbroad may share my name, email, phone number and the details of this request with a ${service} partner so that they can contact me.`
