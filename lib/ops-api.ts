import apiClient from './api-client';

export type Query = Record<string, string | number | boolean | undefined | null | string[]>;

function params(q?: Query) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(q ?? {})) {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) continue;
    out[k] = Array.isArray(v) ? v.join(',') : String(v);
  }
  return out;
}

export interface ListResult<T = any> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Generic, tenant-scoped access to every StayIV data set (see backend /records). */
export const recordsApi = {
  async list<T = any>(resource: string, q?: Query): Promise<ListResult<T>> {
    return (await apiClient.get(`/records/${resource}`, { params: params(q) })).data;
  },
  async get<T = any>(resource: string, id: string): Promise<T> {
    return (await apiClient.get(`/records/${resource}/${encodeURIComponent(id)}`)).data;
  },
  async aggregate(resource: string, q: Query & { groupBy?: string; sum?: string; avg?: string }) {
    return (await apiClient.get(`/records/${resource}/aggregate`, { params: params(q) })).data as {
      groupBy?: string[];
      groups: ({ count: number; sum?: Record<string, number>; avg?: Record<string, number> } & Record<string, any>)[];
    };
  },
  async create<T = any>(resource: string, body: Record<string, unknown>): Promise<T> {
    return (await apiClient.post(`/records/${resource}`, body)).data;
  },
  async update<T = any>(resource: string, id: string, body: Record<string, unknown>): Promise<T> {
    return (await apiClient.patch(`/records/${resource}/${encodeURIComponent(id)}`, body)).data;
  },
  async remove(resource: string, id: string) {
    return (await apiClient.delete(`/records/${resource}/${encodeURIComponent(id)}`)).data;
  },
};

/** Download a CSV from an authenticated endpoint. */
export async function downloadCsv(path: string, q: Query, filename: string) {
  const res = await apiClient.get(path, { params: params(q), responseType: 'blob' });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const exportResource = (resource: string, q: Query) =>
  downloadCsv(`/ops/export/${resource}`, q, `${resource}-${new Date().toISOString().slice(0, 10)}.csv`);

const get = async <T = any>(path: string, q?: Query): Promise<T> => (await apiClient.get(path, { params: params(q) })).data;
const post = async <T = any>(path: string, body?: unknown): Promise<T> => (await apiClient.post(path, body ?? {})).data;
const patch = async <T = any>(path: string, body?: unknown): Promise<T> => (await apiClient.patch(path, body ?? {})).data;

export const opsApi = {
  dashboard: (q: { from?: string; to?: string }) => get('/ops/dashboard', q),
  analytics: (q: { from?: string; to?: string }) => get('/ops/analytics', q),
  accounting: (q: Query) => get('/ops/accounting/summary', q),
  ownerStatement: (ownerId: string, month: string) => get(`/ops/owners/${ownerId}/statement`, { month }),
  sendStatement: (ownerId: string, month: string) => post(`/ops/owners/${ownerId}/statement/send`, { month }),
  reviewTracker: () => get('/ops/reviews/tracker'),
  draftReviewResponse: (id: string) => post<{ draft: string; ai: boolean }>(`/ops/reviews/${id}/draft-response`),
  respondReview: (id: string, text: string) => post(`/ops/reviews/${id}/respond`, { text }),
  requestRemoval: (id: string) => post<{ draft: string; policyBasis: string; removal: any }>(`/ops/reviews/${id}/removal-request`),
  submitRemoval: (id: string, draft?: string) => post(`/ops/review-removals/${id}/submit`, { draft }),
  triage: (conversationId: string) => post(`/ops/chats/${encodeURIComponent(conversationId)}/triage`),
  updateChat: (conversationId: string, body: { assignedToId?: string | null; priority?: string | null; priorityReason?: string | null }) =>
    patch(`/ops/chats/${encodeURIComponent(conversationId)}`, body),
  createTask: (conversationId: string, body: { title: string; category?: string; severity?: string; assigneeId?: string; description?: string }) =>
    post(`/ops/chats/${encodeURIComponent(conversationId)}/tasks`, body),
  scanInsights: (body: { sinceHours?: number; conversationId?: string } = {}) => post<{ created: number; scannedMessages: number }>('/ops/insights/scan', body),
  resolveInsight: (id: string, status: 'actioned' | 'dismissed') => patch(`/ops/insights/${id}`, { status }),
  claimDraft: (body: { reservationId: string; items?: { item: string; cost: number; notes?: string }[]; fileAgainst?: string; notes?: string }) =>
    post('/ops/claims/draft', body),
  submitClaim: (id: string, body: { fileAgainst?: string; draft?: string }) => post(`/ops/claims/${id}/submit`, body),
  inquiryPipeline: (q: Query = {}) => get('/ops/inquiries/pipeline', q),
  inquiryDraft: (id: string) => post(`/ops/inquiries/${encodeURIComponent(id)}/draft-follow-up`),
  inquiryFollowUp: (id: string, body: { message?: string; status?: string; nextFollowUpAt?: string }) =>
    post(`/ops/inquiries/${encodeURIComponent(id)}/follow-up`, body),
  guests: (q: Query) => get('/ops/guests', q),
  guestsExport: (q: Query) => downloadCsv('/ops/guests/export', q, `guests-${new Date().toISOString().slice(0, 10)}.csv`),
  bulkMessage: (conversationIds: string[], message: string) => post('/ops/guests/bulk-message', { conversationIds, message }),
  syncPortals: () => post<{ created: number }>('/ops/portals/sync'),
  portalLink: (reservationId: string) => get<{ portal: any; path: string }>(`/ops/portals/by-reservation/${encodeURIComponent(reservationId)}`),
  scanUpsells: (days = 30) => post<{ created: number }>('/ops/upsells/scan', { days }),
  upsellDraft: (id: string) => post<{ draft: string }>(`/ops/upsells/${id}/draft`),
  upsellSend: (id: string, message?: string) => post(`/ops/upsells/${id}/send`, { message }),
  generateCleaning: (days = 14) => post<{ created: number }>('/ops/cleaning/generate', { days }),
  cleaningTask: (id: string) => get(`/ops/cleaning/${id}`),
  reviewCleaning: (id: string, action: 'approve' | 'reclean') => post(`/ops/cleaning/${id}/review`, { action }),
  deviceCommand: (id: string, command: string, value?: unknown) => post<{ message: string }>(`/ops/devices/${id}/command`, { command, value }),
  accessCode: (reservationId: string, deviceId?: string) => post('/ops/devices/access-codes', { reservationId, deviceId }),
  connectIntegration: (provider: string, category: string, accountName?: string) =>
    post<{ message: string }>('/ops/devices/integrations', { provider, category, accountName }),
  leadOutreach: (id: string) => post<{ draft: string }>(`/ops/leads/${id}/draft-outreach`),
  team: () => get('/ops/team'),
  resetDemo: () => post('/ops/demo/reset'),
};

/** Unauthenticated endpoints for the guest portal, TV screen and cleaner link. */
export const publicApi = {
  portal: (token: string) => get(`/public/portal/${token}`),
  order: (token: string, productId: string) => post(`/public/portal/${token}/orders`, { productId }),
  sign: (token: string, formId: string, signatureName: string, responses?: Record<string, unknown>) =>
    post(`/public/portal/${token}/forms/${formId}/sign`, { signatureName, responses }),
  tv: (token: string, reservation?: string) => get(`/public/tv/${token}`, { reservation }),
  clean: (token: string) => get(`/public/clean/${token}`),
  cleanPhoto: (token: string, body: { room: string; data?: string; caption?: string; counts?: Record<string, number> }) =>
    post(`/public/clean/${token}/photos`, body),
  cleanSubmit: (token: string, body: { notes?: string; counts?: Record<string, Record<string, number>> }) => post(`/public/clean/${token}/submit`, body),
};

export function errorMessage(e: unknown, fallback = 'Something went wrong'): string {
  const anyE = e as { response?: { data?: { message?: string | string[] } }; message?: string };
  const m = anyE?.response?.data?.message;
  return (Array.isArray(m) ? m[0] : m) || anyE?.message || fallback;
}
