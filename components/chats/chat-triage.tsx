'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ClipboardPlus, Link2, Sparkles, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { opsApi } from '@/lib/ops-api';
import { ActionButton, CopyButton, Drawer, Field, Pill, Spinner, StatusPill } from '@/components/ops/ui';
import { ago, titleCase } from '@/components/ops/format';
import type { Conversation, ReservationConversation } from '@/lib/conversations-api';

export type TeamMember = { id: string; name: string; email: string };

export const PRIORITY_STYLE: Record<string, { label: string; dot: string; tone: string }> = {
  critical: { label: 'Critical', dot: 'bg-red-500', tone: 'critical' },
  high: { label: 'High', dot: 'bg-orange-500', tone: 'high' },
  normal: { label: 'Normal', dot: 'bg-gray-300 dark:bg-gray-600', tone: 'normal' },
  low: { label: 'Can wait', dot: 'bg-emerald-400', tone: 'closed' },
};

export function conversationKey(c: Conversation) {
  return c.type === 'reservation' ? ((c as ReservationConversation).conversationId ?? c.id) : ((c as any).hospitableInquiryId ?? c.id);
}

export function guestNameOf(c: Conversation) {
  try {
    const g = c.guestData ? JSON.parse(c.guestData) : null;
    const n = g ? `${g.first_name ?? ''} ${g.last_name ?? ''}`.trim() : '';
    return n || (c as any).guestName || 'Guest';
  } catch { return (c as any).guestName || 'Guest'; }
}

/** Dense, one-line chat row: priority, who is waiting, how long, who owns it. */
export function CompactChatRow({ c, team, onOpen, onTriage, onChanged }: {
  c: Conversation; team: TeamMember[]; onOpen: () => void; onTriage: () => void; onChanged: () => void;
}) {
  const r = c as ReservationConversation & { priority?: string | null; priorityReason?: string | null; assignedToId?: string | null; lastMessageSenderType?: string | null; unread?: boolean };
  const p = PRIORITY_STYLE[r.priority ?? 'normal'] ?? PRIORITY_STYLE.normal;
  const awaiting = r.lastMessageSenderType === 'guest';
  const isRes = c.type === 'reservation';
  return (
    <div onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className={`group flex cursor-pointer items-center gap-3 border-b border-gray-100 dark:border-border px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-muted/40 ${awaiting ? 'bg-amber-50/40 dark:bg-amber-950/10' : ''}`}>
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${p.dot}`} title={`${p.label}${r.priorityReason ? ` — ${r.priorityReason}` : ''}`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={`truncate ${r.unread ? 'font-semibold' : 'font-medium'}`}>{guestNameOf(c)}</span>
          {r.priority && r.priority !== 'normal' && <StatusPill value={p.tone} label={p.label} />}
          <span className="hidden truncate text-xs text-gray-500 sm:inline">{r.propertyName ?? (isRes ? '' : 'Inquiry')}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span className="capitalize">{c.platform}</span>
          <span>·</span>
          <span>{isRes ? (r.arrivalDate ? `${new Date(r.arrivalDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} → ${r.departureDate ? new Date(r.departureDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}` : titleCase(r.status ?? '')) : 'Inquiry'}</span>
          {r.priorityReason && <span className="hidden truncate md:inline">· {r.priorityReason}</span>}
        </div>
      </div>
      <div className="w-28 shrink-0 text-right text-xs">
        {awaiting ? <span className="font-medium text-amber-700 dark:text-amber-400">Waiting {ago(c.lastMessageAt).replace(' ago', '')}</span> : <span className="text-gray-500">{ago(c.lastMessageAt)}</span>}
      </div>
      {isRes && (
        <select value={r.assignedToId ?? ''} onClick={(e) => e.stopPropagation()}
          onChange={async (e) => {
            try { await opsApi.updateChat(conversationKey(c), { assignedToId: e.target.value || null }); toast.success(e.target.value ? 'Assigned' : 'Unassigned'); onChanged(); }
            catch { toast.error('Could not assign'); }
          }}
          className="hidden w-36 shrink-0 rounded border border-gray-200 dark:border-border bg-transparent px-1.5 py-1 text-xs md:block">
          <option value="">Unassigned</option>
          {team.map((m) => <option key={m.id} value={m.id}>{m.name || m.email}</option>)}
        </select>
      )}
      <button type="button" onClick={(e) => { e.stopPropagation(); onTriage(); }} title="AI triage: summary, priority, tasks"
        className="shrink-0 rounded p-1.5 text-gray-400 hover:bg-violet-50 hover:text-violet-600 dark:hover:bg-violet-950/40">
        <Sparkles className="h-4 w-4" />
      </button>
    </div>
  );
}

/** AI triage: summary, critical vs can-wait, suggested tasks with a handyman, portal link. */
export function ChatTriageDrawer({ conversationId, team, onClose, onChanged }: { conversationId: string; team: TeamMember[]; onClose: () => void; onChanged?: () => void }) {
  const [t, setT] = useState<any>(null);
  const [portal, setPortal] = useState<string | null>(null);
  const [created, setCreated] = useState<Set<number>>(new Set());
  const [assignees, setAssignees] = useState<Record<number, string>>({});
  useEffect(() => {
    opsApi.triage(conversationId).then((r: any) => {
      setT(r);
      setAssignees(Object.fromEntries((r.tasks ?? []).map((x: any, i: number) => [i, x.suggestedAssignee?.id ?? ''])));
      if (r.reservationId) opsApi.portalLink(r.reservationId).then((p) => setPortal(`${window.location.origin}${p.path}`)).catch(() => {});
    }).catch(() => { toast.error('Triage failed'); onClose(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);
  const p = t ? PRIORITY_STYLE[t.priority] ?? PRIORITY_STYLE.normal : null;
  return (
    <Drawer open onClose={onClose} title={t ? `${t.guestName ?? 'Guest'}${t.propertyName ? ` · ${t.propertyName}` : ''}` : 'Triage'} subtitle="AI read of the conversation — what matters, how urgent, and who should handle it"
      footer={<Link href={`/chats/conversation/${encodeURIComponent(conversationId)}`} className="text-sm text-blue-600 hover:underline">Open conversation →</Link>}>
      {!t ? <div className="flex items-center gap-2 text-sm text-gray-500"><Spinner /> Reading the conversation…</div> : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill value={p!.tone} label={p!.label} />
            {t.awaitingReply ? <Pill tone={t.canWait ? 'gray' : 'amber'}>{t.canWait ? 'Guest acknowledged — can wait' : 'Awaiting our reply'}</Pill> : <Pill tone="gray">We replied last</Pill>}
            {t.ai && <Pill tone="violet">AI</Pill>}
          </div>
          <Field label="Summary"><p className="text-sm leading-relaxed">{t.summary}</p></Field>
          <Field label="Priority">
            <div className="flex flex-wrap gap-2">
              {Object.entries(PRIORITY_STYLE).map(([k, v]) => (
                <button key={k} type="button" onClick={async () => { await opsApi.updateChat(conversationId, { priority: k, priorityReason: t.priorityReason }); setT({ ...t, priority: k }); toast.success(`Marked ${v.label.toLowerCase()}`); onChanged?.(); }}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${t.priority === k ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40' : 'border-gray-200 dark:border-border'}`}>
                  <span className={`h-2 w-2 rounded-full ${v.dot}`} />{v.label}
                </button>
              ))}
            </div>
            {t.priorityReason && <p className="mt-1 text-xs text-gray-500">{t.priorityReason}</p>}
          </Field>
          {t.signals?.length > 0 && (
            <Field label="Detected">
              <ul className="space-y-1 text-sm">{t.signals.map((s: any, i: number) => <li key={i} className="flex items-center gap-2"><AlertTriangle className={`h-3.5 w-3.5 ${s.severity === 'high' ? 'text-red-500' : 'text-amber-500'}`} />{s.summary} <span className="text-xs text-gray-500">{titleCase(s.type)}</span></li>)}</ul>
            </Field>
          )}
          <Field label="Suggested tasks">
            {!t.tasks?.length ? <p className="text-sm text-gray-500">Nothing to fix in this conversation.</p> : (
              <div className="space-y-2">
                {t.tasks.map((task: any, i: number) => (
                  <div key={i} className="rounded-md border border-gray-200 dark:border-border p-3">
                    <div className="flex items-start gap-2"><Wrench className="mt-0.5 h-4 w-4 text-gray-400" /><div className="flex-1"><div className="text-sm font-medium">{task.title}</div><div className="text-xs text-gray-500">{titleCase(task.category)} · {titleCase(task.severity)}{task.suggestedAssignee ? ` · suggested: ${task.suggestedAssignee.name}${task.suggestedAssignee.jobTitle ? ` (${task.suggestedAssignee.jobTitle})` : ''}` : ''}</div></div></div>
                    <div className="mt-2 flex items-center gap-2">
                      <select value={assignees[i] ?? ''} onChange={(e) => setAssignees({ ...assignees, [i]: e.target.value })} disabled={created.has(i)}
                        className="flex-1 rounded border border-gray-200 dark:border-border bg-transparent px-2 py-1 text-xs">
                        <option value="">Unassigned</option>
                        {team.map((m) => <option key={m.id} value={m.id}>{m.name || m.email}</option>)}
                      </select>
                      <ActionButton disabled={created.has(i)} onClick={async () => {
                        await opsApi.createTask(conversationId, { title: task.title, category: task.category, severity: task.severity, assigneeId: assignees[i] || undefined, description: t.summary });
                        setCreated(new Set([...created, i])); toast.success('Task created in Maintenance & issues'); onChanged?.();
                      }}><ClipboardPlus /> {created.has(i) ? 'Created' : 'Create task'}</ActionButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Field>
          {portal && (
            <Field label="Guest portal">
              <div className="flex items-center gap-2 text-xs"><Link2 className="h-3.5 w-3.5 text-gray-400" /><span className="truncate">{portal}</span><CopyButton text={portal} /></div>
            </Field>
          )}
        </>
      )}
    </Drawer>
  );
}
