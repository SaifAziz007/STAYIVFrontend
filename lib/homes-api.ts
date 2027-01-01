import apiClient from './api-client';
import type { HomeFacts } from './inbox-api';

export type NearbyKind = 'restaurants' | 'groceries' | 'pharmacies' | 'hospitals' | 'attractions';

export interface MapHome extends HomeFacts {
  /** null: no dates asked, or its blocked nights were never read. */
  free: boolean | null;
  /** Places the team wrote in the home's own sheet. */
  nearby: Record<NearbyKind, { name: string; minutes: number | null }[]>;
}

export async function getMapHomes(from?: string, to?: string): Promise<MapHome[]> {
  return (await apiClient.get('/homes/map', { params: from && to ? { from, to } : {} })).data.data;
}
