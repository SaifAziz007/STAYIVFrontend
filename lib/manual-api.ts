import apiClient from './api-client';

export type ManualKind = 'claim' | 'review' | 'removal' | 'lost' | 'payment' | 'turnover' | 'cleaning' | 'file';

export interface ManualBooking {
  id: string;
  code: string | null;
  guestName: string | null;
  propertyName: string | null;
  platform: string;
  checkIn: string | null;
  checkOut: string | null;
}

export interface ManualChoices {
  homes: { id: string; name: string }[];
  cleaners: { id: string; name: string }[];
}

/** What the "Add" buttons of the built-in trackers use. */
export const manualApi = {
  bookings: async (q: string): Promise<ManualBooking[]> => (await apiClient.get('/manual/bookings', { params: { q } })).data.data,
  choices: async (): Promise<ManualChoices> => (await apiClient.get('/manual/choices')).data.data,
  add: async (kind: ManualKind, entry: Record<string, unknown>): Promise<{ id: string }> => (await apiClient.post(`/manual/${kind}`, entry)).data.data,
};
