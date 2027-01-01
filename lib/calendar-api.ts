import apiClient from './api-client';
import { localToday } from './dashboard-api';

export interface CalendarStay {
  id: string;
  guestName: string | null;
  channel: string;
  arrival: string;
  departure: string;
  /** Link to the guest chat, when this user may open it. */
  link: string | null;
  /** Shares a night with another booking in the same home. */
  clash: boolean;
}

export interface CalendarNight {
  date: string;
  /** 'unknown': not booked here, but blocked nights were never read for this home. */
  state: 'booked' | 'blocked' | 'free' | 'unknown';
  reason: string | null;
  price: number | null;
  currency: string | null;
}

export interface CalendarHome {
  id: string;
  name: string;
  title: string | null;
  address: string | null;
  stays: CalendarStay[];
  nights: CalendarNight[];
  cleanings: { id: string; date: string; status: string; cleaner: string | null }[];
  issues: { id: string; title: string; severity: string | null }[];
  calendar: { supported: boolean; readAt: string | null; failed: boolean };
}

export interface CalendarData {
  start: string;
  days: number;
  /** Blocked nights and prices are being read right now. */
  syncing: boolean;
  homes: CalendarHome[];
}

export async function getCalendar(start: string, days: number): Promise<CalendarData> {
  const res = await apiClient.get('/calendar', { params: { start, days, today: localToday() } });
  return res.data.data;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
