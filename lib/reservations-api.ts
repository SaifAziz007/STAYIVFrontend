import apiClient from './api-client';
import { localToday } from './dashboard-api';

export type Attention = 'payment' | 'issue' | 'waiting' | 'pets' | 'rule';
export type SortKey = 'arrival' | 'departure' | 'home' | 'guest' | 'nights' | 'total';

export interface ReservationRow {
  id: string;
  code: string | null;
  /** Key of the guest chat, when this user may open it. */
  chat: string | null;
  guestName: string;
  homeKey: string | null;
  homeName: string | null;
  channel: string;
  state: 'in_house' | 'upcoming' | 'past' | 'cancelled';
  arrival: string | null;
  departure: string | null;
  nights: number | null;
  bookedOn: string | null;
  adults: number;
  children: number;
  infants: number;
  pets: number;
  total: number | null;
  currency: string;
  mood: string | null;
  attention: Attention[];
}

export interface ReservationQuery {
  period: string;
  status?: 'cancelled';
  from?: string;
  to?: string;
  homes?: string;
  channels?: string;
  attention?: string;
  search?: string;
  sort: SortKey;
  order: 'asc' | 'desc';
  limit: number;
}

export interface ReservationList {
  data: ReservationRow[];
  total: number;
  summary: {
    bookings: number;
    nights: number;
    guests: number;
    /** null: this user may not see totals. */
    money: { total: number; perNight: number | null; currency: string; mixed: boolean } | null;
  };
  attention: Record<Attention, number>;
}

interface Named {
  key: string;
  name: string;
}

export const reservationsApi = {
  list: async (query: ReservationQuery): Promise<ReservationList> =>
    (await apiClient.get('/reservations', { params: { today: localToday(), ...query } })).data,
  options: async (): Promise<{ homes: Named[]; channels: Named[] }> =>
    (await apiClient.get('/reservations/options')).data.data,
};
