export const PLANNED_MODULES = {
  'sop-lor': {
    title: 'SOP & LOR',
    description:
      'Separate specialist writing and review workflows will be available in a later phase.',
    phase: 7,
  },
  experts: {
    title: 'Consultants & experts',
    description:
      'Your assigned expert, appointments and guidance will appear here when this student workflow is released.',
    phase: 9,
  },
  'education-loan': {
    title: 'Education loan',
    description:
      'Authorized lender referral and loan assistance are planned. No loan application is submitted here.',
    phase: 12,
  },
  gic: {
    title: 'GIC assistance',
    description:
      'Banking partner guidance will be added where applicable. No account is opened or funds collected here.',
    phase: 12,
  },
  'university-fees': {
    title: 'University fee payments',
    description:
      'Approved fee-payment services and transparent charges will appear here after integration.',
    phase: 12,
  },
  accommodation: {
    title: 'Accommodation',
    description: 'Verified accommodation services and partner support are planned.',
    phase: 13,
  },
  'international-sim': {
    title: 'International SIM',
    description: 'Partner plans and activation assistance will be available after provider setup.',
    phase: 13,
  },
  'academic-support': {
    title: 'Academic support',
    description:
      'Mentoring, study planning and limited guidance sessions are planned. Session allowances are not finalized.',
    phase: 14,
  },
  'career-support': {
    title: 'Career support',
    description:
      'Career guidance and opportunity assistance are planned. Employment is not guaranteed.',
    phase: 14,
  },
  support: {
    title: 'Help & support',
    description:
      'The support channel is being configured. For account access, use Account security or password recovery.',
    phase: 2,
  },
} as const
