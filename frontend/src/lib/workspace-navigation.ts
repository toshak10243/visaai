export type WorkspaceLink = { href: string; label: string; path: string }
export type WorkspaceGroup = { label: string; items: WorkspaceLink[] }
const icons = {
  home: 'M3 10l9-7 9 7v10H3z M9 20v-7h6v7',
  profile: 'M16 7a4 4 0 11-8 0 4 4 0 018 0z M4 21v-2a8 8 0 0116 0v2',
  document: 'M14 3H5v18h14V8z M14 3v5h5 M8 12h8 M8 16h6',
  check: 'M9 6h11 M9 12h11 M9 18h11 M3 5l1 1 2-2 M3 11l1 1 2-2',
  settings: 'M4 7h16 M4 17h16 M9 4v6 M15 14v6',
  money: 'M3 6h18v13H3z M3 10h18 M7 15h4',
  school: 'M2 9l10-6 10 6-10 6z M6 12v6c4 3 8 3 12 0v-6',
  mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3 M5 10v2a7 7 0 0014 0v-2 M12 19v3 M8 22h8',
  bell: 'M5 17h14l-2-3V9a5 5 0 00-10 0v5z M10 21h4',
}
const link = (href: string, label: string, path: keyof typeof icons): WorkspaceLink => ({
  href,
  label,
  path: icons[path],
})
export function workspaceGroups(role?: string): WorkspaceGroup[] {
  const staff = role === 'admin' || role === 'consultant'
  if (staff)
    return [
      {
        label: 'Review workspace',
        items: [
          link('/dashboard', 'Overview', 'home'),
          link('/leads', 'Leads & enquiries', 'bell'),
          link('/service-requests', 'Student requests', 'check'),
          link('/scholarships', 'Scholarships', 'school'),
          link('/reviews', 'Document reviews', 'check'),
          link('/sop-lor', 'SOP, LOR & CV reviews', 'document'),
          link(
            '/consultants',
            role === 'admin' ? 'Students & assignments' : 'Assigned students',
            'profile'
          ),
          link('/universities', role === 'admin' ? 'University catalogue' : 'Programme discovery', 'school'),
          link('/eligibility/rules', 'Admission requirements', 'check'),
          link('/visa-preparation', 'Visa preparation reviews', 'money'),
          link('/support', 'Document requests & callbacks', 'bell'),
        ],
      },
      ...(role === 'admin'
        ? [
            {
              label: 'Administration',
              items: [
                link('/documents/policies', 'Usage policies', 'document'),
                link('/admin/accounts', 'Accounts & access', 'profile'),
              ],
            },
          ]
        : []),
      {
        label: 'Account',
        items: [
          link('/notifications', 'Notifications', 'bell'),
          link('/settings', 'Settings', 'settings'),
          link('/settings/security', 'Account security', 'settings'),
        ],
      },
    ]
  // Seven short groups. Pages that only said "coming soon" are not listed.
  return [
    {
      label: 'Home',
      items: [
        link('/dashboard', 'Overview', 'home'),
      ],
    },
    {
      label: 'My profile',
      items: [
        link('/onboarding', 'Onboarding', 'check'),
        link('/profile', 'Student profile', 'profile'),
      ],
    },
    {
      label: 'Documents',
      items: [
        link('/documents', 'Documents & review', 'document'),
        link('/checklist', 'Document checklist', 'check'),
      ],
    },
    {
      label: 'Universities',
      items: [
        link('/universities', 'University discovery', 'school'),
        link('/eligibility', 'Programme eligibility', 'check'),
        link('/scholarships', 'Scholarships', 'school'),
      ],
    },
    {
      label: 'Apply',
      items: [
        link('/my-route', 'My route & fees', 'money'),
        link('/sop-lor', 'SOP, LOR & CV', 'document'),
        link('/applications', 'Applications & offers', 'document'),
        link('/offers', 'Compare offers', 'check'),
      ],
    },
    {
      label: 'Visa & money',
      items: [
        link('/visa-preparation', 'Visa & financial assessment', 'check'),
        link('/financial', 'Financial readiness', 'money'),
        link('/visa-partner', 'Visa filing help', 'document'),
        link('/education-loan', 'Loan & forex help', 'money'),
      ],
    },
    {
      label: 'Services',
      items: [
        link('/ielts', 'IELTS / PTE help', 'school'),
        link('/interviews', 'Mock interview', 'mic'),
        link('/accommodation', 'Accommodation', 'home'),
        link('/international-sim', 'Pre-departure & SIM', 'settings'),
        link('/academic-support', 'Academic support', 'school'),
        link('/career-support', 'Career support', 'profile'),
      ],
    },
    {
      label: 'Account',
      items: [
        link('/notifications', 'Notifications', 'bell'),
        link('/plans', 'Fees & payments', 'money'),
        link('/support', 'Help & support', 'bell'),
        link('/settings', 'Settings', 'settings'),
        link('/settings/security', 'Account security', 'settings'),
      ],
    },
  ]
}
export function currentWorkspaceLink(pathname: string, role?: string) {
  return workspaceGroups(role)
    .flatMap((g) => g.items)
    .filter((item) => pathname === item.href || pathname.startsWith(item.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0]
}
export function destinationLabel(value?: string | null) {
  return (
    (
      {
        CA: 'Canada',
        AU: 'Australia',
        DE: 'Germany (historical)',
        IE: 'Ireland',
        AE: 'Dubai, UAE',
        GB: 'United Kingdom',
      } as Record<string, string>
    )[value || ''] ||
    value ||
    'Not selected'
  )
}
