export type PortalId = 'admin' | 'superadmin' | 'partner' | 'employee' | 'legal'

export type PortalConfig = {
  id: PortalId
  path: string
  aliases?: string[]
  roles: string[]
  title: string
  badge: string
  subtitle: string
  idLabel: string
  idPlaceholder: string
  headline: string
  description: string
  stats: Array<{ value: string; label: string }>
  footer: string
  rememberLabel?: string
  forgotPassword?: boolean
  notice?: string
  applyLink?: { href: string; text: string; label: string }
}

export const portals: Record<PortalId, PortalConfig> = {
  admin: {
    id: 'admin',
    path: '/admin',
    roles: ['manager'],
    title: 'Administrator sign in',
    badge: '🛡️ Secure operations · Admin access',
    subtitle: 'Use your admin email or ID, password and PIN.',
    idLabel: 'Administrator email or ID',
    idPlaceholder: 'admin@scorenow.in',
    headline: 'Private workspace for secure operations.',
    description: 'Manage users, partners, permissions and system activity from one protected administrator console.',
    stats: [{ value: 'Users', label: 'Roles & access' }, { value: 'Audit', label: 'Activity logs' }, { value: 'Security', label: 'Controls' }],
    footer: '🔒 Admin sessions are monitored',
  },
  superadmin: {
    id: 'superadmin',
    path: '/superadmin',
    roles: ['owner'],
    title: 'Super Admin sign in',
    badge: '👑 Highest-level access · Restricted',
    subtitle: 'Use your super admin ID, password and security PIN.',
    idLabel: 'Super Admin email or ID',
    idPlaceholder: 'superadmin@scorenow.in',
    headline: 'Full control, with the strongest protection.',
    description: 'Oversee administrators, system settings, billing and security policies from the master control console.',
    stats: [{ value: 'Admins', label: 'Manage & assign' }, { value: 'Policies', label: 'System rules' }, { value: 'Audit', label: 'Full logs' }],
    footer: '🔒 All super admin activity is logged',
    rememberLabel: 'Keep me signed in for this session only',
    forgotPassword: true,
  },
  partner: {
    id: 'partner',
    path: '/partner',
    roles: ['partner'],
    title: 'Partner sign in',
    badge: '🔒 Secure partner access',
    subtitle: 'Sign in with your email or ID, password and security PIN.',
    idLabel: 'Partner email or ID',
    idPlaceholder: 'partner@yourcompany.com',
    headline: 'Grow your credit business with confidence.',
    description: 'Track referrals, manage clients and view earnings in one secure workspace built for our partners.',
    stats: [{ value: '2,400+', label: 'Active partners' }, { value: '98%', label: 'Uptime' }, { value: '24/7', label: 'Secure access' }],
    footer: '🔒 256-bit encrypted · Partner sessions are protected',
    applyLink: { href: '/partner/apply', text: 'New to Scorenow?', label: 'Become a partner' },
    rememberLabel: 'Remember this device',
    forgotPassword: true,
  },
  employee: {
    id: 'employee',
    path: '/employee',
    aliases: ['/agent'],
    roles: ['agent', 'support', 'analyst'],
    title: 'Employee sign in',
    badge: '🔒 Secure employee access',
    subtitle: 'Use your employee ID or work email, password and security PIN.',
    idLabel: 'Employee ID or work email',
    idPlaceholder: 'EMP1024 or name@scorenow.in',
    headline: 'Your team workspace, all in one secure place.',
    description: 'Manage customer cases, track tasks and collaborate with your team through one protected employee portal.',
    stats: [{ value: 'Cases', label: 'Track & update' }, { value: 'Reports', label: 'Daily insights' }, { value: 'Support', label: 'Internal help' }],
    footer: '🔒 256-bit encrypted · Employee sessions are protected',
    rememberLabel: 'Remember this device',
    forgotPassword: true,
  },
  legal: {
    id: 'legal',
    path: '/legal',
    roles: ['legal_team'],
    title: 'Legal Team sign in',
    badge: '⚖️ Privileged & confidential access',
    subtitle: 'Authorised legal personnel only. Use your Legal ID or work email, password and security PIN.',
    idLabel: 'Legal ID or work email',
    idPlaceholder: 'LGL2041 or legal@scorenow.in',
    headline: 'Every matter, contract and compliance record in one protected place.',
    description: 'Review agreements, manage legal cases and stay on top of regulatory deadlines through the restricted Legal Team portal.',
    stats: [{ value: 'Matters', label: 'Track & update' }, { value: 'Contracts', label: 'Review & approve' }, { value: 'Compliance', label: 'Deadlines & audits' }],
    footer: '🔒 256-bit encrypted · All access is logged',
    rememberLabel: 'Remember this device',
    forgotPassword: true,
    notice: '⚖️ This portal contains privileged and confidential information. Unauthorised access or disclosure is prohibited.',
  },
}

export const portalForPath = (pathname: string): PortalConfig | null =>
  Object.values(portals).find((portal) => portal.path === pathname || portal.aliases?.includes(pathname)) ?? null

export const portalForRole = (role?: string): PortalConfig =>
  Object.values(portals).find((portal) => role && portal.roles.includes(role)) ?? portals.admin
