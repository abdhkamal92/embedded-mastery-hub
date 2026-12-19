import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CHAPTER_BY_ID, CHAPTERS, GLOSSARY, LIBRARY, MILESTONES, PARTS, chaptersOf } from '../content';
import { Card } from '../components/ui';
import { isComplete, milestoneProgress, nextChapter, dueCards } from '../lib/progress';
import { useProgress } from '../lib/store';

export function Bar({ ratio, label }: { ratio: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)} className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
      <motion.div className="h-full rounded-full bg-gradient-to-r from-violet-800 via-violet-500 to-violet-200" initial={{ width: 0 }} animate={{ width: `${Math.round(ratio * 100)}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
    </div>
  );
}

export default function Home() {
  const { p } = useProgress();
  const next = nextChapter(p, MILESTONES);
  const done = CHAPTERS.filter((c) => isComplete(p, c.id)).length;
  const due = dueCards(p, GLOSSARY.map((g) => g.term)).length;
  return (
    <div className="space-y-6">
      <section className="brand-gradient-rev relative overflow-hidden rounded-2xl p-6 text-white sm:p-8">
        <div className="relative max-w-xl rounded-xl bg-black/70 p-5 backdrop-blur-sm">
          <h1 className="text-2xl font-bold sm:text-3xl">Embedded <span className="text-violet-300">Mastery</span> Hub</h1>
          <p className="mt-2 text-sm text-neutral-200">SBCs, microcontrollers and FPGAs at expert depth: {CHAPTERS.length} chapters, live simulations, calculators, 3D boards, an in-browser Verilog flow and a {LIBRARY.length}-document library.</p>
          {next ? (
            <Link to={`/chapter/${next.chapter}`} className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-violet-600 px-4 font-semibold text-white no-underline hover:bg-violet-500">
              Continue: {next.chapter} {CHAPTER_BY_ID[next.chapter]?.title}
            </Link>
          ) : (
            <p className="mt-4 font-semibold text-violet-200">All milestones complete.</p>
          )}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><p className="text-sm text-neutral-500 dark:text-neutral-400">Chapters complete</p><p className="text-2xl font-bold">{done} / {CHAPTERS.length}</p><Bar ratio={done / CHAPTERS.length} label="Chapters complete" /></Card>
        <Card><p className="text-sm text-neutral-500 dark:text-neutral-400">Current milestone</p><p className="text-lg font-bold">{next ? `${next.milestone.id}. ${next.milestone.title}` : 'Done'}</p>{next && <Bar ratio={milestoneProgress(p, next.milestone).ratio} label="Milestone progress" />}</Card>
        <Card><p className="text-sm text-neutral-500 dark:text-neutral-400">Flashcards due</p><p className="text-2xl font-bold">{due}</p><Link to="/glossary?mode=cards" className="text-sm font-medium text-violet-700 underline dark:text-violet-300">Review now</Link></Card>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Parts</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PARTS.map((pt) => {
            const chs = chaptersOf(pt.id);
            const d = chs.filter((c) => isComplete(p, c.id)).length;
            return (
              <Link key={pt.id} to={`/part/${pt.id}`} className="block rounded-xl border border-neutral-200 bg-white p-4 no-underline shadow-sm transition hover:border-violet-500 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-black font-bold text-violet-300 dark:bg-violet-600 dark:text-white">{pt.id}</span>
                  <div><p className="font-semibold">{pt.title}</p><p className="text-xs text-neutral-500 dark:text-neutral-400">{chs.length} chapters · {d} done</p></div>
                </div>
                <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{pt.blurb}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
