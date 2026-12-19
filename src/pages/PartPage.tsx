import { Link, useParams } from 'react-router-dom';
import { PARTS, TEST_OUT, chaptersOf } from '../content';
import type { PartId } from '../content/types';
import { Badge } from '../components/ui';
import { isComplete } from '../lib/progress';
import { useProgress } from '../lib/store';
import { TYPE_LABEL } from '../interactives/registry';

export default function PartPage() {
  const { id } = useParams();
  const { p } = useProgress();
  const parts = id ? PARTS.filter((x) => x.id === id) : PARTS;
  if (!parts.length) return <p>Unknown part.</p>;
  return (
    <div className="space-y-8">
      {parts.map((pt) => (
        <section key={pt.id}>
          <h1 className="text-xl font-bold">Part {pt.id}. {pt.title}</h1>
          <p className="mb-3 text-sm text-neutral-600 dark:text-neutral-300">{pt.blurb}</p>
          <ol className="space-y-2">
            {chaptersOf(pt.id as PartId).map((c) => {
              const s = p.quiz[c.id];
              const done = isComplete(p, c.id);
              return (
                <li key={c.id}>
                  <Link to={`/chapter/${c.id}`} className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-white p-3 no-underline hover:border-yellow-500 dark:border-neutral-800 dark:bg-neutral-900">
                    <span className={`mt-0.5 flex h-8 w-10 shrink-0 items-center justify-center rounded-md text-sm font-bold ${done ? 'bg-yellow-400 text-black' : 'bg-neutral-200 dark:bg-neutral-800'}`}>{c.id}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{c.title}</span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {[...new Set(c.interactives.map((i) => i.type))].map((t) => <Badge key={t}>{TYPE_LABEL[t]}</Badge>)}
                        {TEST_OUT.includes(c.id) && <Badge tone="violet">Test-out</Badge>}
                        {s !== undefined && <Badge tone={s >= 0.8 ? 'green' : 'amber'}>Quiz {Math.round(s * 100)} %</Badge>}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
