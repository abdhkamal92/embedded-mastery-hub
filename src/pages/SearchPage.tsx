import { Link, useSearchParams } from 'react-router-dom';
import { CHAPTERS, GLOSSARY, LIBRARY } from '../content';
import { Card } from '../components/ui';

export function search(q: string) {
  const t = q.trim().toLowerCase();
  if (!t) return { chapters: [], terms: [], docs: [] };
  const words = t.split(/\s+/);
  const hit = (s: string) => { const l = s.toLowerCase(); return words.every((w) => l.includes(w)); };
  return {
    chapters: CHAPTERS.filter((c) => hit([c.id, c.title, c.summary, ...c.objectives, ...c.sections.flatMap((s) => [s.h, ...s.p])].join(' '))),
    terms: GLOSSARY.filter((g) => hit(g.term + ' ' + g.def)),
    docs: LIBRARY.filter((d) => hit([d.title, d.vendor, ...d.tags].join(' '))),
  };
}

export default function SearchPage() {
  const [sp] = useSearchParams();
  const q = sp.get('q') ?? '';
  const r = search(q);
  const n = r.chapters.length + r.terms.length + r.docs.length;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Search: “{q}”</h1>
      <p className="text-sm text-neutral-500" role="status">{n} results</p>
      {r.chapters.length > 0 && <section><h2 className="mb-2 font-bold">Chapters</h2><ul className="space-y-1">{r.chapters.map((c) => <li key={c.id}><Link to={`/chapter/${c.id}`}>{c.id}. {c.title}</Link></li>)}</ul></section>}
      {r.terms.length > 0 && <section><h2 className="mb-2 font-bold">Glossary</h2><div className="grid gap-2 md:grid-cols-2">{r.terms.map((g) => <Card key={g.term}><p className="font-semibold">{g.term}</p><p className="text-sm">{g.def}</p></Card>)}</div></section>}
      {r.docs.length > 0 && <section><h2 className="mb-2 font-bold">Library</h2><ul className="space-y-1">{r.docs.map((d) => <li key={d.id}><a href={d.url} target="_blank" rel="noreferrer">{d.title}</a> <span className="text-sm text-neutral-500">{d.vendor}</span></li>)}</ul></section>}
    </div>
  );
}
