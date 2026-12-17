'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { authApi, type User } from '@/lib/auth';
import { NAV, sectionForPath, visibleSection } from '@/lib/navigation';

type SidebarProps = {
  collapsed?: boolean;
  onToggle?: () => void;
};

export default function Sidebar({ collapsed = false, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    setMounted(true);
    setUser(authApi.getUser());
  }, []);

  const groups = useMemo(() => {
    if (!mounted || !user) return [];
    return NAV.map((g) => ({
      name: g.name,
      sections: g.sections.map((s) => visibleSection(s, user)).filter((s): s is NonNullable<typeof s> => !!s),
    })).filter((g) => g.sections.length);
  }, [mounted, user]);

  const active = pathname ? sectionForPath(pathname)?.section.name : undefined;
  const asideClass = cn(
    'bg-white/95 dark:bg-card/95 backdrop-blur-sm border-r border-gray-200 dark:border-border h-[calc(100vh-4rem)] overflow-y-auto overflow-x-hidden fixed left-0 top-16 shadow-sm transition-[width,background-color] duration-200',
    collapsed ? 'w-16' : 'w-64',
  );

  if (!mounted) {
    return (
      <aside className={asideClass}>
        <nav className="p-3 space-y-1" aria-busy="true" aria-label="Loading navigation">
          {Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-9 rounded-lg bg-gray-100/90 dark:bg-muted/60 animate-pulse" />)}
        </nav>
      </aside>
    );
  }

  return (
    <aside className={asideClass}>
      <div className={cn('flex items-center gap-2 px-3 pt-3', collapsed ? 'justify-center' : 'justify-between')}>
        {!collapsed && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('stayiv:command-palette'))}
            className="flex flex-1 items-center gap-2 rounded-lg border border-gray-200 dark:border-border bg-gray-50 dark:bg-muted/40 px-3 py-1.5 text-xs text-gray-500 hover:border-blue-300"
          >
            <Search className="h-3.5 w-3.5" /> Find anything
            <kbd className="ml-auto rounded border border-gray-200 dark:border-border bg-white dark:bg-card px-1 text-[10px]">Ctrl K</kbd>
          </button>
        )}
        <button
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-2 rounded-lg text-gray-500 dark:text-muted-foreground hover:bg-gray-100 dark:hover:bg-muted/60 hover:text-gray-900 dark:hover:text-foreground transition-colors"
        >
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </button>
      </div>

      <nav className="p-3 pt-2">
        {groups.map((g) => (
          <div key={g.name} className="mb-3">
            {!collapsed && <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-muted-foreground/70">{g.name}</div>}
            {collapsed && <div className="mx-3 my-2 border-t border-gray-100 dark:border-border" />}
            <div className="space-y-0.5">
              {g.sections.map((s) => {
                const Icon = s.icon;
                const isActive = active === s.name;
                return (
                  <Link
                    key={s.name}
                    href={s.href}
                    title={collapsed ? s.name : s.description}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors relative',
                      collapsed && 'justify-center px-0',
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400'
                        : 'text-gray-700 dark:text-muted-foreground hover:bg-gray-50 dark:hover:bg-muted/50 hover:text-gray-900 dark:hover:text-foreground',
                    )}
                  >
                    <Icon className={cn('h-[18px] w-[18px] shrink-0', isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-muted-foreground')} />
                    {!collapsed && <span className={cn('truncate', isActive && 'font-semibold')}>{s.name}</span>}
                    {isActive && !collapsed && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-blue-600 dark:bg-blue-500 rounded-r-full" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
