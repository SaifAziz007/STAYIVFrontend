import { useSyncExternalStore } from 'react';
import { authApi } from '@/lib/auth';

const subscribe = (changed: () => void) => {
  window.addEventListener('storage', changed);
  return () => window.removeEventListener('storage', changed);
};

/** Whether this is the demo workspace; null until the browser has taken over the page. */
export function useIsDemo(): boolean | null {
  return useSyncExternalStore<boolean | null>(subscribe, () => !!authApi.getUser()?.isDemo, () => null);
}
