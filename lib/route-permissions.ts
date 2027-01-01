/** Matches backend AppScreen enum values */
export type AppScreenKey =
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

/** Longest prefix wins, so /cleaning/log and /settings/team resolve before /cleaning and /settings. */
const ROUTE_SCREENS: [string, AppScreenKey][] = [
  ['/dashboard', 'DASHBOARD'],
  ['/analytics', 'ANALYTICS'],
  ['/calendar', 'RESERVATIONS'],
  ['/insights', 'CONVERSATIONS'],
  ['/knowledge/flags', 'CONVERSATIONS'],
  ['/map', 'PROPERTIES'],
  ['/properties', 'PROPERTIES'],
  ['/property-sheet', 'PROPERTY_SHEETS'],
  ['/chats', 'CONVERSATIONS'],
  ['/cleaning', 'CLEANING'],
  ['/cleaner', 'CLEANER_APP'],
  ['/claimed-chats', 'CLAIMED_CHATS'],
  ['/review-removal', 'REVIEW_REMOVAL'],
  ['/lost-found', 'LOST_FOUND'],
  ['/issues', 'ISSUES'],
  ['/pending-payments', 'PENDING_PAYMENTS'],
  ['/form-collection', 'FORM_COLLECTION'],
  ['/reservations', 'RESERVATIONS'],
  ['/inquiries', 'INQUIRIES'],
  ['/reviews', 'REVIEWS'],
  ['/ai-chat', 'AI_KNOWLEDGE_BASE'],
  ['/guest-experience', 'GUEST_EXPERIENCE'],
  ['/upsells', 'UPSELLS'],
  ['/devices', 'DEVICES'],
  ['/accounting', 'ACCOUNTING'],
  ['/owners', 'OWNERS'],
  ['/leads', 'LEADS'],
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
