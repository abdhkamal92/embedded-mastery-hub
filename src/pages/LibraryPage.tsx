import { useMemo, useState } from 'react';
import { CHAPTERS, LIBRARY } from '../content';
import type { LibraryDoc } from '../content/types';
import { Badge, Card } from '../components/ui';
import type { ReadStatus } from '../lib/progress';
import { useProgress } from '../lib/store';

export function LicenseBadge({ doc }: { doc: LibraryDoc }) {
  const map = {
    link: { tone: 'slate', t: 'Link only' },
    redistributable: { tone: 'green', t: 'Redistributable' },
    members: { tone: 'red', t: 'Members only' },
    paywalled: { tone: 'red', t: 'Paid' },
  } as const;
  const m = map[doc.license];
  return (
    <>
      <Badge tone={m.tone}>{m.t}</Badge>
      {!doc.verified && <Badge tone="amber">URL unverified</Badge>}
    </>
  );
}

const CATS = ['All', 'Datasheet', 'Reference manual', 'Specification', 'App note', 'User guide', 'Software docs', 'Article', 'Book'] as const;
const DOMS = ['All', 'Foundations', 'Buses', 'Accessories', 'MCU', 'SBC', 'FPGA'] as const;
const STATUS: ReadStatus[] = ['unread', 'reading', 'read'];

/** Chapters that cite each doc. */
const CITED: Record<string, string[]> = {};
for (const c of CHAPTERS) for (const l of c.library) (CITED[l] ??= []).push(c.id);

export default function LibraryPage() {
  const { p, update } = useProgress();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('All');
  const [dom, setDom] = useState<string>('All');
  const [st, setSt] = useState<string>('All');
  const docs = useMemo(() => {
    const ql = q.toLowerCase();
    return LIBRARY.filter(
      (d) =>
        (cat === 'All' || d.category === cat) &&
        (dom === 'All' || d.domain === dom) &&
        (st === 'All' || (p.reading[d.id] ?? 'unread') === st) &&
        (!ql || [d.title, d.vendor, d.docNumber ?? '', ...d.tags].join(' ').toLowerCase().includes(ql)),
    );
  }, [q, cat, dom, st, p.reading]);
  const sel = 'rounded-lg border border-neutral-300 bg-white px-2 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900';
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Document library</h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-300">
        {LIBRARY.length} datasheets, manuals, specifications and articles. Documents open at the vendor's site: most vendor PDFs do not allow re-hosting. Only the Raspberry Pi HAT+ spec (CC BY-ND 4.0) is confirmed redistributable.
      </p>
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="lq">Filter</label>
        <input id="lq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, vendor or tag" className={`${sel} min-w-[12rem] flex-1`} />
        <label className="sr-only" htmlFor="lc">Category</label>
        <select id="lc" className={sel} value={cat} onChange={(e) => setCat(e.target.value)}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
        <label className="sr-only" htmlFor="ld">Domain</label>
        <select id="ld" className={sel} value={dom} onChange={(e) => setDom(e.target.value)}>{DOMS.map((c) => <option key={c}>{c}</option>)}</select>
        <label className="sr-only" htmlFor="ls">Reading status</label>
        <select id="ls" className={sel} value={st} onChange={(e) => setSt(e.target.value)}>{['All', ...STATUS].map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <p className="text-xs text-neutral-500">{docs.length} shown</p>
      <ul className="grid gap-3 md:grid-cols-2">
        {docs.map((d) => (
          <li key={d.id}>
            <Card className="h-full">
              <a href={d.url} target="_blank" rel="noreferrer" className="font-semibold underline">{d.title}</a>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">{d.vendor} · {d.category} · {d.domain}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                <LicenseBadge doc={d} />
                {d.tags.map((t) => <Badge key={t} tone="blue">{t}</Badge>)}
              </div>
              {d.licenseNote && <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">{d.licenseNote}</p>}
              <div className="mt-2 flex items-center gap-2 text-xs">
                <label htmlFor={`rs-${d.id}`}>Status</label>
                <select id={`rs-${d.id}`} className={sel} value={p.reading[d.id] ?? 'unread'} onChange={(e) => update((s) => ({ ...s, reading: { ...s.reading, [d.id]: e.target.value as ReadStatus } }))}>
                  {STATUS.map((x) => <option key={x}>{x}</option>)}
                </select>
                {CITED[d.id] && <span className="text-neutral-500">Cited in {CITED[d.id].join(', ')}</span>}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
