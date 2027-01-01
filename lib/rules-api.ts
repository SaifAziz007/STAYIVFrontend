import apiClient from './api-client';

export const RULE_TOPICS = [
  { value: 'pets', label: 'Pets' },
  { value: 'refunds', label: 'Refunds and discounts' },
  { value: 'checkin', label: 'Check-in and checkout' },
  { value: 'guests', label: 'Number of guests' },
  { value: 'parties', label: 'Parties and events' },
  { value: 'payments', label: 'Payments' },
  { value: 'messages', label: 'How we write to guests' },
  { value: 'other', label: 'Other' },
];
export const topicLabel = (topic: string) => RULE_TOPICS.find((t) => t.value === topic)?.label ?? 'Other';

export interface RuleInput {
  topic: string;
  title: string;
  body: string;
  /** Empty means every home. */
  propertyKeys: string[];
  startsOn: string | null;
  endsOn: string | null;
  yearly: boolean;
  active: boolean;
}

export interface TeamRule extends RuleInput {
  id: string;
  changedAt: string;
  changedBy?: string | null;
}

export interface RuleFlag {
  id: string;
  ruleId: string | null;
  ruleTitle: string;
  conversationId: string;
  conversationType: 'reservation' | 'inquiry';
  guestName: string | null;
  propertyName: string | null;
  excerpt: string;
  reason: string;
  status: 'open' | 'resolved' | 'not_a_problem';
  sentAt: string;
}

export interface RuleProblem {
  ruleId: string;
  title: string;
  body: string;
  reason: string;
}

export const rulesApi = {
  list: async (): Promise<TeamRule[]> => (await apiClient.get('/rules')).data.data,
  save: async (rule: RuleInput, id?: string) => {
    if (id) await apiClient.put(`/rules/${id}`, rule);
    else await apiClient.post('/rules', rule);
  },
  remove: async (id: string) => {
    await apiClient.delete(`/rules/${id}`);
  },
  flags: async (): Promise<RuleFlag[]> => (await apiClient.get('/rules/flags')).data.data,
  closeFlag: async (id: string, status: RuleFlag['status']) => {
    await apiClient.put(`/rules/flags/${id}`, { status });
  },
  /** Before sending. `checked` is false when the AI did not answer. */
  check: async (conversationId: string, text: string): Promise<{ checked: boolean; problems: RuleProblem[] }> =>
    (await apiClient.post('/rules/check', { conversationId, text }, { timeout: 10_000 })).data.data,
  sentAnyway: async (conversationId: string, text: string, messageId: number, problems: RuleProblem[]) => {
    await apiClient.post('/rules/sent-anyway', {
      conversationId,
      text,
      messageId: String(messageId),
      problems: problems.map(({ ruleId, reason }) => ({ ruleId, reason })),
    });
  },
  /** Reads the replies of one chat that were not checked yet. */
  review: async (conversationId: string): Promise<{ checked: boolean; flagged: number }> =>
    (await apiClient.post(`/rules/review/${encodeURIComponent(conversationId)}`)).data.data,
  scan: async (): Promise<{ checked: number; failed: number; flagged: number; left: number }> =>
    (await apiClient.post('/rules/scan', undefined, { timeout: 180_000 })).data.data,
};
