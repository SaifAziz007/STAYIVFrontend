'use client';

import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Clock, LogOut, MapPin, Phone, Tv, Wifi } from 'lucide-react';
import { publicApi } from '@/lib/ops-api';

const text = (v: unknown): string => (v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.map(text).filter(Boolean).join(', ') : typeof v === 'object' ? Object.values(v as object).map(text).filter(Boolean).join(' · ') : String(v));

function TvScreen() {
  const { token } = useParams<{ token: string }>();
  const reservation = useSearchParams().get('reservation') ?? undefined;
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const load = () => publicApi.tv(token, reservation).then(setD).catch(() => setErr('Screen not found'));
    void load();
    const refresh = setInterval(load, 10 * 60_000);
    const tick = setInterval(() => setNow(new Date()), 15_000);
    return () => { clearInterval(refresh); clearInterval(tick); };
  }, [token, reservation]);

  if (err) return <div className="flex h-screen items-center justify-center bg-black text-2xl text-white/60">{err}</div>;
  if (!d) return <div className="h-screen bg-black" />;
  const light = d.screen?.theme === 'light';
  const fg = light ? 'text-gray-900' : 'text-white';
  const card = light ? 'bg-white/80 border-gray-200' : 'bg-white/10 border-white/15';
  const places = [...(d.recommendations?.partners ?? []), ...(d.recommendations?.restaurants ?? []), ...(d.recommendations?.attractions ?? [])].slice(0, 4);
  const tz = d.property?.timezone;
  const time = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: tz });
  const date = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: tz });

  return (
    <div className={`relative h-screen overflow-hidden ${light ? 'bg-gray-100' : 'bg-gray-950'} ${fg}`}>
      {d.property?.picture && <img src={d.property.picture} alt="" className={`absolute inset-0 h-full w-full object-cover ${light ? 'opacity-25' : 'opacity-30'}`} />}
      <div className={`absolute inset-0 ${light ? 'bg-gradient-to-br from-white/70 to-white/30' : 'bg-gradient-to-br from-black/80 via-black/50 to-black/20'}`} />
      <div className="relative flex h-full flex-col p-[4vw]">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[1.6vw] opacity-70">{d.property?.name}{d.property?.city ? ` · ${d.property.city}` : ''}</p>
            <h1 className="mt-2 text-[5vw] font-bold leading-tight">{d.guest?.firstName ? `Welcome, ${d.guest.firstName}` : 'Welcome'}</h1>
            {d.guest && <p className="mt-1 text-[1.6vw] opacity-80">We hope you love your {d.guest.nights}-night stay.</p>}
          </div>
          <div className="text-right"><div className="text-[4vw] font-light tabular-nums">{time}</div><div className="text-[1.4vw] opacity-70">{date}</div></div>
        </div>
        <div className="mt-auto grid grid-cols-3 gap-[2vw]">
          {d.wifi && (
            <div className={`rounded-[1.5vw] border p-[2vw] backdrop-blur ${card}`}>
              <div className="flex items-center gap-[0.8vw] text-[1.3vw] opacity-70"><Wifi className="h-[1.6vw] w-[1.6vw]" />Wi-Fi</div>
              <div className="mt-[1vw] text-[2vw] font-semibold">{d.wifi.ssid}</div>
              <div className="font-mono text-[1.8vw] opacity-90">{d.wifi.password}</div>
            </div>
          )}
          <div className={`rounded-[1.5vw] border p-[2vw] backdrop-blur ${card}`}>
            <div className="flex items-center gap-[0.8vw] text-[1.3vw] opacity-70"><LogOut className="h-[1.6vw] w-[1.6vw]" />Check-out</div>
            <div className="mt-[1vw] text-[2vw] font-semibold">{d.guest?.checkOut ? new Date(d.guest.checkOut).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) : 'Check-out'} · {d.checkout?.time}</div>
            <ul className="mt-[0.5vw] space-y-[0.2vw] text-[1.2vw] opacity-80">{(d.checkout?.checklist ?? []).slice(0, 4).map((c: any, i: number) => <li key={i}>• {text(c)}</li>)}</ul>
          </div>
          <div className={`rounded-[1.5vw] border p-[2vw] backdrop-blur ${card}`}>
            <div className="flex items-center gap-[0.8vw] text-[1.3vw] opacity-70"><MapPin className="h-[1.6vw] w-[1.6vw]" />Nearby favourites</div>
            <ul className="mt-[1vw] space-y-[0.5vw] text-[1.3vw]">{places.map((p: any, i: number) => <li key={i}><span className="font-medium">{text(p.name ?? p)}</span>{p.discountCode && <span className="ml-2 rounded bg-emerald-500/20 px-2 font-mono text-[1vw]">{p.discountCode}</span>}</li>)}</ul>
          </div>
        </div>
        <div className="mt-[2vw] flex items-center gap-[3vw] text-[1.2vw] opacity-70">
          {d.quietHours && <span className="flex items-center gap-[0.6vw]"><Clock className="h-[1.3vw] w-[1.3vw]" />Quiet hours {text(d.quietHours.quietHours ?? d.quietHours)}</span>}
          {d.tv && <span className="flex items-center gap-[0.6vw]"><Tv className="h-[1.3vw] w-[1.3vw]" />{text(d.tv.streamingServices ?? d.tv.instructions ?? d.tv)}</span>}
          {d.support && <span className="flex items-center gap-[0.6vw]"><Phone className="h-[1.3vw] w-[1.3vw]" />{text(d.support.phone ?? d.support)}</span>}
        </div>
      </div>
    </div>
  );
}

export default function TvPage() {
  return <Suspense fallback={<div className="h-screen bg-black" />}><TvScreen /></Suspense>;
}
