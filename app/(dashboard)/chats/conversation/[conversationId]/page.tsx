import { redirect } from 'next/navigation';

/** Chats open beside the inbox now. Older links and notifications still point here. */
export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ conversationId: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  // Guesty and Hostaway keys contain a colon, which arrives encoded.
  const key = decodeURIComponent((await params).conversationId);
  const { type } = await searchParams;
  const to = new URLSearchParams({ open: key });
  if (type === 'reservation' || type === 'inquiry') to.set('type', type);
  redirect(`/chats/all?${to}`);
}
