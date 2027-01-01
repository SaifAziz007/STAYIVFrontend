'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { THEME } from '@/components/dashboard/ui';
import ClaimChatModal from '@/components/claim-chat-modal';
import FormCollectionModal from '@/components/form-collection-modal';
import IssuesModal from '@/components/issues-modal';
import PendingPaymentModal from '@/components/pending-payment-modal';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { authApi, canViewScreen } from '@/lib/auth';
import { CHAT_ACTION_TO_SCREEN, type ChatActionType } from '@/lib/chat-action-permissions';
import { claimedChatsApi } from '@/lib/claimed-chats-api';
import { conversationsApi, type ReservationConversation } from '@/lib/conversations-api';
import { formCollectionApi } from '@/lib/form-collection-api';
import { issuesApi } from '@/lib/issues-api';
import { lostAndFoundApi } from '@/lib/lost-found-api';
import { pendingPaymentsApi } from '@/lib/pending-payments-api';
import { resolvePropertyNameFromReservation } from '@/lib/reservation-property-display';
import { reviewRemovalApi } from '@/lib/review-removal-api';
import { cn } from '@/lib/utils';

const ACTIONS: { type: ChatActionType; label: string; done: string; ids: () => Promise<string[]> }[] = [
  { type: 'issues', label: 'Report an issue', done: 'Issue reported', ids: () => issuesApi.getIssueReservationIds() },
  { type: 'payment', label: 'Payment to collect', done: 'Payment added', ids: () => pendingPaymentsApi.getPaymentReservationIds() },
  { type: 'claim', label: 'Damage claim', done: 'Claim started', ids: () => claimedChatsApi.getClaimedReservationIds() },
  { type: 'lost-found', label: 'Lost item', done: 'Lost item added', ids: () => lostAndFoundApi.getLostAndFoundReservationIds() },
  { type: 'review', label: 'Ask to remove a review', done: 'Removal asked', ids: () => reviewRemovalApi.getReviewRemovalReservationIds() },
  { type: 'form', label: 'Form or document', done: 'Form added', ids: () => formCollectionApi.getFormCollectionReservationIds() },
];

function reservationData(r: ReservationConversation) {
  const guest = conversationsApi.parseGuestData(r.guestData);
  const guests = conversationsApi.parseGuestsData(r.guestsData);
  return {
    reservationId: r.id,
    reservationCode: r.code || '',
    guestName: guest ? `${guest.first_name} ${guest.last_name || ''}`.trim() : 'Guest',
    guestEmail: guest?.email || '',
    guestPhone: guest?.phone_numbers?.[0] || '',
    propertyName: resolvePropertyNameFromReservation(r) ?? '',
    checkInDate: r.arrivalDate || '',
    checkOutDate: r.departureDate || '',
    platform: r.platform,
    numberOfGuests: (guests?.adult_count || 0) + (guests?.child_count || 0) || 1,
    conversationId: r.conversationId || r.id,
  };
}

/** Starts a claim, an issue, a payment and so on from a chat. */
export function LogMenu({ reservation, onDone }: { reservation: ReservationConversation; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<Partial<Record<ChatActionType, boolean>>>({});
  const [modal, setModal] = useState<ChatActionType | null>(null);
  const user = authApi.getUser();
  const actions = ACTIONS.filter((a) => user && canViewScreen(user, CHAT_ACTION_TO_SCREEN[a.type]));
  if (!actions.length) return null;

  const show = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    for (const action of actions)
      action
        .ids()
        .then((ids) => setDone((d) => ({ ...d, [action.type]: ids.includes(reservation.id) })))
        .catch(() => {
          // The action stays available; the form itself refuses duplicates.
        });
  };
  const close = () => {
    setModal(null);
    onDone();
  };
  const props = { isOpen: true, onClose: close, reservationData: reservationData(reservation) };

  return (
    <>
      <Popover open={open} onOpenChange={show}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--cc-line)] bg-[var(--cc-card)] px-3.5 text-sm font-semibold hover:bg-[var(--cc-sky)]"
          >
            Add to <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className={cn(THEME, 'w-64 rounded-2xl border-[var(--cc-line)] bg-[var(--cc-card)] p-2 text-[15px] text-[var(--cc-ink)]')}
        >
          {actions.map((a) => (
            <button
              key={a.type}
              type="button"
              disabled={done[a.type]}
              onClick={() => {
                setOpen(false);
                setModal(a.type);
              }}
              className="block w-full rounded-lg px-3 py-2 text-left hover:bg-[var(--cc-sky)] disabled:text-[var(--cc-mute)] disabled:hover:bg-transparent"
            >
              {done[a.type] ? a.done : a.label}
            </button>
          ))}
        </PopoverContent>
      </Popover>
      {modal === 'claim' || modal === 'review' || modal === 'lost-found' ? (
        <ClaimChatModal {...props} actionType={modal} />
      ) : null}
      {modal === 'issues' ? <IssuesModal {...props} /> : null}
      {modal === 'payment' ? <PendingPaymentModal {...props} /> : null}
      {modal === 'form' ? <FormCollectionModal {...props} /> : null}
    </>
  );
}
