import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useParams } from 'react-router-dom';
import { CHAPTERS, CHAPTER_BY_ID, LIBRARY_BY_ID, TEST_OUT } from '../content';
import type { Chapter } from '../content/types';
import { Badge, Button, Card } from '../components/ui';
import { Inline, RichParagraphs } from '../components/RichText';
import { Tex } from '../components/Tex';
import { Interactive, TYPE_LABEL, specTitle } from '../interactives/registry';
import { PASS_MARK, isComplete, recordQuiz, scoreQuiz } from '../lib/progress';
import { useProgress } from '../lib/store';
import { LicenseBadge } from './LibraryPage';

function InteractiveSlot({ chapter, id, type }: { chapter: string; id: string; type: keyof typeof TYPE_LABEL }) {
  const [open, setOpen] = useState(false);
  const { update } = useProgress();
  return (
    <Card>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <Badge tone="violet">{TYPE_LABEL[type]}</Badge>
          <h3 className="mt-1 font-semibold leading-snug">{specTitle(id)}</h3>
        </div>
        <Button
          variant={open ? 'outline' : 'primary'}
          className="shrink-0"
          ariaLabel={`${open ? 'Close' : 'Open'} ${specTitle(id)}`}
          onClick={() => {
            setOpen(!open);
            if (!open) update((s) => ({ ...s, opened: { ...s.opened, [chapter]: true } }));
          }}
        >
          {open ? 'Close' : 'Open'}
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }} className="overflow-hidden">
            <div className="mt-3"><Interactive id={id} /></div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

function Quiz({ ch }: { ch: Chapter }) {
  const { p, update } = useProgress();
  const [ans, setAns] = useState<(number | null)[]>(() => ch.quiz.map(() => null));
  const [submitted, setSubmitted] = useState(false);
  const res = scoreQuiz(ans, ch.quiz.map((q) => q.answer));
  const best = p.quiz[ch.id];
  return (
    <section aria-labelledby="quiz-h">
      <h2 id="quiz-h" className="mb-2 text-lg font-bold">Quiz {best !== undefined && <span className="text-sm font-normal text-neutral-500">(best {Math.round(best * 100)} %)</span>}</h2>
      <ol className="space-y-4">
        {ch.quiz.map((q, i) => (
          <li key={i}>
            <fieldset>
              <legend className="mb-2 font-medium"><Inline text={`${i + 1}. ${q.q}`} /></legend>
              <div className="space-y-1">
                {q.options.map((o, j) => {
                  const chosen = ans[i] === j;
                  const state = submitted ? (j === q.answer ? 'border-green-600 bg-green-50 dark:bg-green-950' : chosen ? 'border-red-600 bg-red-50 dark:bg-red-950' : 'border-neutral-300 dark:border-neutral-700') : chosen ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/50' : 'border-neutral-300 dark:border-neutral-700';
                  return (
                    <motion.label
                      key={j}
                      animate={submitted && chosen && j !== q.answer ? { x: [0, -6, 6, -4, 4, 0] } : submitted && j === q.answer ? { scale: [1, 1.02, 1] } : { x: 0, scale: 1 }}
                      transition={{ duration: 0.35 }}
                      whileTap={submitted ? undefined : { scale: 0.98 }}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${state}`}
                    >
                      <input type="radio" name={`q${i}`} className="accent-violet-500" checked={chosen} disabled={submitted} onChange={() => setAns(ans.map((a, k) => (k === i ? j : a)))} />
                      <Inline text={o} />
                    </motion.label>
                  );
                })}
              </div>
              <AnimatePresence>
                {submitted && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.05 * i }} className="mt-2 rounded-lg border-l-4 border-violet-500 bg-violet-50 px-3 py-2 text-sm text-neutral-800 dark:bg-violet-950/40 dark:text-neutral-200">
                    <Inline text={q.explain} />
                  </motion.p>
                )}
              </AnimatePresence>
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!submitted ? (
          <Button disabled={ans.some((a) => a === null)} onClick={() => { setSubmitted(true); update((s) => recordQuiz(s, ch.id, res.ratio)); }}>Submit answers</Button>
        ) : (
          <>
            <motion.p initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }} role="status" className={`rounded-lg px-3 py-2 font-semibold ${res.ratio >= PASS_MARK ? 'bg-green-100 text-green-900 dark:bg-green-900/50 dark:text-green-100' : 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100'}`}>{res.correct} / {res.total} · {Math.round(res.ratio * 100)} % {res.ratio >= PASS_MARK ? '· passed' : `· ${Math.round(PASS_MARK * 100)} % needed`}</motion.p>
            <Button variant="outline" onClick={() => { setAns(ch.quiz.map(() => null)); setSubmitted(false); }}>Retry</Button>
          </>
        )}
      </div>
    </section>
  );
}

export default function ChapterPage() {
  const { id = '' } = useParams();
  const { p } = useProgress();
  const ch = CHAPTER_BY_ID[id];
  if (!ch) return <p>Unknown chapter.</p>;
  const idx = CHAPTERS.indexOf(ch);
  const prev = CHAPTERS[idx - 1];
  const next = CHAPTERS[idx + 1];
  return (
    <article className="space-y-6" key={ch.id}>
      <header>
        <p className="text-sm text-neutral-500 dark:text-neutral-400"><Link to={`/part/${ch.part}`} className="inline-flex min-h-[44px] items-center font-medium text-violet-700 dark:text-violet-300">← Part {ch.part}</Link> · Chapter {ch.id}</p>
        <h1 className="text-2xl font-bold">{ch.title}</h1>
        <div className="mt-2 flex flex-wrap gap-1">
          {isComplete(p, ch.id) && <Badge tone="green">Complete</Badge>}
          {TEST_OUT.includes(ch.id) && <Badge tone="violet">Test-out candidate: try the quiz first</Badge>}
        </div>
        <p className="mt-3 text-neutral-700 dark:text-neutral-300"><Inline text={ch.summary} /></p>
      </header>

      <Card>
        <h2 className="mb-2 font-bold">You will be able to</h2>
        <ul className="ml-5 list-disc space-y-1 text-sm">{ch.objectives.map((o, i) => <li key={i}><Inline text={o} /></li>)}</ul>
      </Card>

      {ch.sections.map((s, i) => (
        <section key={i} className="space-y-2 leading-relaxed">
          <h2 className="text-lg font-bold">{s.h}</h2>
          <RichParagraphs paras={s.p} />
        </section>
      ))}

      {ch.equations.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-bold">Key equations</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {ch.equations.map((e, i) => (
              <Card key={i}>
                <p className="text-sm font-semibold">{e.label} {e.std && <Badge>textbook</Badge>}</p>
                <div className="overflow-x-auto py-2"><Tex tex={e.tex} block /></div>
                {e.note && <p className="text-xs text-neutral-600 dark:text-neutral-400"><Inline text={e.note} /></p>}
              </Card>
            ))}
          </div>
        </section>
      )}

      {ch.interactives.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Interactive lab</h2>
          {ch.interactives.map((it) => <InteractiveSlot key={it.id} chapter={ch.id} id={it.id} type={it.type} />)}
        </section>
      )}

      {ch.quiz.length > 0 && <Quiz key={ch.id} ch={ch} />}

      {ch.library.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-bold">Sources in the library</h2>
          <ul className="space-y-1 text-sm">
            {ch.library.map((lid) => {
              const d = LIBRARY_BY_ID[lid];
              return d ? (
                <li key={lid} className="flex flex-wrap items-center gap-2">
                  <a href={d.url} target="_blank" rel="noreferrer" className="font-medium underline">{d.title}</a>
                  <span className="text-neutral-500">{d.vendor}</span>
                  <LicenseBadge doc={d} />
                </li>
              ) : null;
            })}
          </ul>
        </section>
      )}

      {ch.verify && ch.verify.length > 0 && (
        <aside className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm dark:border-amber-700 dark:bg-amber-950/40">
          <h2 className="mb-1 font-bold">Still to verify</h2>
          <p className="mb-1 text-neutral-700 dark:text-neutral-300">These facts come from secondary sources or memory and should be checked against the primary document before you rely on them.</p>
          <ul className="ml-5 list-disc space-y-1">{ch.verify.map((v, i) => <li key={i}><Inline text={v} /></li>)}</ul>
        </aside>
      )}

      <nav className="flex justify-between gap-2 border-t border-neutral-200 pt-4 dark:border-neutral-800" aria-label="Chapter navigation">
        {prev ? <Link to={`/chapter/${prev.id}`} className="text-sm">← {prev.id} {prev.title}</Link> : <span />}
        {next ? <Link to={`/chapter/${next.id}`} className="text-right text-sm">{next.id} {next.title} →</Link> : <span />}
      </nav>
    </article>
  );
}
