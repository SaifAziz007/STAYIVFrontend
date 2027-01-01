import type { AppScreenKey } from './route-permissions';

export type ChatActionType =
  | 'claim'
  | 'review'
  | 'lost-found'
  | 'issues'
  | 'payment'
  | 'form';

/** Maps reservation card action buttons to permission keys. */
export const CHAT_ACTION_TO_SCREEN: Record<ChatActionType, AppScreenKey> = {
  claim: 'CLAIMED_CHATS',
  review: 'REVIEW_REMOVAL',
  'lost-found': 'LOST_FOUND',
  issues: 'ISSUES',
  payment: 'PENDING_PAYMENTS',
  form: 'FORM_COLLECTION',
};
