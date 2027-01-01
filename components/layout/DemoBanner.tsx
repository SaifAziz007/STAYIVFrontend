'use client';

import { useEffect, useState } from 'react';
import { FlaskConical, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { authApi, type User } from '@/lib/auth';
import { opsApi } from '@/lib/ops-api';

/** Shown in the demo workspace: everything works, nothing leaves StayIV. */
export default function DemoBanner() {
  const [user, setUser] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setUser(authApi.getUser()), []);
  if (!user?.isDemo) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-violet-200 dark:border-violet-900 bg-violet-50 dark:bg-violet-950/30 px-4 py-2 text-sm text-violet-900 dark:text-violet-200">
      <FlaskConical className="h-4 w-4 shrink-0" />
      <span><strong>Demo workspace</strong> — sample data that resets nightly. Messages, AI answers, lead searches, payments and locks are simulated, so click anything.</span>
      {user.role === 'ADMIN' && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            if (!confirm('Reset all demo data to a fresh state?')) return;
            setBusy(true);
            try {
              await opsApi.resetDemo();
              toast.success('Demo data reset');
              window.location.reload();
            } catch {
              toast.error('Reset failed');
            } finally {
              setBusy(false);
            }
          }}
          className="ml-auto inline-flex items-center gap-1 rounded-md border border-violet-300 dark:border-violet-800 px-2 py-0.5 text-xs font-medium hover:bg-violet-100 dark:hover:bg-violet-900/40"
        >
          <RotateCcw className="h-3 w-3" /> {busy ? 'Resetting…' : 'Reset demo'}
        </button>
      )}
    </div>
  );
}
