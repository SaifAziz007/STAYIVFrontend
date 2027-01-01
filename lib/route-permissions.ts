/** Sub-tabs with a switch of their own and the tab they followed before (src/auth/screens.ts on the server). */
const TAB_OF = {
  INSIGHTS: 'CONVERSATIONS',
  RULE_FLAGS: 'CONVERSATIONS',
  CALENDAR: 'RESERVATIONS',
  GUEST_LIST: 'RESERVATIONS',
  FOLLOW_UPS: 'INQUIRIES',
  REVIEWS_BY_PROPERTY: 'REVIEWS',
  PORTAL_ORDERS: 'GUEST_EXPERIENCE',
  TV_SCREENS: 'GUEST_EXPERIENCE',
  FORM_TEMPLATES: 'FORM_COLLECTION',
  UPSELL_PRODUCTS: 'UPSELLS',
  PARTNERS: 'UPSELLS',
  CLEANING_LOG: 'CLEANING',
  MAP: 'PROPERTIES',
  SUPPLIES: 'PROPERTIES',
  ACCESS_CODES: 'DEVICES',
  DEVICE_INTEGRATIONS: 'DEVICES',
  ACCOUNTING_TRANSACTIONS: 'ACCOUNTING',
  ACCOUNTING_BILLS: 'ACCOUNTING',
  ACCOUNTING_BANK: 'ACCOUNTING',
  ACCOUNTING_OWNERS: 'ACCOUNTING',
  ACCOUNTING_REPORTS: 'ACCOUNTING',
  ACCOUNTING_CLOSE: 'ACCOUNTING',
  OWNER_ACTIVITY: 'OWNERS',
  FIND_LEADS: 'LEADS',
  DO_NOT_CONTACT: 'LEADS',
} as const;

/** Open to the whole team unless switched off for someone. */
const OPEN_TO_ALL = ['TRACKERS', 'TEAM_RULES', 'ASK_AI'] as const;

/** Matches backend AppScreen enum values */
export type AppScreenKey =
  | keyof typeof TAB_OF
  | (typeof OPEN_TO_ALL)[number]
  | 'DASHBOARD'
  | 'PROPERTIES'
  | 'PROPERTY_SHEETS'
  | 'CONVERSATIONS'
  | 'CLEANING'
  | 'CLAIMED_CHATS'
  | 'REVIEW_REMOVAL'
  | 'LOST_FOUND'
  | 'ISSUES'
  | 'PENDING_PAYMENTS'
  | 'FORM_COLLECTION'
  | 'RESERVATIONS'
  | 'INQUIRIES'
  | 'REVIEWS'
  | 'AI_KNOWLEDGE_BASE'
  | 'HOSPITABLE_INTEGRATION'
  | 'USER_MANAGEMENT'
  | 'ANALYTICS'
  | 'GUEST_EXPERIENCE'
  | 'UPSELLS'
  | 'DEVICES'
  | 'ACCOUNTING'
  | 'OWNERS'
  | 'LEADS'
  | 'CLEANER_APP';

/** The server sends every screen; a session saved before sub-tabs existed may miss some until it refreshes. */
export function mayView(permissions: Record<string, boolean> | undefined, screen: AppScreenKey): boolean {
  const own = permissions?.[screen];
  if (own !== undefined) return own;
  if (screen in TAB_OF) return permissions?.[TAB_OF[screen as keyof typeof TAB_OF]] === true;
  return (OPEN_TO_ALL as readonly string[]).includes(screen);
}

/** Longest prefix wins, so /cleaning/log and /settings/team resolve before /cleaning and /settings. */
const ROUTE_SCREENS: [string, AppScreenKey][] = [
  ['/dashboard', 'DASHBOARD'],
  ['/analytics', 'ANALYTICS'],
  ['/calendar', 'CALENDAR'],
  ['/trackers', 'TRACKERS'],
  ['/insights', 'INSIGHTS'],
  ['/knowledge', 'TEAM_RULES'],
  ['/knowledge/flags', 'RULE_FLAGS'],
  ['/ai-assistant', 'ASK_AI'],
  ['/map', 'MAP'],
  ['/properties', 'PROPERTIES'],
  ['/properties/supplies', 'SUPPLIES'],
  ['/property-sheet', 'PROPERTY_SHEETS'],
  ['/chats', 'CONVERSATIONS'],
  ['/cleaning', 'CLEANING'],
  ['/cleaning/log', 'CLEANING_LOG'],
  ['/cleaner', 'CLEANER_APP'],
  ['/claimed-chats', 'CLAIMED_CHATS'],
  ['/review-removal', 'REVIEW_REMOVAL'],
  ['/lost-found', 'LOST_FOUND'],
  ['/issues', 'ISSUES'],
  ['/pending-payments', 'PENDING_PAYMENTS'],
  ['/form-collection', 'FORM_COLLECTION'],
  ['/form-collection/templates', 'FORM_TEMPLATES'],
  ['/reservations', 'RESERVATIONS'],
  ['/reservations/guests', 'GUEST_LIST'],
  ['/inquiries', 'INQUIRIES'],
  ['/inquiries/follow-ups', 'FOLLOW_UPS'],
  ['/reviews', 'REVIEWS_BY_PROPERTY'],
  ['/reviews/tracker', 'REVIEWS'],
  ['/ai-chat', 'AI_KNOWLEDGE_BASE'],
  ['/guest-experience', 'GUEST_EXPERIENCE'],
  ['/guest-experience/orders', 'PORTAL_ORDERS'],
  ['/guest-experience/tv', 'TV_SCREENS'],
  ['/upsells', 'UPSELLS'],
  ['/upsells/products', 'UPSELL_PRODUCTS'],
  ['/upsells/partners', 'PARTNERS'],
  ['/devices', 'DEVICES'],
  ['/devices/codes', 'ACCESS_CODES'],
  ['/devices/integrations', 'DEVICE_INTEGRATIONS'],
  ['/accounting', 'ACCOUNTING'],
  ['/accounting/transactions', 'ACCOUNTING_TRANSACTIONS'],
  ['/accounting/bills', 'ACCOUNTING_BILLS'],
  ['/accounting/bank', 'ACCOUNTING_BANK'],
  ['/accounting/owners', 'ACCOUNTING_OWNERS'],
  ['/accounting/reports', 'ACCOUNTING_REPORTS'],
  ['/accounting/close', 'ACCOUNTING_CLOSE'],
  ['/owners', 'OWNERS'],
  ['/owners/activity', 'OWNER_ACTIVITY'],
  ['/leads', 'LEADS'],
  ['/leads/find', 'FIND_LEADS'],
  ['/leads/do-not-contact', 'DO_NOT_CONTACT'],
  ['/settings/team', 'USER_MANAGEMENT'],
  ['/settings', 'HOSPITABLE_INTEGRATION'],
];

/**
 * Returns the screen key required for a pathname, or null if no specific screen (always allow).
 */
export function getRequiredScreenForPath(pathname: string): AppScreenKey | null {
  if (pathname === '/') return 'DASHBOARD';
  let best: [string, AppScreenKey] | null = null;
  for (const entry of ROUTE_SCREENS) {
    const [prefix] = entry;
    if ((pathname === prefix || pathname.startsWith(`${prefix}/`)) && (!best || prefix.length > best[0].length)) best = entry;
  }
  return best ? best[1] : null;
}
