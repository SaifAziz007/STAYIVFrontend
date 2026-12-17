import apiClient from './api-client';
import { getApiBaseUrl } from './webhook-urls';

export type PmsProvider = 'hospitable' | 'guesty' | 'hostaway';

export interface CredentialField {
  key: string;
  label: string;
  secret: boolean;
  help?: string;
}

export interface ProviderStatus {
  provider: PmsProvider;
  label: string;
  connected: boolean;
  status: 'connected' | 'error' | 'disconnected';
  connectedAt: string | null;
  accountId: string | null;
  accountName: string | null;
  lastSyncedAt: string | null;
  lastReconciledAt: string | null;
  lastError: string | null;
  propertiesCount: number;
  capabilities: {
    sendMessages: boolean;
    reviews: boolean;
    webhookAutoRegistration: boolean;
    separateInquiries: boolean;
  };
  credentialFields: CredentialField[];
  webhook: {
    status: 'not_configured' | 'registered' | 'manual' | 'error';
    url: string | null;
    error: string | null;
    hasSecret: boolean;
    autoRegistration: boolean;
  };
}

export interface IntegrationsStatus {
  success: boolean;
  publicApiUrlConfigured: boolean;
  syncJob: {
    status: string;
    phase: string | null;
    propertiesSynced: number;
    reservationsSynced: number;
    inquiriesSynced: number;
    messagesSynced: number;
    error: string | null;
  } | null;
  providers: ProviderStatus[];
}

export const integrationsApi = {
  async list(): Promise<IntegrationsStatus> {
    const res = await apiClient.get('/integrations');
    return res.data;
  },

  /**
   * Connect and start the initial background sync. The browser's view of the
   * API URL is sent so the backend can register webhooks when PUBLIC_API_URL
   * is not configured on the server.
   */
  async connect(provider: PmsProvider, credentials: Record<string, string>) {
    const res = await apiClient.post(`/integrations/${provider}/connect`, {
      ...credentials,
      webhookBaseUrl: getApiBaseUrl(),
    });
    return res.data as { success: boolean; message: string; webhookStatus: string; webhookError: string | null };
  },

  async sync(provider: PmsProvider, scope: 'all' | 'properties' = 'all') {
    const res = await apiClient.post(`/integrations/${provider}/sync`, { scope });
    return res.data as { success: boolean; propertiesSynced?: number; status?: string };
  },

  async registerWebhooks(provider: PmsProvider) {
    const res = await apiClient.post(`/integrations/${provider}/webhooks`, {
      webhookBaseUrl: getApiBaseUrl(),
    });
    return res.data as { success: boolean; status: string; error: string | null };
  },

  async setWebhookSecret(provider: PmsProvider, secret: string) {
    const res = await apiClient.put(`/integrations/${provider}/webhook-secret`, { secret });
    return res.data;
  },

  async disconnect(provider: PmsProvider) {
    const res = await apiClient.delete(`/integrations/${provider}`);
    return res.data;
  },
};

export const PROVIDER_COLORS: Record<PmsProvider, string> = {
  hospitable: 'bg-violet-100 text-violet-800 dark:bg-violet-950/50 dark:text-violet-200',
  guesty: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200',
  hostaway: 'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-200',
};

export const PROVIDER_LABELS: Record<PmsProvider, string> = {
  hospitable: 'Hospitable',
  guesty: 'Guesty',
  hostaway: 'Hostaway',
};

/** Provider of a stored row (rows from before multi-PMS support are Hospitable). */
export function providerOf(row: { pmsProvider?: string | null }): PmsProvider {
  const p = row.pmsProvider;
  return p === 'guesty' || p === 'hostaway' ? p : 'hospitable';
}
