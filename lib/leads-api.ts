import apiClient from './api-client';
import { localToday } from './dashboard-api';

export const LEAD_KINDS = [
  { value: 'str_operator', label: 'Host or rental company' },
  { value: 'property_owner', label: 'Property owner' },
  { value: 'property_manager', label: 'Property manager' },
  { value: 'investor', label: 'Investor' },
  { value: 'realtor', label: 'Realtor' },
  { value: 'corporate_travel', label: 'Corporate travel' },
  { value: 'cleaning_company', label: 'Cleaning company' },
];
export const LEAD_STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'saved', label: 'Saved' },
  { value: 'contacted', label: 'Reached out' },
  { value: 'qualified', label: 'Interested' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
];
const labelIn = (list: { value: string; label: string }[], value: string) => list.find((x) => x.value === value)?.label ?? value;
export const kindLabel = (v: string) => labelIn(LEAD_KINDS, v);
export const statusLabel = (v: string) => labelIn(LEAD_STATUSES, v);

export interface Sign {
  text: string;
  sourceUrl: string | null;
}

export interface LeadRow {
  id: string;
  kind: string;
  name: string;
  company: string | null;
  title: string | null;
  city: string | null;
  state: string | null;
  market: string | null;
  website: string | null;
  listingUrl: string | null;
  email: string | null;
  phone: string | null;
  listings: number | null;
  rating: number | null;
  score: number;
  status: string;
  notes: string | null;
  source: string | null;
  signs: Sign[];
  researchedAt: string | null;
  lastContactedAt: string | null;
  followUpOn: string | null;
  contacted: number;
  suppressed: boolean;
  createdAt: string;
}

export type Level = 'high' | 'medium' | 'low';
export interface Research {
  summary: string;
  facts: { text: string; sourceUrl: string; confidence: Level }[];
  inferences: { text: string; basis: string }[];
  unknowns: string[];
  opportunities: { text: string; evidence: string; sourceUrl: string }[];
  website: { finding: string; severity: Level }[];
  portfolio: { size: number | null; verified: boolean; sourceUrl: string | null };
  score: number;
  scoreReason: string;
}

export interface Draft {
  subject: string;
  body: string;
  used: string[];
  at: string;
}
export type DraftKind = 'first' | 'followUp';

export interface ContactInput {
  name: string;
  title: string;
  email: string;
  phone: string;
  linkedin: string;
}
export interface LeadContact {
  id: string;
  name: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  linkedin: string | null;
  sourceUrl: string | null;
  suppressed: boolean;
}

export type WorkState = 'waiting' | 'running' | 'done' | 'failed';
export interface Lead extends LeadRow {
  research: Research | null;
  researchState: WorkState | null;
  researchError: string | null;
  outreach: Partial<Record<DraftKind, Draft>>;
  contactLog: { kind: 'first' | 'follow_up'; at: string; by: string }[];
  /** Every address we have asked not to be contacted. */
  blocked: boolean;
  contacts: LeadContact[];
}

export interface LeadList {
  data: LeadRow[];
  total: number;
  summary: {
    total: number;
    statuses: Record<string, number>;
    averageScore: number;
    fit: { strong: number; possible: number; weak: number };
    due: number;
    markets: { name: string; count: number }[];
  };
}

export type LeadSort = 'score' | 'name' | 'listings' | 'rating' | 'followUp' | 'added';
export type LeadQuery = Partial<
  Record<'search' | 'status' | 'kind' | 'market' | 'fit' | 'followUp' | 'researched', string>
> & { sort?: LeadSort; order?: 'asc' | 'desc'; limit?: number };

export type LeadInput = Partial<{
  name: string;
  company: string;
  kind: string;
  status: string;
  website: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  notes: string;
  propertiesCount: number | null;
  followUpOn: string | null;
}>;

export interface FoundLead {
  ref: string;
  name: string;
  kind: string;
  website: string | null;
  city: string | null;
  state: string | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  listings: number | null;
  rating: number | null;
  fit: number;
  why: string;
  signs: Sign[];
  leadId: string | null;
}

export type Turn =
  | { role: 'user'; text: string; at: string }
  | { role: 'assistant'; text: string; at: string; leads: FoundLead[]; next: string[]; dropped: number };

export interface SearchRow {
  id: string;
  title: string;
  status: 'idle' | 'running' | 'failed';
  error: string | null;
  updatedAt: string;
  found: number;
}
export interface LeadSearch extends Omit<SearchRow, 'found'> {
  turns: Turn[];
}

export interface LeadJob {
  id: string;
  status: 'running' | 'done';
  createdAt: string;
  items: { leadId: string; name: string; status: WorkState; error?: string }[];
}

export interface Suppressed {
  id: string;
  email: string;
  reason: string | null;
  createdAt: string;
}

const get = async <T>(path: string, params?: object): Promise<T> => (await apiClient.get(`/leads${path}`, { params })).data.data;
const post = async <T>(path: string, body?: object): Promise<T> =>
  (await apiClient.post(`/leads${path}`, body, { timeout: 180_000 })).data.data;
const put = async <T>(path: string, body: object): Promise<T> => (await apiClient.put(`/leads${path}`, body)).data.data;
const remove = async <T>(path: string): Promise<T> => (await apiClient.delete(`/leads${path}`)).data.data;

export const leadsApi = {
  list: async (query: LeadQuery): Promise<LeadList> =>
    (await apiClient.get('/leads', { params: { today: localToday(), ...query } })).data,
  one: (id: string) => get<Lead>(`/${id}`),
  create: (input: LeadInput) => post<{ id: string }>('', input),
  update: (id: string, input: LeadInput) => put<Lead>(`/${id}`, input),
  remove: (id: string) => remove<void>(`/${id}`),
  import: async (file: File): Promise<{ added: number; duplicates: number; unreadable: number }> => {
    const form = new FormData();
    form.append('file', file);
    return (await apiClient.post('/leads/import', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data.data;
  },

  searches: () => get<SearchRow[]>('/searches'),
  search: (id: string) => get<LeadSearch>(`/searches/${id}`),
  ask: (id: string | null, text: string) => post<{ id: string }>(id ? `/searches/${id}/messages` : '/searches', { text }),
  saveFound: (id: string, refs: string[]) => post<{ ids: string[] }>(`/searches/${id}/save`, { refs }),
  removeSearch: (id: string) => remove<void>(`/searches/${id}`),

  research: (ids: string[]) => post<{ id: string; count: number }>('/research', { ids }),
  jobs: () => get<LeadJob[]>('/jobs'),

  draft: (id: string, kind: DraftKind, wishes?: string) => post<Draft>(`/${id}/draft`, { kind, wishes: wishes || undefined }),
  saveDraft: (id: string, kind: DraftKind, subject: string, body: string) => put<void>(`/${id}/draft`, { kind, subject, body }),
  reached: (id: string) => post<Lead>(`/${id}/reached`, { today: localToday() }),
  neverContact: (id: string) => post<Lead>(`/${id}/never-contact`),

  saveContact: (id: string, input: ContactInput, contactId?: string) =>
    contactId ? put<Lead>(`/${id}/contacts/${contactId}`, input) : post<Lead>(`/${id}/contacts`, input),
  removeContact: (id: string, contactId: string) => remove<Lead>(`/${id}/contacts/${contactId}`),

  suppressed: () => get<Suppressed[]>('/suppressed'),
  suppress: (email: string, reason: string) => post<void>('/suppressed', { email, reason: reason || undefined }),
  unsuppress: (id: string) => remove<void>(`/suppressed/${id}`),
};
