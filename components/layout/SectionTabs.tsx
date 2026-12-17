'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { authApi, type User } from '@/lib/auth';
import { sectionForPath, tabMatches, visibleSection } from '@/lib/navigation';

/** Sub-navigation for the current section (e.g. Reviews → Tracker · By property · Removal requests). */
export default function SectionTabs() {
  const pathname = usePathname() ?? '';
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => setUser(authApi.getUser()), []);
  const match = sectionForPath(pathname);
  const section = match ? visibleSection(match.section, user) : null;
  if (!section || section.tabs.length < 2) return null;
  // The longest matching tab is active, so /reviews/tracker does not also light up /reviews.
  const activeHref = section.tabs.filter((t) => tabMatches(t, pathname)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <div className="-mt-4 mb-6 flex items-center gap-1 overflow-x-auto border-b border-gray-200 dark:border-border">
      {section.tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cn(
            '-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
            t.href === activeHref ? 'border-blue-600 text-blue-700 dark:text-blue-400' : 'border-transparent text-gray-500 dark:text-muted-foreground hover:text-gray-900 dark:hover:text-foreground',
          )}
        >
          {t.name}
        </Link>
      ))}
    </div>
  );
}
