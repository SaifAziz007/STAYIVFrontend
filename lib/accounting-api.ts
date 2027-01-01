import apiClient from './api-client';

export type EntryKind =
  | 'cost' | 'income' | 'guest_refund' | 'tax_payment' | 'own_transfer'
  | 'owner_money_in' | 'own_money_in' | 'own_money_out' | 'opening_bank' | 'opening_owner';

export interface Vendor {
  id: string;
  name: string;
  kind: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  active: boolean;
  spentThisYear?: number;
  open?: number;
}
export interface Setup {
  settings: { currency: string; approvalLimit: number; lockedThrough: string | null; startOn: string | null };
  isAdmin: boolean;
  homes: { id: string; name: string; ownerId: string | null }[];
  owners: { id: string; name: string; approvalLimit: number | null }[];
  banks: { id: string; code: string; name: string; kind: string }[];
  vendors: Vendor[];
  accounts: { code: string; name: string; group: string }[];
}

export interface BookEvent {
  id: string;
  userName: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface Overview {
  today: string;
  banks: { id: string; code: string; name: string; balance: number; open: number }[];
  due: { total: number; stays: number };
  owedToOwners: number;
  bills: { total: number; count: number; overdue: number };
  taxes: number;
  months: { month: string; income: number; costs: number }[];
  ownerMoney: { bank: number; due: number; owners: number; taxes: number; bills: number; rest: number; missing: number };
  claims: { count: number; amount: number };
  alerts: { level: 'bad' | 'todo'; text: string; href: string }[];
  estimate: { now: number; toMove: number; fees: number; feesAreUsual: boolean; bills: number; costs: number; total: number };
  openFees: { month: string; amount: number };
  nextToClose: string;
  lockedThrough: string | null;
}

export interface Entry {
  id: string;
  date: string;
  type: string;
  category: string;
  channel: string | null;
  propertyName: string | null;
  ownerName: string | null;
  description: string | null;
  amount: number;
  currency: string;
  status: 'pending' | 'cleared' | 'reconciled';
  debit: string | null;
  credit: string | null;
  billId: string | null;
  reversedAt: string | null;
  reversalOfId: string | null;
}
export interface EntryDetail extends Entry {
  vendorName: string | null;
  createdBy: string | null;
  cancelledOn: string | null;
  bankLine: { date: string; description: string; amount: number } | null;
  events: BookEvent[];
}
export interface EntryInput {
  kind: EntryKind;
  date: string;
  amount: number;
  bank: string;
  toBank?: string;
  category?: string;
  homeId?: string;
  ownerId?: string;
  vendorId?: string;
  description?: string;
  requestKey: string;
}

export interface BillLine {
  id?: string;
  category: string;
  description: string | null;
  amount: number;
  propertyId: string | null;
  homeName?: string | null;
  sourceKey?: string | null;
}
export interface Bill {
  id: string;
  number: string | null;
  issuedOn: string;
  dueOn: string | null;
  status: 'review' | 'approved' | 'paid' | 'declined';
  total: number;
  paidAmount: number;
  left: number;
  source: string;
  readByAi: boolean;
  ownerAgreed: boolean;
  fileName: string | null;
  notes: string | null;
  vendor: { id: string; name: string };
  lines: BillLine[];
  twins: { id: string; number: string | null; issuedOn: string; total: number }[];
}
export interface BillDetail extends Bill {
  payments: { id: string; date: string; amount: number; matched: boolean }[];
  events: BookEvent[];
}
export interface BillInput {
  vendorId?: string;
  vendorName?: string;
  number?: string;
  issuedOn: string;
  dueOn?: string | null;
  notes?: string;
  readByAi?: boolean;
  ownerAgreed?: boolean;
  lines: { category: string; amount: number; description?: string; homeId?: string; sourceKey?: string }[];
}
export interface ReadBill {
  vendorId: string | null;
  vendorName: string | null;
  number: string | null;
  issuedOn: string | null;
  dueOn: string | null;
  total: number | null;
  alreadyPaid: boolean;
  homeId: string | null;
  lines: { description: string; amount: number; category: string }[];
  unclear: string[];
}
export interface WorkGroup {
  vendorName: string | null;
  kind: string;
  total: number;
  lines: { sourceKey: string; category: string; date: string; homeId: string | null; homeName: string | null; description: string; amount: number }[];
}

export interface BankAccount {
  id: string;
  code: string;
  name: string;
  kind: string;
  balance: number;
  open: number;
  lastLine: string | null;
  check: { date: string; bank: number; books: number; notAtBank: number; notInBooks: number; difference: number } | null;
}
export type Target = { kind: 'entries'; ids: string[] } | { kind: 'stays'; keys: string[] } | { kind: 'bill'; id: string };
export interface Suggestion {
  target: Target;
  label: string;
  reason: string;
  sure: boolean;
  difference: number;
}
export interface BankLine {
  id: string;
  date: string;
  amount: number;
  description: string;
  status: 'open' | 'matched' | 'ignored';
  note: string | null;
  accountName: string;
  suggestions: Suggestion[];
  matchedTo: { id: string; label: string }[];
}
export interface DueStay {
  key: string;
  channel: string | null;
  date: string;
  amount: number;
  label: string;
}
export interface Choices {
  entries: { id: string; date: string; amount: number; label: string }[];
  stays: DueStay[];
  bills: { id: string; vendor: string; left: number; due: string; label: string }[];
}
export interface MatchInput {
  kind: 'entries' | 'stays' | 'bill' | 'new' | 'owner_payout';
  ids?: string[];
  difference?: number;
  entryKind?: EntryKind;
  category?: string;
  homeId?: string;
  ownerId?: string;
  vendorId?: string;
  toBank?: string;
  description?: string;
}

export interface OwnerRow {
  id: string;
  name: string;
  homes: number;
  terms: string;
  balance: number;
  waiting: number;
  reserve: number;
  payable: number;
  monthEndBalance: number;
  fee: number;
  feeBooked: number;
  lastPayout: { date: string; amount: number } | null;
  sent: boolean;
}
export interface Statement {
  owner: { id: string; name: string; company: string | null; email: string | null };
  month: string;
  terms: string;
  homes: string[];
  opening: number;
  closing: number;
  groups: { name: string; total: number; rows: { id: string; date: string; home: string | null; category: string; description: string | null; amount: number }[] }[];
  waiting: number;
  reserve: number;
  feeOpen: number;
  monthOver: boolean;
  sentAt: string | null;
}

export interface Report {
  title: string;
  note: string;
  columns: string[];
  sections: {
    name: string | null;
    rows: { label: string; values: number[]; account?: string; homeId?: string }[];
    total?: { label: string; values: number[] };
  }[];
  result?: { label: string; values: number[] };
  warning?: string;
}

export interface Checklist {
  month: string;
  over: boolean;
  locked: boolean;
  lockedThrough: string | null;
  next: string;
  stays: { id: string; code: string | null; guestName: string | null; homeName: string | null; channel: string; checkOut: string | null; total: number | null; payout: number | null; currency: string | null }[];
  items: { key: string; done: boolean; text: string; href: string }[];
}

const get = async <T>(path: string, params?: object): Promise<T> => (await apiClient.get(`/accounting${path}`, { params })).data.data;
const post = async <T>(path: string, body: object = {}): Promise<T> =>
  (await apiClient.post(`/accounting${path}`, body, { timeout: 120_000 })).data.data;
const put = async <T>(path: string, body: object): Promise<T> => (await apiClient.put(`/accounting${path}`, body)).data.data;
const send = async <T>(path: string, file: File): Promise<T> => {
  const form = new FormData();
  form.append('file', file);
  const headers = { 'Content-Type': 'multipart/form-data' };
  return (await apiClient.post(`/accounting${path}`, form, { headers, timeout: 180_000 })).data.data;
};

export const accountingApi = {
  setup: () => get<Setup>('/setup'),
  saveSettings: (x: { currency?: string; approvalLimit?: number; startOn?: string }) => put<void>('/settings', x),
  overview: () => get<Overview>('/overview'),
  events: () => get<BookEvent[]>('/events'),

  transactions: (q: object) => get<{ total: number; rows: Entry[] }>('/transactions', q),
  entry: (id: string) => get<EntryDetail>(`/transactions/${id}`),
  addEntry: (x: EntryInput) => post<Entry>('/transactions', x),
  cancelEntry: (id: string, reason: string) => post<void>(`/transactions/${id}/cancel`, { reason }),

  syncStays: () => post<{ booked: number; missing: number }>('/stays/sync'),
  completeStay: (id: string, total: number, payout: number) => post<void>(`/stays/${id}`, { total, payout }),

  bills: (q: { status?: string; search?: string }) => get<Bill[]>('/bills', q),
  bill: (id: string) => get<BillDetail>(`/bills/${id}`),
  work: () => get<WorkGroup[]>('/bills/work'),
  saveBill: (id: string | null, x: BillInput) => (id ? put<BillDetail>(`/bills/${id}`, x) : post<BillDetail>('/bills', x)),
  readBill: (file: File) => send<ReadBill>('/bills/read', file),
  attachBill: (id: string, file: File) => send<BillDetail>(`/bills/${id}/file`, file),
  billFile: async (id: string): Promise<Blob> =>
    (await apiClient.get(`/accounting/bills/${id}/file`, { responseType: 'blob' })).data,
  approveBill: (id: string) => post<BillDetail>(`/bills/${id}/approve`),
  declineBill: (id: string, reason: string) => post<BillDetail>(`/bills/${id}/decline`, { reason }),
  reopenBill: (id: string, reason: string) => post<BillDetail>(`/bills/${id}/reopen`, { reason }),
  payBill: (id: string, x: { date: string; amount: number; bank: string; requestKey: string }) => post<BillDetail>(`/bills/${id}/pay`, x),
  vendors: () => get<Vendor[]>('/vendors'),
  saveVendor: (id: string | null, x: { name: string; kind?: string; email?: string; phone?: string; notes?: string; active?: boolean }) =>
    id ? put<Vendor>(`/vendors/${id}`, x) : post<Vendor>('/vendors', x),

  banks: () => get<BankAccount[]>('/bank/accounts'),
  addBank: (name: string, kind: string) => post<void>('/bank/accounts', { name, kind }),
  setStatement: (id: string, date: string, balance: number) => put<BankAccount[]>(`/bank/accounts/${id}/statement`, { date, balance }),
  importLines: (id: string, file: File, order: string) =>
    send<{ added: number; known: number; unreadable: number }>(`/bank/accounts/${id}/import?order=${order}`, file),
  lines: (q: { status: string; accountId?: string; limit?: number }) => get<{ total: number; rows: BankLine[] }>('/bank/lines', q),
  choices: (id: string) => get<Choices>(`/bank/lines/${id}/choices`),
  match: (id: string, x: MatchInput) => post<void>(`/bank/lines/${id}/match`, x),
  matchSure: () => post<{ matched: number; skipped: number }>('/bank/match-sure'),
  ignoreLine: (id: string, reason: string) => post<void>(`/bank/lines/${id}/ignore`, { reason }),
  undoLine: (id: string) => post<void>(`/bank/lines/${id}/undo`),
  due: () => get<DueStay[]>('/bank/due'),
  payout: (x: { ids: string[]; date: string; amount: number; bank: string; difference?: number; requestKey: string }) => post<void>('/bank/due', x),

  owners: (month: string) => get<{ month: string; monthOver: boolean; rows: OwnerRow[] }>('/owners', { month }),
  bookFees: (month: string) => post<{ booked: number; total: number }>('/owners/fees', { month }),
  statement: (id: string, month: string) => get<Statement>(`/owners/${id}/statement`, { month }),
  markSent: (id: string, month: string) => post<Statement>(`/owners/${id}/statement/sent`, { month }),
  payOwner: (id: string, x: { date: string; amount: number; bank: string; description?: string; requestKey: string }) => post<void>(`/owners/${id}/pay`, x),

  report: (name: string, q: { from: string; to: string; by?: string }) => get<Report>(`/reports/${name}`, q),
  checklist: (month: string) => get<Checklist>('/close', { month }),
  lock: (month: string) => post<Checklist>('/close', { month }),
  unlock: (month: string, reason: string) => post<Checklist>(`/close/${month}/open`, { reason }),
};
