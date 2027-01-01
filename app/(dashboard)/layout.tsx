'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { authApi, canViewScreen } from '@/lib/auth';
import { getRequiredScreenForPath } from '@/lib/route-permissions';
import Header from '@/components/layout/Header';
import Sidebar from '@/components/layout/Sidebar';
import { PageHeaderProvider } from '@/components/layout/page-header-context';
import SectionTabs from '@/components/layout/SectionTabs';
import DemoBanner from '@/components/layout/DemoBanner';
import CommandPalette from '@/components/layout/CommandPalette';
import { homeFor } from '@/lib/navigation';
import { onSidebarHidden } from '@/lib/sidebar';
import { Toaster } from 'sonner';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Restore the collapsed preference across reloads.
  useEffect(() => {
    setSidebarCollapsed(localStorage.getItem('sidebarCollapsed') === 'true');
  }, []);

  // A page such as the open chat can fold the menu without changing the saved choice.
  useEffect(
    () => onSidebarHidden((hidden) => setSidebarCollapsed(hidden || localStorage.getItem('sidebarCollapsed') === 'true')),
    [],
  );

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('sidebarCollapsed', String(next));
      return next;
    });
  };

  useEffect(() => {
    if (!authApi.isAuthenticated()) {
      router.push('/login');
      return;
    }
    const user = authApi.getUser();
    if (!user) {
      router.push('/login');
      return;
    }
    const screen = getRequiredScreenForPath(pathname);
    if (screen && !canViewScreen(user, screen)) {
      const home = homeFor(user);
      router.replace(home === pathname ? '/team-chat' : home);
    }
  }, [pathname, router]);

  useEffect(() => {
    if (!authApi.isAuthenticated()) {
      return;
    }
    const user = authApi.getUser();
    if (!user) return;
    // Refresh once per load so new fields (isDemo, permissions) reach older sessions.
    authApi
      .me()
      .then(({ user: fresh }) => {
        authApi.updateStoredUser(fresh);
      })
      .catch(() => {
        /* ignore */
      });
  }, []);

  return (
    <PageHeaderProvider>
      <div className="min-h-screen bg-background">
        <Header />
        <Sidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />
        <main
          className={`${sidebarCollapsed ? 'ml-16' : 'ml-64'} mt-16 min-h-[calc(100vh-4rem)] bg-background p-8 transition-[margin] duration-200`}
        >
          <DemoBanner />
          <SectionTabs />
          {children}
        </main>
        <CommandPalette />
        <Toaster position="top-right" richColors />
      </div>
    </PageHeaderProvider>
  );
}
