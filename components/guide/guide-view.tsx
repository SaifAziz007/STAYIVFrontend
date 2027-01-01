'use client';

import { useMemo, useState, useSyncExternalStore, type MouseEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Download, ExternalLink, Search } from 'lucide-react';
import { Empty, quietButton, THEME } from '@/components/dashboard/ui';
import { usePageHeader } from '@/components/layout/page-header-context';
import { inputClass } from '@/components/teamwork/shared';
import { authApi, canViewScreen } from '@/lib/auth';
import pages from '@/lib/guide.json';
import { getRequiredScreenForPath } from '@/lib/route-permissions';
import { cn } from '@/lib/utils';
import './guide.css';

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };
const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&\w+;/g, (m) => ENTITIES[m] ?? m)
    .replace(/\s+/g, ' ');
const TOPICS = pages.map((p) => ({ ...p, text: plain(`${p.title} ${p.lead} ${p.html}`) }));
const SECTIONS = [...new Set(TOPICS.map((t) => t.section))];
type Topic = (typeof TOPICS)[number];

const href = (id: string) => `/guide?page=${id}`;

/** Every word must appear somewhere on the page; pages with the words in the title come first. */
function find(q: string): Topic[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const inText = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const found = TOPICS.filter((t) => inText(t.text));
  return [...found.filter((t) => inText(t.title)), ...found.filter((t) => !inText(t.title))];
}

/** The words around the first match, so people see why a page was found. */
function around(topic: Topic, q: string): string {
  const at = topic.text.toLowerCase().indexOf(q.toLowerCase().trim().split(/\s+/)[0]);
  // A match in the title says enough: show what the page is about.
  if (at < topic.title.length) return plain(topic.lead);
  const from = Math.max(0, topic.text.lastIndexOf(' ', Math.max(0, at - 50)));
  return `… ${topic.text.slice(from, from + 150).trim()} …`;
}

export function GuideView() {
  const id = useSearchParams().get('page');
  const topic = TOPICS.find((t) => t.id === id);
  const actions = useMemo(
    () => (
      <a href="/guide/StayIV-user-guide.pdf" download className={cn(THEME, quietButton, 'inline-flex items-center gap-2')}>
        <Download className="h-4 w-4" aria-hidden="true" /> Download as PDF
      </a>
    ),
    [],
  );
  usePageHeader({ title: 'Guide', description: 'How each page works, with pictures. All guests and amounts in the pictures are made up.', actions });
  return <div className={cn(THEME, 'text-[15px] leading-normal text-[var(--cc-ink)]')}>{topic ? <Page key={topic.id} topic={topic} /> : <Contents />}</div>;
}

function Contents() {
  const [q, setQ] = useState('');
  const found = q.trim() ? find(q) : null;
  return (
    <div className="max-w-5xl space-y-6">
      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--cc-mute)]" aria-hidden="true" />
        <input aria-label="Search the guide" placeholder="Search the guide, for example: refund, door code, statement" value={q} onChange={(e) => setQ(e.target.value)} className={cn(inputClass, 'pl-9')} />
      </div>
      {found ? (
        found.length ? (
          <ul className="max-w-3xl space-y-1">
            {found.map((t) => (
              <li key={t.id}>
                <Link href={href(t.id)} className="block rounded-xl px-3 py-2.5 hover:bg-[var(--cc-sky)]">
                  <span className="font-semibold">{t.title}</span>
                  <span className="block text-sm text-[var(--cc-mute)]">{around(t, q)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nothing found. Try one shorter word.</Empty>
        )
      ) : (
        <div className="columns-1 gap-10 md:columns-2">
          {SECTIONS.map((section) => (
            <section key={section} className="mb-7 break-inside-avoid">
              <h2 className="mb-1 text-lg font-semibold">{section}</h2>
              <ul>
                {TOPICS.filter((t) => t.section === section).map((t) => (
                  <li key={t.id} className="border-b border-[var(--cc-line)]">
                    <Link href={href(t.id)} className="block py-2.5 hover:text-[var(--cc-teal)] hover:underline">
                      {t.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function Page({ topic }: { topic: Topic }) {
  const router = useRouter();
  const at = TOPICS.indexOf(topic);
  const before = TOPICS[at - 1];
  const after = TOPICS[at + 1];
  // The signed-in person is only known in the browser, so the server leaves the link out.
  const mayOpen = useSyncExternalStore(
    () => () => {},
    () => {
      const screen = topic.open ? getRequiredScreenForPath(topic.open) : null;
      return !!topic.open && (!screen || canViewScreen(authApi.getUser(), screen));
    },
    () => false,
  );
  // Links inside the text are plain HTML; follow them without reloading the app.
  const follow = (e: MouseEvent<HTMLDivElement>) => {
    const link = (e.target as HTMLElement).closest('a');
    const to = link?.getAttribute('href');
    if (!to?.startsWith('/guide?') || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    router.push(to);
  };
  return (
    <article className="guide">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/guide" className="inline-flex items-center gap-1.5 font-semibold">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All topics
        </Link>
        {mayOpen ? (
          <Link href={topic.open!} className="inline-flex items-center gap-1.5 font-semibold">
            Open this page in StayIV <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      <h2 className="text-2xl font-semibold">{topic.title}</h2>
      {/* Our own text from lib/guide.json. */}
      <div onClick={follow}>
        <p className="guide-lead" dangerouslySetInnerHTML={{ __html: topic.lead }} />
        <div className="guide-body" dangerouslySetInnerHTML={{ __html: topic.html }} />
      </div>
      <nav aria-label="More of the guide" className="mt-8 flex flex-wrap justify-between gap-4 border-t border-[var(--cc-line)] pt-4">
        {before ? (
          <Link href={href(before.id)} className="inline-flex items-center gap-1.5">
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" /> {before.title}
          </Link>
        ) : (
          <span />
        )}
        {after ? (
          <Link href={href(after.id)} className="inline-flex items-center gap-1.5">
            {after.title} <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        ) : null}
      </nav>
    </article>
  );
}
