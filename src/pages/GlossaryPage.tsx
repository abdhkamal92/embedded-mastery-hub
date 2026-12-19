import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GLOSSARY } from '../content';
import { Badge, Button, Card } from '../components/ui';
import { dueCards, reviewCard } from '../lib/progress';
import { useProgress } from '../lib/store';

function Flashcards() {
  const { p, update } = useProgress();
  const [domain, setDomain] = useState('All');
  const [flip, setFlip] = useState(false);
  const pool = GLOSSARY.filter((g) => domain === 'All' || g.domain === domain);
  const due = dueCards(p, pool.map((g) => g.term));
  const card = pool.find((g) => g.term === due[0]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="fd" className="text-sm">Deck</label>
        <select id="fd" value={domain} onChange={(e) => setDomain(e.target.value)} className="rounded-lg border border-neutral-300 bg-white px-2 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900">
          {['All', 'Foundations', 'Buses', 'Accessories', 'MCU', 'SBC', 'FPGA'].map((d) => <option key={d}>{d}</option>)}
        </select>
        <span className="text-sm text-neutral-500">{due.length} due of {pool.length}</span>
      </div>
      {card ? (
        <>
          <button type="button" onClick={() => setFlip(!flip)} aria-live="polite" className="brand-gradient flex min-h-[220px] w-full items-center justify-center rounded-2xl p-1 text-left">
            <span className="flex h-full min-h-[212px] w-full flex-col items-center justify-center rounded-xl bg-black/80 p-6 text-center text-white">
              <span className="text-xs uppercase tracking-wide text-yellow-400">{card.domain} · box {p.cards[card.term]?.box ?? 1}</span>
              <span className="mt-2 text-2xl font-bold">{card.term}</span>
              {flip ? <span className="mt-3 max-w-prose text-neutral-100">{card.def}</span> : <span className="mt-3 text-sm text-neutral-300">Tap to reveal</span>}
            </span>
          </button>
          {flip && (
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => { update((s) => reviewCard(s, card.term, false)); setFlip(false); }}>Again</Button>
              <Button className="flex-1" onClick={() => { update((s) => reviewCard(s, card.term, true)); setFlip(false); }}>Knew it</Button>
            </div>
          )}
        </>
      ) : (
        <Card><p>No cards due in this deck. Come back later, the spacing is 1, 3, 7, 16 and 35 days.</p></Card>
      )}
    </div>
  );
}

export default function GlossaryPage() {
  const [sp, setSp] = useSearchParams();
  const mode = sp.get('mode') === 'cards' ? 'cards' : 'list';
  const [q, setQ] = useState('');
  const list = useMemo(() => GLOSSARY.filter((g) => !q || (g.term + g.def).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.term.localeCompare(b.term)), [q]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-bold">Glossary</h1>
        <div role="tablist" className="flex gap-1">
          <Button variant={mode === 'list' ? 'primary' : 'outline'} onClick={() => setSp({})}>List</Button>
          <Button variant={mode === 'cards' ? 'primary' : 'outline'} onClick={() => setSp({ mode: 'cards' })}>Flashcards</Button>
        </div>
      </div>
      {mode === 'cards' ? <Flashcards /> : (
        <>
          <label htmlFor="gq" className="sr-only">Filter terms</label>
          <input id="gq" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Filter ${GLOSSARY.length} terms`} className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" />
          <dl className="grid gap-2 md:grid-cols-2">
            {list.map((g) => (
              <Card key={g.term}>
                <dt className="flex items-center gap-2 font-semibold">{g.term} <Badge>{g.domain}</Badge></dt>
                <dd className="mt-1 text-sm text-neutral-700 dark:text-neutral-300">{g.def}</dd>
              </Card>
            ))}
          </dl>
        </>
      )}
    </div>
  );
}
