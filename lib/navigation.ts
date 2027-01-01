import {
  BarChart3,
  BookOpenCheck,
  Bot,
  Building2,
  CalendarDays,
  CalendarRange,
  CircleHelp,
  Calculator,
  Cpu,
  Gift,
  Handshake,
  Inbox,
  LayoutDashboard,
  MapPinned,
  MessageCircle,
  Settings,
  Sparkles,
  SprayCan,
  Star,
  TableProperties,
  Target,
  Tv,
  UserCog,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { AppScreenKey } from './route-permissions';
import { canViewScreen, type User } from './auth';

export type NavTab = {
  name: string;
  href: string;
  screen?: AppScreenKey;
  adminOnly?: boolean;
  /** Extra words for the command palette. */
  keywords?: string;
  /** Other path prefixes that belong to this tab (detail pages). */
  match?: string[];
};

export type NavSection = {
  name: string;
  /** Where the sidebar link goes; the first visible tab when omitted. */
  href?: string;
  icon: LucideIcon;
  description: string;
  /** Screen for a section that is a plain link (no tabs). */
  screen?: AppScreenKey;
  tabs: NavTab[];
};

export type NavGroup = { name: string; sections: NavSection[] };

/**
 * One map of the whole app. The sidebar shows sections grouped by area; each
 * section's tabs render as a sub-navigation bar on top of its pages, so related
 * features live together instead of as 25 sidebar rows.
 */
export const NAV: NavGroup[] = [
  {
    name: 'Overview',
    sections: [
      {
        name: 'Command center',
        icon: LayoutDashboard,
        description: 'Live operations, alerts and KPIs',
        tabs: [
          { name: 'Today', href: '/dashboard', screen: 'DASHBOARD', keywords: 'dashboard kpi metrics alerts response time' },
          { name: 'Analytics', href: '/analytics', screen: 'ANALYTICS', keywords: 'revenue occupancy adr revpar charts reports' },
          { name: 'AI insights', href: '/insights', screen: 'INSIGHTS', keywords: 'refund requests complaints troubleshooting detected' },
        ],
      },
      {
        name: 'For you',
        icon: Handshake,
        description: 'Questions to approve and tasks given to you',
        tabs: [{ name: 'For you', href: '/for-you', keywords: 'approve decline assign tasks notes waiting requests' }],
      },
      {
        name: 'Trackers',
        icon: TableProperties,
        description: 'Your own lists with reminders',
        tabs: [{ name: 'Trackers', href: '/trackers', screen: 'TRACKERS', keywords: 'list lists slack excel spreadsheet table board tasks due date reminders custom columns' }],
      },
      {
        name: 'Calendar',
        icon: CalendarRange,
        description: 'Every home and booking by day',
        tabs: [{ name: 'Calendar', href: '/calendar', screen: 'CALENDAR', keywords: 'availability free empty blocked prices turnover arrivals departures' }],
      },
      {
        name: 'Map',
        icon: MapPinned,
        description: 'Where the homes are and what is nearby',
        tabs: [{ name: 'Map', href: '/map', screen: 'MAP', keywords: 'google maps location nearby restaurants hospital pharmacy distance pins' }],
      },
      {
        name: 'Knowledge hub',
        icon: BookOpenCheck,
        description: 'Team rules that stand above every home',
        tabs: [
          { name: 'Team rules', href: '/knowledge', screen: 'TEAM_RULES', keywords: 'sop policy policies pets refunds truth procedures' },
          { name: 'Flagged replies', href: '/knowledge/flags', screen: 'RULE_FLAGS', keywords: 'ai check wrong answers broken rules' },
          { name: 'Ask about a home', href: '/ai-chat', screen: 'AI_KNOWLEDGE_BASE', keywords: 'knowledge chat property' },
        ],
      },
      {
        name: 'Ask AI',
        icon: Bot,
        description: 'Ask anything about your business',
        tabs: [{ name: 'Ask AI', href: '/ai-assistant', screen: 'ASK_AI', keywords: 'assistant question chatgpt mcp' }],
      },
      {
        name: 'Guide',
        icon: CircleHelp,
        description: 'How each page works, with pictures',
        tabs: [{ name: 'Guide', href: '/guide', keywords: 'help manual how to user guide support training instructions' }],
      },
    ],
  },
  {
    name: 'Guests',
    sections: [
      {
        name: 'Chats',
        icon: MessageCircle,
        description: 'Guest conversations across every channel',
        tabs: [
          { name: 'Inbox', href: '/chats/all', screen: 'CONVERSATIONS', keywords: 'messages unreplied priority assign', match: ['/chats'] },
          { name: 'Team chat', href: '/team-chat', keywords: 'groups internal' },
        ],
      },
      {
        name: 'Reservations',
        icon: CalendarDays,
        description: 'Bookings, guests and segments',
        tabs: [
          { name: 'Reservations', href: '/reservations', screen: 'RESERVATIONS', keywords: 'bookings stays' },
          { name: 'Guests & segments', href: '/reservations/guests', screen: 'GUEST_LIST', keywords: 'returning corporate export csv bulk outreach marketing' },
        ],
      },
      {
        name: 'Inquiries',
        icon: Inbox,
        description: 'Leads from OTAs and follow-ups',
        tabs: [
          { name: 'Follow-ups', href: '/inquiries/follow-ups', screen: 'FOLLOW_UPS', keywords: 'price drop pipeline' },
          { name: 'All inquiries', href: '/inquiries', screen: 'INQUIRIES' },
        ],
      },
      {
        name: 'Reviews',
        icon: Star,
        description: 'Ratings, responses and removals',
        tabs: [
          { name: 'Tracker', href: '/reviews/tracker', screen: 'REVIEWS', keywords: 'negative at risk respond' },
          { name: 'By property', href: '/reviews', screen: 'REVIEWS_BY_PROPERTY' },
          { name: 'Removal requests', href: '/review-removal', screen: 'REVIEW_REMOVAL', keywords: 'ota policy remove' },
        ],
      },
      {
        name: 'Guest experience',
        icon: Tv,
        description: 'Portals, add-ons, forms and TV screens',
        tabs: [
          { name: 'Guest portals', href: '/guest-experience', screen: 'GUEST_EXPERIENCE', keywords: 'check-in instructions guidebook' },
          { name: 'Add-on orders', href: '/guest-experience/orders', screen: 'PORTAL_ORDERS', keywords: 'stripe early check-in late checkout payments' },
          { name: 'TV screens', href: '/guest-experience/tv', screen: 'TV_SCREENS', keywords: 'welcome smart tv' },
          { name: 'Forms', href: '/form-collection/templates', screen: 'FORM_TEMPLATES', keywords: 'rental agreement waiver signed' },
          { name: 'Uploaded files', href: '/form-collection', screen: 'FORM_COLLECTION' },
        ],
      },
      {
        name: 'Upsells',
        icon: Gift,
        description: 'Gap nights, early/late, add-ons, partners',
        tabs: [
          { name: 'Opportunities', href: '/upsells', screen: 'UPSELLS', keywords: 'gap night early check-in late checkout' },
          { name: 'Products', href: '/upsells/products', screen: 'UPSELL_PRODUCTS' },
          { name: 'Partners', href: '/upsells/partners', screen: 'PARTNERS', keywords: 'restaurants tours commission' },
        ],
      },
    ],
  },
  {
    name: 'Operations',
    sections: [
      {
        name: 'Issues & claims',
        icon: Wrench,
        description: 'Maintenance, damage claims, lost & found',
        tabs: [
          { name: 'Maintenance & issues', href: '/issues', screen: 'ISSUES', keywords: 'open issues tasks handyman repair' },
          { name: 'Damage claims', href: '/claimed-chats', screen: 'CLAIMED_CHATS', keywords: 'aircover claim' },
          { name: 'Lost & found', href: '/lost-found', screen: 'LOST_FOUND' },
        ],
      },
      {
        name: 'Cleaning',
        icon: Sparkles,
        description: 'Turnovers and AI photo inspections',
        tabs: [
          { name: 'Turnovers', href: '/cleaning', screen: 'CLEANING', keywords: 'cleaner upload photos inspection towels' },
          { name: 'Cleaning log', href: '/cleaning/log', screen: 'CLEANING_LOG' },
        ],
      },
      {
        name: 'Properties',
        icon: Building2,
        description: 'Listings, property sheets and supplies',
        tabs: [
          { name: 'Properties', href: '/properties', screen: 'PROPERTIES', keywords: 'listings property sheet', match: ['/property-sheet'] },
          { name: 'Supplies', href: '/properties/supplies', screen: 'SUPPLIES', keywords: 'amazon reorder' },
        ],
      },
      {
        name: 'Devices',
        icon: Cpu,
        description: 'Locks, cameras, sensors, thermostats',
        tabs: [
          { name: 'Devices', href: '/devices', screen: 'DEVICES', keywords: 'locks battery cameras noise' },
          { name: 'Access codes', href: '/devices/codes', screen: 'ACCESS_CODES', keywords: 'door code' },
          { name: 'Integrations', href: '/devices/integrations', screen: 'DEVICE_INTEGRATIONS', keywords: 'august schlage ring minut' },
        ],
      },
    ],
  },
  {
    name: 'Business',
    sections: [
      {
        name: 'Accounting',
        icon: Calculator,
        description: 'Books, bills, bank and owner money',
        tabs: [
          { name: 'Overview', href: '/accounting', screen: 'ACCOUNTING', keywords: 'profit net fees' },
          { name: 'Transactions', href: '/accounting/transactions', screen: 'ACCOUNTING_TRANSACTIONS', keywords: 'ledger entries book' },
          { name: 'Bills', href: '/accounting/bills', screen: 'ACCOUNTING_BILLS', keywords: 'invoices receipts vendors expenses pay cleaners' },
          { name: 'Bank', href: '/accounting/bank', screen: 'ACCOUNTING_BANK', keywords: 'reconcile statement payouts match import' },
          { name: 'Owners', href: '/accounting/owners', screen: 'ACCOUNTING_OWNERS', keywords: 'owner statements payout management fee balance' },
          { name: 'Reports', href: '/accounting/reports', screen: 'ACCOUNTING_REPORTS', keywords: 'profit loss balance sheet cash flow taxes trial' },
          { name: 'Month close', href: '/accounting/close', screen: 'ACCOUNTING_CLOSE', keywords: 'lock checklist history settings' },
          { name: 'Pending payments', href: '/pending-payments', screen: 'PENDING_PAYMENTS', keywords: 'deposit collect' },
        ],
      },
      {
        name: 'Owners',
        icon: UserCog,
        description: 'Owner relationships and approvals',
        tabs: [
          { name: 'Owners', href: '/owners', screen: 'OWNERS' },
          { name: 'Activity', href: '/owners/activity', screen: 'OWNER_ACTIVITY', keywords: 'approvals calls notes' },
        ],
      },
      {
        name: 'Leads',
        icon: Target,
        description: 'Owners and STR operators to win',
        tabs: [
          { name: 'My leads', href: '/leads', screen: 'LEADS', keywords: 'prospects sales outreach follow up' },
          { name: 'Find leads', href: '/leads/find', screen: 'FIND_LEADS', keywords: 'search web assistant hosts owners companies' },
          { name: 'Do not contact', href: '/leads/do-not-contact', screen: 'DO_NOT_CONTACT', keywords: 'suppression unsubscribe' },
        ],
      },
      {
        name: 'Analytics',
        icon: BarChart3,
        description: 'Revenue, occupancy, channels, reviews',
        href: '/analytics',
        screen: 'ANALYTICS',
        tabs: [],
      },
    ],
  },
  {
    name: 'Team',
    sections: [
      {
        name: 'Team',
        icon: Users,
        description: 'Who is online and their workload',
        tabs: [
          { name: 'Directory', href: '/team', keywords: 'online va handyman cleaner' },
          { name: 'Users & permissions', href: '/settings/team', screen: 'USER_MANAGEMENT', adminOnly: true },
        ],
      },
      {
        name: 'Cleaner app',
        icon: SprayCan,
        description: 'My cleanings for today',
        tabs: [{ name: 'My cleanings', href: '/cleaner', screen: 'CLEANER_APP' }],
      },
      {
        name: 'Settings',
        icon: Settings,
        description: 'PMS integrations and webhooks',
        tabs: [{ name: 'Integrations', href: '/settings', screen: 'HOSPITABLE_INTEGRATION', keywords: 'hospitable guesty hostaway webhook' }],
      },
    ],
  },
];

export function tabMatches(tab: NavTab, pathname: string): boolean {
  return [tab.href, ...(tab.match ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));
}

/** The section whose tabs best match the pathname (longest matching tab href wins). */
export function sectionForPath(pathname: string): { section: NavSection; tab: NavTab } | null {
  let best: { section: NavSection; tab: NavTab } | null = null;
  for (const g of NAV) {
    for (const s of g.sections) {
      for (const t of s.tabs) {
        if (tabMatches(t, pathname) && (!best || t.href.length > best.tab.href.length)) best = { section: s, tab: t };
      }
    }
  }
  return best;
}

export function canSeeTab(tab: NavTab, user: User | null): boolean {
  if (!user) return false;
  if (tab.adminOnly && user.role !== 'ADMIN') return false;
  return !tab.screen || canViewScreen(user, tab.screen);
}

/** The section with only the tabs this user may open, or null when none remain. */
export function visibleSection(section: NavSection, user: User | null): (NavSection & { href: string }) | null {
  if (!user) return null;
  if (!section.tabs.length) {
    if (section.screen && !canViewScreen(user, section.screen)) return null;
    return section.href ? { ...section, href: section.href } : null;
  }
  // Cleaners get the cleaner app; it is noise for everyone with the full cleaning screen.
  if (section.name === 'Cleaner app' && user.role !== 'CLEANING_STAFF') return null;
  const tabs = section.tabs.filter((t) => canSeeTab(t, user));
  if (!tabs.length) return null;
  return { ...section, tabs, href: section.href && tabs.some((t) => t.href === section.href) ? section.href : tabs[0].href };
}

/** Where to land a user who cannot open the page they asked for. */
export function homeFor(user: User | null): string {
  if (!user) return '/login';
  if (user.role === 'CLEANING_STAFF' && canViewScreen(user, 'CLEANER_APP')) return '/cleaner';
  for (const g of NAV) for (const s of g.sections) {
    const v = visibleSection(s, user);
    if (v) return v.href;
  }
  return '/team-chat';
}

/** Every page a user can open, for the command palette. */
export function allDestinations(user: User | null) {
  const out: { group: string; section: string; name: string; href: string; description: string; keywords: string; icon: LucideIcon }[] = [];
  for (const g of NAV) for (const s of g.sections) {
    const v = visibleSection(s, user);
    if (!v) continue;
    if (!v.tabs.length) out.push({ group: g.name, section: s.name, name: s.name, href: v.href, description: s.description, keywords: '', icon: s.icon });
    for (const t of v.tabs) out.push({ group: g.name, section: s.name, name: t.name === s.name ? t.name : `${s.name} › ${t.name}`, href: t.href, description: s.description, keywords: t.keywords ?? '', icon: s.icon });
  }
  return out;
}
