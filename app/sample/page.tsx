import Link from 'next/link';

/** Where links to made-up companies of the demo workspace lead. */
export default async function SamplePage({ searchParams }: { searchParams: Promise<{ site?: string }> }) {
  const { site } = await searchParams;
  const name = /^(?:www\.)?([a-z0-9-]{1,60})\.example(?:\.com)?$/.exec(site ?? '')?.[1].replace(/-/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-6 text-lg leading-relaxed">
      <h1 className="text-3xl font-bold">{name ?? 'Sample company'}</h1>
      <p>This company is made up for the demo, so it has no real website.</p>
      <p>In your own workspace, this link opens the page where the AI found the information, so you can check it yourself.</p>
      <p>
        <Link href="/leads" className="font-semibold underline underline-offset-4">Back to Leads</Link>
      </p>
    </main>
  );
}
