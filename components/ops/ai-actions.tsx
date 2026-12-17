'use client';

import { useEffect, useState } from 'react';
import { ScanSearch, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { opsApi } from '@/lib/ops-api';
import { ActionButton, Drawer, Field, Spinner, TextArea } from './ui';
import { money } from './format';

/** Re-reads recent guest messages and creates lost & found / payment / issue / upsell records from them. */
export function ScanChatsButton({ onDone, hours = 72, label = 'Scan chats with AI' }: { onDone?: () => void; hours?: number; label?: string }) {
  return (
    <ActionButton onClick={async () => {
      const r = await opsApi.scanInsights({ sinceHours: hours });
      toast.success(r.created ? `Found ${r.created} new item(s) in ${r.scannedMessages} messages` : `Nothing new in ${r.scannedMessages} messages`);
      onDone?.();
    }}><ScanSearch /> {label}</ActionButton>
  );
}

/** AI-drafted damage claim: asks whom to file against, lets you edit, then marks it submitted. */
export function ClaimDrawer({ reservationId, title, onClose, onDone }: { reservationId: string; title?: string; onClose: () => void; onDone?: () => void }) {
  const [res, setRes] = useState<any>(null);
  const [against, setAgainst] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(true);
  const load = async (fileAgainst?: string) => {
    setBusy(true);
    try {
      const r: any = await opsApi.claimDraft({ reservationId, fileAgainst });
      setRes(r); setDraft(r.draft); setAgainst(r.claim.fileAgainst);
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Could not draft the claim'); onClose(); }
    finally { setBusy(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [reservationId]);
  const items: any[] = (() => { try { return JSON.parse(res?.claim?.damageItems ?? '[]'); } catch { return []; } })();
  return (
    <Drawer open onClose={onClose} title={title ?? 'Damage claim'} subtitle="AI drafts the claim from the chat and cleaner reports — choose who to file against, edit, then submit."
      footer={<ActionButton variant="default" disabled={busy || !res} onClick={async () => {
        await opsApi.submitClaim(res.claim.id, { fileAgainst: against, draft });
        toast.success('Claim marked as submitted');
        onDone?.(); onClose();
      }}><Send /> Mark submitted</ActionButton>}>
      {busy && !res ? <div className="flex items-center gap-2 text-sm text-gray-500"><Spinner /> Drafting claim…</div> : res && (
        <>
          <Field label="Who should this be filed against?">
            <div className="grid gap-2 sm:grid-cols-2">
              {res.fileAgainstOptions.map((o: any) => (
                <button key={o.value} type="button" disabled={busy} onClick={() => { setAgainst(o.value); void load(o.value); }}
                  className={`rounded-md border px-3 py-2 text-left text-sm ${against === o.value ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40' : 'border-gray-200 dark:border-border hover:border-blue-300'}`}>
                  {o.label}{o.recommended && <span className="ml-1 text-xs text-blue-600">· suggested</span>}
                </button>
              ))}
            </div>
          </Field>
          <Field label={`Items · total ${money(res.claim.claimAmount)}`}>
            <ul className="space-y-1 text-sm">{items.map((i, n) => <li key={n} className="flex justify-between gap-3"><span>{i.item}<span className="text-xs text-gray-500"> {i.notes}</span></span><span>{money(i.cost)}</span></li>)}</ul>
          </Field>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-gray-500"><span>Claim text {res.ai ? '(AI)' : '(template)'}</span>{busy && <Sparkles className="h-3 w-3 animate-pulse" />}</div>
            <TextArea rows={12} value={draft} onChange={(e) => setDraft(e.target.value)} />
          </div>
        </>
      )}
    </Drawer>
  );
}
