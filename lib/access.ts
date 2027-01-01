import { NAV } from './navigation';
import { mayView, type AppScreenKey } from './route-permissions';

export type AccessItem = { screen: AppScreenKey; name: string; hint?: string };
export type AccessSection = { name: string; items: AccessItem[] };
export type AccessGroup = { name: string; sections: AccessSection[] };

type Person = { role: string; permissions: Record<string, boolean> };

/** The menu as a list of switches, so the access form always matches what people see. */
export function accessGroups(role: string): AccessGroup[] {
  const seen = new Set<AppScreenKey>(['USER_MANAGEMENT']);
  return NAV.map((group) => ({
    name: group.name,
    sections: group.sections.flatMap((section) => {
      if (section.name === 'Cleaner app' && role !== 'CLEANING_STAFF') return [];
      const items = section.tabs.flatMap<AccessItem>((tab) => {
        // A page that appears in two places has one switch.
        if (!tab.screen || seen.has(tab.screen)) return [];
        seen.add(tab.screen);
        return [{ screen: tab.screen, name: tab.name }];
      });
      if (section.name === 'Properties') items.push({ screen: 'PROPERTY_SHEETS', name: 'Property details', hint: 'Codes, wifi, house rules and the rest of the property sheet' });
      return items.length ? [{ name: section.name, items }] : [];
    }),
  })).filter((group) => group.sections.length);
}

export const screensOf = (groups: AccessGroup[]) => groups.flatMap((g) => g.sections.flatMap((s) => s.items.map((i) => i.screen)));

export function accessSummary(person: Person): string {
  if (person.role === 'ADMIN') return 'Everything';
  const screens = screensOf(accessGroups(person.role));
  const on = screens.filter((s) => mayView(person.permissions, s)).length;
  return on === screens.length ? 'Everything' : on ? `${on} of ${screens.length} pages` : 'Nothing yet';
}
