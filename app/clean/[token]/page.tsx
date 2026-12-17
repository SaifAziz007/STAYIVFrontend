'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertTriangle, Camera, CheckCircle2, KeyRound, Loader2, MapPin, Send } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { publicApi } from '@/lib/ops-api';

/** Shrink a phone photo to ≤1600px JPEG so uploads stay small on mobile data. */
async function toDataUrl(file: File): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = URL.createObjectURL(file);
  });
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return c.toDataURL('image/jpeg', 0.72);
}

export default function CleanerUploadPage() {
  const { token } = useParams<{ token: string }>();
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');
  const [counts, setCounts] = useState<Record<string, Record<string, string>>>({});
  const [roomResult, setRoomResult] = useState<Record<string, any>>({});
  const [busyRoom, setBusyRoom] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [done, setDone] = useState<any>(null);
  const load = () => publicApi.clean(token).then((r: any) => {
    setD(r);
    const init: Record<string, Record<string, string>> = {};
    for (const c of (r.task.checklist ?? []) as any[]) { init[c.room] ??= {}; init[c.room][c.item] = c.counted == null ? '' : String(c.counted); }
    setCounts(init);
    if (['submitted', 'flagged', 'approved'].includes(r.task.status)) setDone({ task: r.task, inspection: { summary: r.task.aiSummary } });
  }).catch(() => setErr('This cleaning link is invalid or has expired.'));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [token]);

  const rooms: string[] = useMemo(() => {
    const fromChecklist = [...new Set(((d?.task?.checklist ?? []) as any[]).map((c) => c.room))];
    return fromChecklist.length ? fromChecklist : d?.rooms?.length ? d.rooms : ['Bedroom 1', 'Bathroom 1', 'Kitchen', 'Living room'];
  }, [d]);
  const numeric = (room: string) => Object.fromEntries(Object.entries(counts[room] ?? {}).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]));

  if (err) return <div className="flex min-h-screen items-center justify-center bg-gray-50 p-6 text-center text-gray-600">{err}</div>;
  if (!d) return <div className="flex min-h-screen items-center justify-center bg-gray-50 text-gray-400"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  const t = d.task; const p = d.property;
  const photosFor = (room: string) => (t.photos ?? []).filter((ph: any) => ph.room === room).length + (roomResult[room] ? 1 : 0);

  if (done) {
    const flagged = (done.inspection?.flags?.length ?? done.task?.flagsCount ?? 0) > 0;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-gray-50 p-6 text-center">
        {flagged ? <AlertTriangle className="h-12 w-12 text-amber-500" /> : <CheckCircle2 className="h-12 w-12 text-emerald-500" />}
        <h1 className="text-xl font-semibold">{flagged ? 'Submitted — a few things to fix' : 'All done — thank you!'}</h1>
        {done.inspection?.summary && <p className="max-w-md text-sm text-gray-600">{done.inspection.summary}</p>}
        {done.inspection?.flags?.length > 0 && <ul className="max-w-md space-y-1 text-left text-sm text-amber-800">{done.inspection.flags.map((f: any, i: number) => <li key={i}>• {f.note ?? `${f.room}: ${f.item} ${f.counted}/${f.expected}`}</li>)}</ul>}
        <p className="text-xs text-gray-400">{p.name} · {new Date(t.scheduledFor).toLocaleDateString()}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-28 text-gray-900">
      <Toaster position="top-center" richColors />
      <header className="bg-white p-4 shadow-sm">
        <p className="text-xs uppercase tracking-wide text-gray-500">{t.type?.replace('_', ' ')} · {new Date(t.scheduledFor).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
        <h1 className="text-xl font-bold">{p.name}</h1>
        {p.address && <p className="flex items-center gap-1 text-sm text-gray-600"><MapPin className="h-4 w-4" />{p.address}</p>}
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {p.accessCode && <span className="flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-blue-800"><KeyRound className="h-4 w-4" />Code <b className="font-mono">{p.accessCode}</b></span>}
          {p.lockbox && <span className="rounded-lg bg-gray-100 px-2.5 py-1">Lockbox: {p.lockbox}</span>}
          {t.nextGuestName && <span className="rounded-lg bg-violet-50 px-2.5 py-1 text-violet-800">Next guest: {t.nextGuestName}</span>}
        </div>
      </header>
      <main className="mx-auto max-w-xl space-y-3 p-3">
        <p className="px-1 text-sm text-gray-600">For each room: count the items, take a photo, and upload. AI checks each room against the property standard.</p>
        {rooms.map((room) => {
          const items = ((t.checklist ?? []) as any[]).filter((c) => c.room === room);
          const res = roomResult[room];
          return (
            <section key={room} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-semibold">{room}</h2>
                {photosFor(room) > 0 && <span className="text-xs text-emerald-700">{photosFor(room)} photo{photosFor(room) > 1 ? 's' : ''}</span>}
              </div>
              {items.length > 0 && (
                <div className="mb-3 space-y-1.5">
                  {items.map((c) => (
                    <label key={c.item} className="flex items-center justify-between gap-3 text-sm">
                      <span>{c.item} <span className="text-xs text-gray-400">need {c.expected}</span></span>
                      <input inputMode="numeric" value={counts[room]?.[c.item] ?? ''} placeholder="#"
                        onChange={(e) => setCounts({ ...counts, [room]: { ...counts[room], [c.item]: e.target.value.replace(/\D/g, '') } })}
                        className={`w-16 rounded-lg border px-2 py-1.5 text-center ${counts[room]?.[c.item] !== '' && Number(counts[room]?.[c.item]) < c.expected ? 'border-amber-400 bg-amber-50' : 'border-gray-300'}`} />
                    </label>
                  ))}
                </div>
              )}
              <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed py-3 text-sm font-medium ${busyRoom === room ? 'border-gray-200 text-gray-400' : 'border-blue-300 text-blue-700 active:bg-blue-50'}`}>
                {busyRoom === room ? <><Loader2 className="h-4 w-4 animate-spin" />Checking…</> : <><Camera className="h-5 w-5" />Take / upload photo</>}
                <input type="file" accept="image/*" capture="environment" className="hidden" disabled={busyRoom === room} onChange={async (e) => {
                  const file = e.target.files?.[0]; e.target.value = '';
                  if (!file) return;
                  setBusyRoom(room);
                  try {
                    const data = await toDataUrl(file);
                    const r: any = await publicApi.cleanPhoto(token, { room, data, counts: numeric(room) });
                    setRoomResult({ ...roomResult, [room]: r });
                    if (r.aiStatus === 'flag') toast.warning(`${room}: something is missing`); else toast.success(`${room} looks good`);
                  } catch { toast.error('Upload failed — check your connection and try again'); }
                  finally { setBusyRoom(null); }
                }} />
              </label>
              {res && (
                <ul className={`mt-2 space-y-1 rounded-lg p-2 text-xs ${res.aiStatus === 'flag' ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
                  {res.findings.map((f: any, i: number) => <li key={i}>{res.aiStatus === 'flag' ? '⚠ ' : '✓ '}{f.note}</li>)}
                </ul>
              )}
            </section>
          );
        })}
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-2 font-semibold">Notes for the host</h2>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Damage, missing items, maintenance needed…" className="w-full rounded-lg border border-gray-300 p-2 text-sm" />
        </section>
      </main>
      <div className="fixed bottom-0 left-0 right-0 border-t border-gray-200 bg-white p-3">
        <button className="mx-auto flex w-full max-w-xl items-center justify-center gap-2 rounded-xl bg-gray-900 py-3 font-medium text-white" onClick={async () => {
          try {
            const all = Object.fromEntries(rooms.map((r) => [r, numeric(r)]));
            const r: any = await publicApi.cleanSubmit(token, { notes: notes || undefined, counts: all });
            setDone(r);
          } catch { toast.error('Could not submit — try again'); }
        }}><Send className="h-4 w-4" />Submit turnover</button>
      </div>
    </div>
  );
}
