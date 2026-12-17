'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CalendarDays, Car, Check, CreditCard, FileSignature, KeyRound, LifeBuoy, Lock, MapPin, ShoppingBag, Wifi } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { publicApi } from '@/lib/ops-api';

const money = (n: number) => `$${Number(n ?? 0).toFixed(Number(n) % 1 ? 2 : 0)}`;
const day = (d?: string) => (d ? new Date(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : '');
const text = (v: unknown): string => (v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.map(text).filter(Boolean).join(', ') : typeof v === 'object' ? Object.values(v as object).map(text).filter(Boolean).join(' · ') : String(v));

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-gray-900">{icon}{title}</h2>
      <div className="space-y-2 text-sm text-gray-700">{children}</div>
    </section>
  );
}

export default function GuestPortalPage() {
  const { token } = useParams<{ token: string }>();
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');
  const [buying, setBuying] = useState<any | null>(null);
  const [signing, setSigning] = useState<any | null>(null);
  const load = () => publicApi.portal(token).then(setD).catch(() => setErr('This guest portal link is invalid or has expired.'));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [token]);

  if (err) return <div className="flex min-h-screen items-center justify-center bg-gray-50 p-6 text-center text-gray-600">{err}</div>;
  if (!d) return <div className="flex min-h-screen items-center justify-center bg-gray-50 text-gray-400">Loading your stay…</div>;
  const { reservation: r, property: p, checkIn, guidebook: g, offers, forms, recommendations, support } = d;
  const pending = forms.filter((f: any) => f.status !== 'signed');
  const first = r?.guestName?.split(' ')[0];

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Toaster position="top-center" richColors />
      {d.demo && <div className="bg-amber-100 px-4 py-2 text-center text-xs text-amber-900">Demo portal — payments are simulated and nothing is charged.</div>}
      <header className="relative h-56 overflow-hidden bg-gray-200 sm:h-72">
        {p.picture && <img src={p.picture} alt="" className="h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 mx-auto max-w-3xl p-5 text-white">
          <p className="text-sm opacity-90">{first ? `Welcome, ${first}` : 'Welcome'}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{p.name}</h1>
          {p.address && <p className="mt-1 flex items-center gap-1 text-sm opacity-90"><MapPin className="h-4 w-4" />{p.address}</p>}
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
        {r && (
          <div className="grid grid-cols-3 gap-3 rounded-2xl bg-white p-4 text-center shadow-sm">
            <div><div className="text-xs text-gray-500">Check-in</div><div className="font-semibold">{day(r.checkIn)}</div><div className="text-xs text-gray-500">{p.checkInTime ? `from ${p.checkInTime}` : ''}</div></div>
            <div><div className="text-xs text-gray-500">Check-out</div><div className="font-semibold">{day(r.checkOut)}</div><div className="text-xs text-gray-500">{p.checkOutTime ? `by ${p.checkOutTime}` : ''}</div></div>
            <div><div className="text-xs text-gray-500">Nights</div><div className="font-semibold">{r.nights}</div><div className="text-xs text-gray-500">{r.code}</div></div>
          </div>
        )}

        {pending.length > 0 && (
          <Section icon={<FileSignature className="h-5 w-5 text-amber-600" />} title={`Before you arrive · ${pending.length} form${pending.length > 1 ? 's' : ''} to complete`}>
            {forms.map((f: any) => (
              <div key={f.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 p-3">
                <div><div className="font-medium">{f.name}</div><div className="text-xs text-gray-500">{f.description}</div></div>
                {f.status === 'signed' ? <span className="flex items-center gap-1 text-xs font-medium text-emerald-700"><Check className="h-4 w-4" />Signed</span>
                  : <button onClick={() => setSigning(f)} className="rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-medium text-white">Review & sign</button>}
              </div>
            ))}
          </Section>
        )}

        <Section icon={<KeyRound className="h-5 w-5 text-blue-600" />} title="Getting in">
          {checkIn.codesVisible ? (
            checkIn.doorCode && <div className="rounded-lg bg-blue-50 p-3"><div className="text-xs text-blue-700">Door code</div><div className="font-mono text-2xl font-bold tracking-widest text-blue-900">{checkIn.doorCode}</div></div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-3 text-gray-600"><Lock className="h-4 w-4" />Your door code appears here on arrival day{pending.length ? ', once your forms are signed' : ''}.</div>
          )}
          {checkIn.instructions && <p>{text(checkIn.instructions)}</p>}
          {checkIn.unitInstructions && <p>{text(checkIn.unitInstructions)}</p>}
          {checkIn.parking && <p className="flex gap-2"><Car className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />{text(checkIn.parking)}</p>}
        </Section>

        {checkIn.wifi && (
          <Section icon={<Wifi className="h-5 w-5 text-blue-600" />} title="Wi-Fi">
            <div className="grid grid-cols-2 gap-3">
              <div><div className="text-xs text-gray-500">Network</div><div className="font-mono font-medium">{checkIn.wifi.ssid}</div></div>
              <div><div className="text-xs text-gray-500">Password</div><div className="font-mono font-medium">{checkIn.wifi.password ?? 'shown at check-in'}</div></div>
            </div>
          </Section>
        )}

        {offers.length > 0 && (
          <Section icon={<ShoppingBag className="h-5 w-5 text-violet-600" />} title="Make your stay better">
            <div className="grid gap-3 sm:grid-cols-2">
              {offers.map((o: any) => (
                <div key={o.id} className="flex flex-col rounded-xl border border-gray-100 p-4">
                  <div className="flex items-start justify-between gap-2"><span className="font-medium">{o.name}</span><span className="font-semibold">{money(o.price)}</span></div>
                  <p className="mt-1 flex-1 text-xs text-gray-500">{o.description}</p>
                  {o.purchased ? <span className="mt-3 flex items-center gap-1 text-xs font-medium text-emerald-700"><Check className="h-4 w-4" />Added to your stay</span>
                    : <button onClick={() => setBuying(o)} className="mt-3 rounded-lg bg-violet-600 py-2 text-xs font-medium text-white hover:bg-violet-700">Add for {money(o.price)}</button>}
                </div>
              ))}
            </div>
          </Section>
        )}

        {(g.rules || g.checkout?.length > 0 || g.faqs?.length > 0) && (
          <Section icon={<CalendarDays className="h-5 w-5 text-gray-600" />} title="House guide">
            {g.rules?.generalRulesSummary && <p>{text(g.rules.generalRulesSummary)}</p>}
            {g.checkout?.length > 0 && (<><div className="pt-2 font-medium">Before you leave</div><ul className="list-disc space-y-1 pl-5">{g.checkout.map((c: any, i: number) => <li key={i}>{text(c)}</li>)}</ul></>)}
            {g.faqs?.length > 0 && (<><div className="pt-2 font-medium">FAQ</div>{g.faqs.slice(0, 8).map((f: any, i: number) => <details key={i} className="rounded-lg bg-gray-50 p-2"><summary className="cursor-pointer font-medium">{f.question ?? f.q}</summary><p className="mt-1">{f.answer ?? f.a}</p></details>)}</>)}
          </Section>
        )}

        {(recommendations.partners?.length > 0 || recommendations.local) && (
          <Section icon={<MapPin className="h-5 w-5 text-emerald-600" />} title="Around you">
            {recommendations.partners?.map((pt: any) => (
              <div key={pt.id ?? pt.name} className="flex items-start justify-between gap-3 rounded-lg border border-gray-100 p-3">
                <div><div className="font-medium">{pt.name}</div><div className="text-xs text-gray-500">{pt.description ?? pt.category}</div></div>
                {pt.discountCode && <span className="rounded bg-emerald-50 px-2 py-1 font-mono text-xs text-emerald-700">{pt.discountCode}</span>}
              </div>
            ))}
            {recommendations.local?.restaurants?.slice?.(0, 5).map((x: any, i: number) => <p key={i}>🍽 {text(x.name ?? x)}{x.description ? ` — ${x.description}` : ''}</p>)}
          </Section>
        )}

        {support && (
          <Section icon={<LifeBuoy className="h-5 w-5 text-red-500" />} title="Need help?">
            <p>{text(support)}</p>
          </Section>
        )}
      </main>

      {buying && (
        <Modal onClose={() => setBuying(null)} title={`Add ${buying.name}`}>
          <p className="text-sm text-gray-600">{buying.description}</p>
          <div className="my-4 flex items-center justify-between rounded-lg bg-gray-50 p-3"><span>Total</span><span className="text-lg font-bold">{money(buying.price)}</span></div>
          <div className="mb-4 rounded-lg border border-gray-200 p-3 text-sm text-gray-500"><CreditCard className="mr-2 inline h-4 w-4" />{d.demo ? '4242 4242 4242 4242 · test card' : 'Secure checkout by Stripe'}</div>
          <button className="w-full rounded-lg bg-violet-600 py-2.5 font-medium text-white" onClick={async () => {
            try { const res: any = await publicApi.order(token, buying.id); toast.success(res.checkout?.message ?? 'Payment confirmed'); setBuying(null); void load(); }
            catch { toast.error('Payment failed — please try again'); }
          }}>Pay {money(buying.price)}</button>
        </Modal>
      )}
      {signing && <SignModal form={signing} onClose={() => setSigning(null)} onSign={async (name) => { await publicApi.sign(token, signing.id, name); toast.success('Signed — thank you!'); setSigning(null); void load(); }} />}
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-semibold">{title}</h3><button onClick={onClose} className="text-gray-400">✕</button></div>
        {children}
      </div>
    </div>
  );
}

function SignModal({ form, onClose, onSign }: { form: any; onClose: () => void; onSign: (name: string) => Promise<void> }) {
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={form.name} onClose={onClose}>
      <div className="mb-4 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm text-gray-700">{form.body || form.description || 'Please confirm you have read and agree to the house rules for this stay.'}</div>
      <label className="mb-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1" />I have read and agree to the above.</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Type your full name to sign" className="mb-1 w-full rounded-lg border border-gray-300 px-3 py-2" />
      {name && <div className="mb-3 font-[cursive] text-2xl text-blue-800">{name}</div>}
      <button disabled={!agree || !name.trim() || busy} onClick={async () => { setBusy(true); try { await onSign(name.trim()); } catch { toast.error('Could not sign — try again'); } finally { setBusy(false); } }}
        className="mt-2 w-full rounded-lg bg-gray-900 py-2.5 font-medium text-white disabled:opacity-40">Sign</button>
    </Modal>
  );
}
