import apiClient from './api-client';
import type { RuleFlag, TeamRule } from './rules-api';

export interface HomeFacts {
  id: string;
  key: string;
  name: string;
  title: string | null;
  address: string | null;
  city: string | null;
  picture: string | null;
  lat: number | null;
  lng: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  sleeps: number | null;
  /** null: nobody told StayIV. */
  pets: boolean | null;
  pool: boolean;
  hotTub: boolean;
  parking: string | null;
  checkIn: string | null;
  checkOut: string | null;
  summary: string | null;
}

interface Payment {
  id: string;
  paymentType: string;
  reason: string;
  amount: number | null;
}

export interface ChatContext {
  conversationId: string;
  type: 'reservation' | 'inquiry';
  channel: string;
  guest: {
    name: string;
    email: string | null;
    phone: string | null;
    from: string | null;
    language: string | null;
    otherStays: number;
  };
  stay: {
    code: string | null;
    status: string | null;
    arrival: string | null;
    departure: string | null;
    nights: number | null;
    adults: number;
    children: number;
    infants: number;
    pets: number;
    guests: number;
    earlyCheckin: boolean;
    lateCheckout: boolean;
  };
  payment: {
    total: number | null;
    perNight: number | null;
    payout: number | null;
    currency: string;
    open: Payment[];
    done: Payment[];
  };
  home: HomeFacts | null;
  issues: { id: string; title: string; severity: string | null }[];
  petProblem: boolean;
  rules: (TeamRule & { isNew: boolean; comesUp: boolean })[];
  flags: RuleFlag[];
}

export type Previews = Record<string, { text: string; from: string | null }>;

export const inboxApi = {
  context: async (conversationId: string): Promise<ChatContext> =>
    (await apiClient.get(`/inbox/${encodeURIComponent(conversationId)}/context`)).data.data,
  /** The last message of each chat. */
  previews: async (keys: string[]): Promise<Previews> => {
    const groups = Array.from({ length: Math.ceil(keys.length / 100) }, (_, i) => keys.slice(i * 100, (i + 1) * 100));
    const parts = await Promise.all(
      groups.map(async (group) => (await apiClient.post('/inbox/previews', { keys: group })).data.data as Previews),
    );
    return Object.assign({}, ...parts) as Previews;
  },
};

export const chatLink = (key: string, type: 'reservation' | 'inquiry') =>
  `/chats/all?open=${encodeURIComponent(key)}&type=${type}`;
