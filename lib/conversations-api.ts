import apiClient from './api-client';
import { filtersToSearchParams, type ChatFilters } from './chat-filters';

export interface ChatFilterOptions {
  listings: { id: string; name: string; count: number }[];
  reservationStatuses: { value: string; count: number }[];
  channels: { value: string; count: number }[];
  teamMembers: { id: string; name: string; email: string }[];
}

// Types for the new database-driven conversations
export interface ConversationGuest {
  first_name: string;
  last_name?: string;
  email?: string;
  phone_numbers?: string[];
  profile_picture?: string;
  location?: string;
  language?: string;
}

export interface ConversationGuests {
  total: number;
  adult_count: number;
  child_count: number;
  infant_count: number;
  pet_count?: number;
}

export interface BaseConversation {
  id: string;
  userId: string;
  /** 'hospitable' | 'guesty' | 'hostaway' */
  pmsProvider?: string;
  platform: string;
  conversationLanguage?: string;
  lastMessageAt?: string;
  guestData?: string; // JSON string
  guestsData?: string; // JSON string
  rawData: string; // JSON string
  createdAt: string;
  updatedAt: string;
  type: 'reservation' | 'inquiry';
}

export interface ReservationConversation extends BaseConversation {
  type: 'reservation';
  code?: string;
  platformId?: string;
  bookingDate?: string;
  arrivalDate?: string;
  departureDate?: string;
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  conversationId?: string;
  status?: string;
  mood?:string;
  propertyName?: string; 
   earlyCheckin?: boolean;  // Add this
  lateCheckout?: boolean;  // Add this
}

export interface InquiryConversation extends BaseConversation {
  type: 'inquiry';
  hospitableInquiryId?: string; // PMS inquiry key, also the conversation identifier
  inquiryDate?: string;
  arrivalDate?: string; // Date string
  departureDate?: string; // Date string
}

export type Conversation = ReservationConversation | InquiryConversation;

export interface ConversationMessage {
  id: number;
  userId: string;
  conversationId: string;
  conversationType: 'reservation' | 'inquiry';
  pmsProvider?: string;
  platform: string;
  platformId?: string;
  contentType?: string;
  body?: string;
  senderType?: 'host' | 'guest';
  senderData?: string; // JSON string
  messageCreatedAt: string;
  rawData: string; // JSON string
  createdAt: string;
  updatedAt: string;
}

export interface ConversationsResponse {
  success: boolean;
  data: Conversation[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages?: number;
  };
}

export interface ConversationDetailsResponse {
  success: boolean;
  data: {
    conversation: Conversation;
    messages: ConversationMessage[];
    type: 'reservation' | 'inquiry';
  };
}

export interface MessagesResponse {
  success: boolean;
  data: ConversationMessage[];
}

/** The full chat filter surface lives in lib/chat-filters.ts. */
export type ConversationFilters = Partial<ChatFilters>;

export interface MoodStats {
  moods: { mood: string; count: number }[];
  earlyCheckin: number;
  lateCheckout: number;
  totals: { reservations: number; inquiries: number };
}

export type SyncPhase =
  | 'starting'
  | 'properties'
  | 'reservations'
  | 'inquiries'
  | 'messages'
  | 'moods'
  | 'done';

export interface SyncJob {
  status: 'queued' | 'running' | 'completed' | 'failed' | 'none';
  phase?: SyncPhase | null;
  propertiesSynced?: number;
  reservationsSynced?: number;
  inquiriesSynced?: number;
  messagesSynced?: number;
  moodsAnalyzed?: number;
  error?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
}

export interface SyncCounts {
  reservations: number;
  inquiries: number;
  messages: number;
}

export interface SyncStatusResponse {
  success: boolean;
  data: {
    job: SyncJob;
    counts: SyncCounts;
  };
}

export interface StartSyncResponse {
  success: boolean;
  status: 'started' | 'running';
  message: string;
  data?: SyncJob;
}

export const conversationsApi = {
  /**
   * Check if the tenant has properties from a connected PMS
   */
  async checkProperties(): Promise<any> {
    const response = await apiClient.get('/conversations/check-properties');
    return response.data;
  },

  /**
   * Debug endpoint to check user properties and sync status
   */
  async getDebugInfo(): Promise<any> {
    const response = await apiClient.get('/conversations/debug');
    return response.data;
  },

  /**
   * Start a background sync of conversations from every connected PMS.
   * Returns immediately; poll getSyncStatus() for progress.
   */
  async syncConversations(): Promise<StartSyncResponse> {
    const response = await apiClient.post('/conversations/sync');
    return response.data;
  },

  /**
   * Reply to the guest through the PMS that owns the conversation.
   */
  async sendMessage(
    conversationId: string,
    body: string,
    type?: 'reservation' | 'inquiry',
  ): Promise<ConversationMessage> {
    const response = await apiClient.post(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      { body, ...(type ? { type } : {}) },
    );
    return response.data.data;
  },

  /**
   * Poll the status/progress of the current conversation sync.
   */
  async getSyncStatus(): Promise<SyncStatusResponse> {
    const response = await apiClient.get('/conversations/sync/status');
    return response.data;
  },

  /**
 * Get reservations by checkout date (for cleaning schedule)
 */
async getReservationsByCheckout(date: string): Promise<ReservationConversation[]> {
  const response = await apiClient.get('/conversations/reservations/by-checkout', {
    params: { date }
  });
  return response.data.data;
},

  /**
   * Get conversations from database (sorted by last_message_at DESC)
   */
  async getConversations(
    page: number = 1,
    limit: number = 20,
    type?: 'reservation' | 'inquiry',
    filters?: ConversationFilters,
  ): Promise<ConversationsResponse> {
    const params: Record<string, string> = {
      page: String(page),
      limit: String(limit),
    };
    if (type) params.type = type;

    if (filters) {
      // Reuse the URL encoder so the request and the shareable link can never
      // describe different filters.
      filtersToSearchParams(filters as ChatFilters).forEach((value, key) => {
        params[key] = value;
      });
      // Stay status and "now"-relative buckets are resolved against the
      // viewer's clock, so the server is told what "now" means.
      params.now = new Date().toISOString();
      // The URL omits the default sort; the server's default differs, so always send it.
      if ((filters as ChatFilters).sort) params.sort = (filters as ChatFilters).sort;
    }

    const response = await apiClient.get('/conversations', { params });
    return response.data;
  },

  /** Listings, reservation statuses, channels and team members for the filter UI. */
  async getFilterOptions(): Promise<ChatFilterOptions> {
    const { data } = await apiClient.get('/conversations/filter-options');
    return data.data;
  },

  /** Clear the unread marker (team-wide) when a conversation is opened. */
  async markConversationRead(conversationId: string) {
    const { data } = await apiClient.post(`/conversations/${encodeURIComponent(conversationId)}/read`);
    return data;
  },

  /**
   * Mood + special-request stats across ALL reservations (server-aggregated),
   * for the filter sidebar and tab counts. `moods` are raw stored mood strings.
   */
  async getMoodStats(): Promise<MoodStats> {
    const response = await apiClient.get('/conversations/mood-stats');
    return response.data.data;
  },

  /**
   * Fetch the full set of conversations (all pages) so the UI can do accurate
   * client-side filtering, mood stats and pagination. Loops using the real
   * `total` returned by the backend.
   */
  async getAllConversations(
    type?: 'reservation' | 'inquiry',
    pageSize: number = 2000,
  ): Promise<Conversation[]> {
    const all: Conversation[] = [];
    let page = 1;
    // Hard cap on iterations as a safety net against an unexpected total.
    for (let i = 0; i < 100; i++) {
      const res = await this.getConversations(page, pageSize, type);
      all.push(...res.data);
      const total = res.pagination.total ?? all.length;
      if (all.length >= total || res.data.length === 0) break;
      page++;
    }
    return all;
  },

  /**
   * Get conversation details with messages
   */
  async getConversationDetails(
    conversationId: string,
    type: 'reservation' | 'inquiry'
  ): Promise<ConversationDetailsResponse> {
    const response = await apiClient.get(`/conversations/${encodeURIComponent(conversationId)}`, {
      params: { type }
    });
    return response.data;
  },

  /**
   * Get messages for a specific conversation
   */
  async getConversationMessages(conversationId: string): Promise<MessagesResponse> {
    const response = await apiClient.get(`/conversations/${encodeURIComponent(conversationId)}/messages`);
    return response.data;
  },

  /**
   * Parse guest data from JSON string
   */
  parseGuestData(guestDataJson?: string): ConversationGuest | null {
    if (!guestDataJson) return null;
    try {
      return JSON.parse(guestDataJson);
    } catch {
      return null;
    }
  },

  /**
   * Parse guests data from JSON string
   */
  parseGuestsData(guestsDataJson?: string): ConversationGuests | null {
    if (!guestsDataJson) return null;
    try {
      return JSON.parse(guestsDataJson);
    } catch {
      return null;
    }
  },

  /**
   * Parse sender data from JSON string
   */
  parseSenderData(senderDataJson?: string): any | null {
    if (!senderDataJson) return null;
    try {
      return JSON.parse(senderDataJson);
    } catch {
      return null;
    }
  },

  /**
   * Format date for display
   */
  formatDateForDisplay(dateString?: string): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  },

  /**
   * Format time for display
   */
  formatTimeForDisplay(dateString?: string): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  },

  /**
   * Get guest count summary
   */
  getGuestSummary(guestsData?: string): string {
    const guests = this.parseGuestsData(guestsData);
    if (!guests) return 'N/A';

    const parts = [];
    if (guests.adult_count > 0) parts.push(`${guests.adult_count} adult${guests.adult_count > 1 ? 's' : ''}`);
    if (guests.child_count > 0) parts.push(`${guests.child_count} child${guests.child_count > 1 ? 'ren' : ''}`);
    if (guests.infant_count > 0) parts.push(`${guests.infant_count} infant${guests.infant_count > 1 ? 's' : ''}`);
    
    return parts.length > 0 ? parts.join(', ') : `${guests.total} guest${guests.total > 1 ? 's' : ''}`;
  },

  /**
   * Get platform color for badges
   */
  getPlatformColor(platform: string): string {
    switch (platform.toLowerCase()) {
      case 'airbnb':
        return 'bg-red-100 text-red-700';
      case 'booking':
      case 'booking.com':
        return 'bg-blue-100 text-blue-700';
      case 'vrbo':
        return 'bg-yellow-100 text-yellow-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  },

};
