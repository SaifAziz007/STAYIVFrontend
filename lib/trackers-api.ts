import apiClient from './api-client';

export type ColumnType =
  | 'text'
  | 'number'
  | 'select'
  | 'tags'
  | 'people'
  | 'date'
  | 'checkbox'
  | 'home'
  | 'rating'
  | 'link'
  | 'email'
  | 'phone'
  | 'created_at'
  | 'created_by'
  | 'updated_at'
  | 'updated_by';

export interface TrackerOption {
  id: string;
  label: string;
  color: string;
  done?: boolean;
}

export interface TrackerColumn {
  id: string;
  name: string;
  type: ColumnType;
  width?: number;
  options?: TrackerOption[];
  format?: 'plain' | 'usd' | 'percent';
  show?: 'date' | 'ago';
  remind?: { before: number[]; overdue: boolean } | null;
  notify?: boolean;
  done?: boolean;
}

export type Values = Record<string, unknown>;

export interface TrackerRow {
  id: string;
  values: Values;
  createdAt: string;
  createdById: string;
  updatedAt: string;
  updatedById: string;
  comments: number;
}

export interface TrackerPerson {
  id: string;
  name: string;
  job: string | null;
  admin: boolean;
  active: boolean;
  access: boolean;
}

export interface TrackerSettings {
  name: string;
  everyone: boolean;
  memberIds: string[];
  notifyAssigned: boolean;
  notifyDue: boolean;
  notifyComments: boolean;
  notifyStatus: boolean;
  timezone: string;
  remindHour: number;
}

export interface TrackerDetail extends TrackerSettings {
  id: string;
  columns: TrackerColumn[];
  createdById: string;
  canManage: boolean;
  people: TrackerPerson[];
  homes: { id: string; name: string }[];
  rows: TrackerRow[];
}

export interface TrackerTab {
  id: string;
  name: string;
  everyone: boolean;
}

export interface TrackerComment {
  id: string;
  body: string;
  at: string;
  author: string;
  mine: boolean;
}

export type ColumnChange = Partial<Omit<TrackerColumn, 'id'>> & { force?: boolean };

const data = <T>(request: Promise<{ data: { data: T } }>) => request.then((r) => r.data.data);
const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const trackersApi = {
  list: () => data<TrackerTab[]>(apiClient.get('/trackers')),
  get: (id: string) => data<TrackerDetail>(apiClient.get(`/trackers/${id}`)),
  create: (name: string, template: string) =>
    data<{ id: string }>(apiClient.post('/trackers', { name, template, timezone: timezone() })),
  importFile: (name: string, file: File) => {
    const form = new FormData();
    form.append('name', name);
    form.append('timezone', timezone());
    form.append('file', file);
    return data<{ id: string; rows: number; columns: number }>(
      apiClient.post('/trackers/import', form, { headers: { 'Content-Type': 'multipart/form-data' } }),
    );
  },
  order: (ids: string[]) => apiClient.put('/trackers/order', { ids }),
  settings: (id: string, change: Partial<TrackerSettings>) => apiClient.patch(`/trackers/${id}`, change),
  remove: (id: string) => apiClient.delete(`/trackers/${id}`),
  restore: (id: string) => apiClient.post(`/trackers/${id}/restore`),

  addColumn: (id: string, column: ColumnChange) =>
    data<TrackerColumn>(apiClient.post(`/trackers/${id}/columns`, column)),
  changeColumn: (id: string, columnId: string, change: ColumnChange) =>
    data<TrackerColumn>(apiClient.patch(`/trackers/${id}/columns/${columnId}`, change)),
  orderColumns: (id: string, ids: string[]) => apiClient.put(`/trackers/${id}/columns/order`, { ids }),
  removeColumn: (id: string, columnId: string) => apiClient.delete(`/trackers/${id}/columns/${columnId}`),
  restoreColumn: (id: string, columnId: string) => apiClient.post(`/trackers/${id}/columns/${columnId}/restore`),
  addOption: (id: string, columnId: string, label: string) =>
    data<TrackerOption>(apiClient.post(`/trackers/${id}/columns/${columnId}/options`, { label })),

  addRow: (id: string, values: Values, afterId?: string) =>
    data<{ id: string }>(apiClient.post(`/trackers/${id}/rows`, { values, afterId })),
  changeRow: (id: string, rowId: string, values: Values) =>
    apiClient.patch(`/trackers/${id}/rows/${rowId}`, { values }),
  changeRows: (id: string, rows: { id: string; values: Values }[]) => apiClient.patch(`/trackers/${id}/rows`, { rows }),
  removeRows: (id: string, ids: string[]) => apiClient.post(`/trackers/${id}/rows/delete`, { ids }),
  restoreRows: (id: string, ids: string[]) => apiClient.post(`/trackers/${id}/rows/restore`, { ids }),
  paste: (id: string, body: { rowIds: string[]; columnIds: string[]; cells: string[][] }) =>
    data<{ rows: number; added: number; skipped: number }>(apiClient.post(`/trackers/${id}/paste`, body)),

  comments: (id: string, rowId: string) =>
    data<TrackerComment[]>(apiClient.get(`/trackers/${id}/rows/${rowId}/comments`)),
  comment: (id: string, rowId: string, body: string) =>
    data<TrackerComment[]>(apiClient.post(`/trackers/${id}/rows/${rowId}/comments`, { body })),
  removeComment: (id: string, rowId: string, commentId: string) =>
    data<TrackerComment[]>(apiClient.delete(`/trackers/${id}/rows/${rowId}/comments/${commentId}`)),
};

/** Fired on the window when somebody changed a tracker. */
export const TRACKER_CHANGED = 'stayiv:tracker-changed';
