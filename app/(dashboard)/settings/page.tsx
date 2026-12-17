'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Check,
  Copy,
  Link2,
  Loader2,
  RefreshCw,
  Unlink,
  Webhook,
  X,
  AlertTriangle,
} from 'lucide-react';
import { authApi } from '@/lib/auth';
import { usePageHeader } from '@/components/layout/page-header-context';
import {
  integrationsApi,
  PROVIDER_COLORS,
  type IntegrationsStatus,
  type PmsProvider,
  type ProviderStatus,
} from '@/lib/integrations-api';

type Notice = { kind: 'error' | 'success'; text: string } | null;

function errorText(error: unknown, fallback: string): string {
  const e = error as { response?: { data?: { message?: string | string[] } }; message?: string };
  const msg = e?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return msg || e?.message || fallback;
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : '—';
}

const PROVIDER_BLURB: Record<PmsProvider, string> = {
  hospitable: 'Airbnb, Vrbo, Booking.com and direct bookings managed in Hospitable.',
  guesty: 'Listings, reservations and the unified inbox from Guesty.',
  hostaway: 'Listings, reservations and guest conversations from Hostaway.',
};

export default function IntegrationsSettingsPage() {
  const [data, setData] = useState<IntegrationsStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  usePageHeader({
    title: 'Integrations',
    description: 'Connect Hospitable, Guesty or Hostaway to sync properties, reservations and guest messages',
  });

  const load = useCallback(async () => {
    try {
      const res = await integrationsApi.list();
      setData(res);
      return res;
    } catch (error) {
      setNotice({ kind: 'error', text: errorText(error, 'Failed to load integrations') });
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll while a background sync is running so progress stays live.
  const watchSync = useCallback(() => {
    if (pollRef.current) return;
    pollRef.current = setInterval(async () => {
      const res = await load();
      if (!res || res.syncJob?.status !== 'running') {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = null;
      }
    }, 3000);
  }, [load]);

  useEffect(() => {
    void load().then((res) => {
      if (res?.syncJob?.status === 'running') watchSync();
    });
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [load, watchSync]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const job = data?.syncJob;

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl space-y-6">
      {authApi.getUser()?.role === 'ADMIN' && (
        <p>
          <Link
            href="/settings/team"
            className="text-sm font-medium text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 hover:underline"
          >
            Manage team members →
          </Link>
        </p>
      )}

      {notice && (
        <div
          className={
            notice.kind === 'error'
              ? 'p-4 bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/50 rounded-lg flex items-start'
              : 'p-4 bg-green-50 dark:bg-green-950/35 border border-green-200 dark:border-green-900/50 rounded-lg flex items-start'
          }
        >
          {notice.kind === 'error' ? (
            <X className="h-5 w-5 text-red-600 dark:text-red-400 mr-3 mt-0.5 shrink-0" />
          ) : (
            <Check className="h-5 w-5 text-green-600 dark:text-green-400 mr-3 mt-0.5 shrink-0" />
          )}
          <p className={notice.kind === 'error' ? 'text-red-800 dark:text-red-200' : 'text-green-800 dark:text-green-200'}>
            {notice.text}
          </p>
        </div>
      )}

      {job && job.status === 'running' && (
        <div className="p-4 rounded-lg border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/35 flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400 shrink-0" />
          <div className="text-sm text-blue-900 dark:text-blue-100">
            Syncing{job.phase ? ` (${job.phase.replace(':', ' · ')})` : ''} — {job.propertiesSynced} properties,{' '}
            {job.reservationsSynced} reservations, {job.inquiriesSynced} inquiries, {job.messagesSynced} messages
          </div>
        </div>
      )}
      {job && job.status !== 'running' && job.error && (
        <div className="p-4 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/35 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-900 dark:text-amber-100">Last sync: {job.error}</p>
        </div>
      )}

      {data && !data.publicApiUrlConfigured && (
        <p className="text-xs text-muted-foreground">
          Tip: set <code className="font-mono">PUBLIC_API_URL</code> on the backend (e.g.
          https://api.example.com/api) so Guesty and Hostaway webhooks can be registered for real-time
          updates. Without it StayIV still syncs every 30 minutes.
        </p>
      )}

      {data?.providers.map((p) => (
        <ProviderCard
          key={p.provider}
          status={p}
          onChanged={async (text, kind = 'success', syncStarted = false) => {
            setNotice(text ? { kind, text } : null);
            const res = await load();
            if (syncStarted || res?.syncJob?.status === 'running') watchSync();
          }}
        />
      ))}
    </div>
  );
}

function ProviderCard({
  status,
  onChanged,
}: {
  status: ProviderStatus;
  onChanged: (text: string | null, kind?: 'error' | 'success', syncStarted?: boolean) => Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [secret, setSecret] = useState('');
  const [copied, setCopied] = useState(false);
  const p = status.provider;

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (error) {
      await onChanged(errorText(error, 'Request failed'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const allFilled = status.credentialFields.every((f) => (values[f.key] ?? '').trim());

  const connect = () =>
    run('connect', async () => {
      const res = await integrationsApi.connect(p, values);
      setValues({});
      const webhookNote =
        res.webhookStatus === 'error' && res.webhookError ? ` Webhooks: ${res.webhookError}` : '';
      await onChanged(`${res.message}${webhookNote}`, 'success', true);
    });

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* URL is visible and selectable */
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 flex-wrap">
          <span className={`px-2 py-0.5 rounded-md text-sm ${PROVIDER_COLORS[p]}`}>{status.label}</span>
          {status.connected ? (
            <Badge variant={status.status === 'error' ? 'destructive' : 'secondary'} className="ml-auto">
              {status.status === 'error' ? 'Needs attention' : 'Connected'}
            </Badge>
          ) : (
            <Badge variant="outline" className="ml-auto">
              Not connected
            </Badge>
          )}
        </CardTitle>
        <CardDescription>{PROVIDER_BLURB[p]}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {!status.connected ? (
          <div className="space-y-3">
            {status.credentialFields.map((field) => (
              <div key={field.key} className="space-y-1">
                <label htmlFor={`${p}-${field.key}`} className="text-sm font-medium text-foreground">
                  {field.label}
                </label>
                <Input
                  id={`${p}-${field.key}`}
                  type={field.secret ? 'password' : 'text'}
                  autoComplete="off"
                  value={values[field.key] ?? ''}
                  onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && allFilled) void connect();
                  }}
                  disabled={busy === 'connect'}
                />
                {field.help && <p className="text-xs text-muted-foreground">{field.help}</p>}
              </div>
            ))}
            <Button onClick={() => void connect()} disabled={!allFilled || busy === 'connect'} className="w-full">
              {busy === 'connect' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying credentials…
                </>
              ) : (
                <>
                  <Link2 className="mr-2 h-4 w-4" />
                  Connect {status.label}
                </>
              )}
            </Button>
            {p === 'guesty' && (
              <p className="text-xs text-muted-foreground">
                Guesty allows only 5 access-token requests per day per client ID; StayIV stores and reuses
                one token, so avoid reconnecting repeatedly.
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="Properties" value={String(status.propertiesCount)} />
              <Stat label="Connected" value={formatDate(status.connectedAt)} />
              <Stat label="Last full sync" value={formatDate(status.lastSyncedAt)} />
              <Stat label="Last check" value={formatDate(status.lastReconciledAt)} />
            </div>
            {status.accountName || status.accountId ? (
              <p className="text-xs text-muted-foreground">
                Account: {status.accountName || status.accountId}
              </p>
            ) : null}
            {status.lastError && (
              <div className="p-3 rounded-md border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/35 text-sm text-red-800 dark:text-red-200">
                {status.lastError}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!!busy}
                onClick={() =>
                  void run('props', async () => {
                    const res = await integrationsApi.sync(p, 'properties');
                    await onChanged(`Synced ${res.propertiesSynced ?? 0} ${status.label} properties.`);
                  })
                }
              >
                {busy === 'props' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                Re-sync properties
              </Button>
              <Button
                variant="outline"
                disabled={!!busy}
                onClick={() =>
                  void run('full', async () => {
                    const res = await integrationsApi.sync(p, 'all');
                    await onChanged(
                      res.status === 'running'
                        ? 'A sync is already running.'
                        : `Full ${status.label} sync started (properties, reservations, messages).`,
                      'success',
                      true,
                    );
                  })
                }
              >
                {busy === 'full' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                Full sync
              </Button>
              <Button
                variant="destructive"
                className="ml-auto"
                disabled={!!busy}
                onClick={() => {
                  if (!confirm(`Disconnect ${status.label}? Synced data stays in StayIV.`)) return;
                  void run('disconnect', async () => {
                    await integrationsApi.disconnect(p);
                    await onChanged(`${status.label} disconnected.`);
                  });
                }}
              >
                {busy === 'disconnect' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Unlink className="mr-2 h-4 w-4" />}
                Disconnect
              </Button>
            </div>

            {/* Webhooks */}
            <div className="rounded-lg border border-border p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Webhook className="h-4 w-4" />
                <span className="text-sm font-semibold">Real-time updates (webhooks)</span>
                <Badge
                  variant={
                    status.webhook.status === 'registered'
                      ? 'default'
                      : status.webhook.status === 'error'
                        ? 'destructive'
                        : 'secondary'
                  }
                  className="ml-auto"
                >
                  {status.webhook.status === 'registered'
                    ? 'Active'
                    : status.webhook.status === 'manual'
                      ? 'Set up in Hospitable'
                      : status.webhook.status === 'error'
                        ? 'Not active'
                        : 'Not configured'}
                </Badge>
              </div>

              {status.webhook.autoRegistration ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    StayIV registers its webhook in {status.label} automatically and verifies every delivery
                    {p === 'guesty' ? ' (Svix signature)' : ' (HTTP basic auth)'}.
                  </p>
                  {status.webhook.error && (
                    <p className="text-xs text-red-700 dark:text-red-300">{status.webhook.error}</p>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!busy}
                    onClick={() =>
                      void run('webhooks', async () => {
                        const res = await integrationsApi.registerWebhooks(p);
                        await onChanged(
                          res.success ? 'Webhooks registered.' : res.error || 'Webhook registration failed',
                          res.success ? 'success' : 'error',
                        );
                      })
                    }
                  >
                    {busy === 'webhooks' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {status.webhook.status === 'registered' ? 'Re-register webhooks' : 'Register webhooks'}
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">
                    In Hospitable go to Apps → Webhooks, add this URL and select the Reservations, Messages,
                    Properties and Reviews events. Then paste the signing secret Hospitable shows below so
                    StayIV can verify deliveries.
                  </p>
                  {status.webhook.url ? (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 p-2.5 bg-muted rounded-md font-mono text-xs break-all">
                        {status.webhook.url}
                      </div>
                      <Button type="button" variant="ghost" size="sm" onClick={() => void copy(status.webhook.url!)}>
                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      Set PUBLIC_API_URL on the backend to show your webhook URL.
                    </p>
                  )}
                  <div className="flex gap-2">
                    <Input
                      type="password"
                      placeholder={status.webhook.hasSecret ? 'Signing secret saved — paste to replace' : 'Webhook signing secret'}
                      value={secret}
                      onChange={(e) => setSecret(e.target.value)}
                    />
                    <Button
                      variant="outline"
                      disabled={!secret.trim() || !!busy}
                      onClick={() =>
                        void run('secret', async () => {
                          await integrationsApi.setWebhookSecret(p, secret.trim());
                          setSecret('');
                          await onChanged('Webhook signing secret saved.');
                        })
                      }
                    >
                      Save
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Webhooks already pointing at the older /webhooks/hospitable URLs keep working.
                  </p>
                </>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 bg-muted rounded-lg border border-transparent dark:border-border">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-medium text-foreground mt-0.5">{value}</div>
    </div>
  );
}
