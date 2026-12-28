// Services a student can ask for. The last four are the help after admission (phase P6).
export const SERVICES = [
  'visa', 'loan', 'forex', 'ielts',
  'accommodation', 'predeparture', 'academic', 'job',
] as const
export type Service = (typeof SERVICES)[number]

const names: Record<Service, string> = {
  visa: 'visa filing',
  loan: 'education loans',
  forex: 'forex and fee transfer',
  ielts: 'IELTS or PTE preparation',
  accommodation: 'accommodation help',
  predeparture: 'pre-departure and arrival help',
  academic: 'academic support',
  job: 'job help',
}

export const consentText = (service: Service) =>
  `I agree that DigiAbroad may share my name, email, phone number and the details of this request with the partner or tutor who provides ${names[service]}, so that they can contact me.`
