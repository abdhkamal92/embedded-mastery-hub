import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CHAPTER_BY_ID, MILESTONES } from '../content';
import { Button, Card } from '../components/ui';
import { exportProgress, gantt, importProgress, isComplete, milestoneProgress, nextChapter, PASS_MARK } from '../lib/progress';
import { useProgress } from '../lib/store';
import { Bar } from './Home';

export default function ProgressPage() {
  const { p, update } = useProgress();
  const next = nextChapter(p, MILESTONES);
  const bars = gantt(p, MILESTONES);
  const total = bars.reduce((n, b) => n + b.weeks, 0);
  const today = Math.max(0, (Date.now() - new Date(p.start + 'T00:00:00').getTime()) / (7 * 86400000));
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Progress</h1>
      <Card>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">Next item</p>
        {next ? (
          <Link to={`/chapter/${next.chapter}`} className="text-lg font-semibold">{next.chapter}. {CHAPTER_BY_ID[next.chapter]?.title}</Link>
        ) : <p className="text-lg font-semibold">Everything is complete.</p>}
        <p className="mt-1 text-xs text-neutral-500">A chapter is complete once you open one of its interactives and score at least {PASS_MARK * 100} % on its quiz.</p>
      </Card>

      <section>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-lg font-bold">Timeline</h2>
          <label htmlFor="start" className="text-sm">Start</label>
          <input id="start" type="date" value={p.start} onChange={(e) => e.target.value && update((s) => ({ ...s, start: e.target.value }))} className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900" />
        </div>
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="relative min-w-[560px] space-y-2">
            {today <= total && <div className="absolute bottom-0 top-0 w-0.5 bg-red-500" style={{ left: `calc(9rem + (100% - 13rem) * ${today / total})` }} aria-label="Today" />}
            {bars.map((b) => {
              const m = MILESTONES.find((x) => x.id === b.id)!;
              const pr = milestoneProgress(p, m);
              return (
                <div key={b.id} className="flex items-center gap-2 text-sm">
                  <span className="w-36 shrink-0 truncate" title={b.title}>{b.id}. {b.title}</span>
                  <div className="relative h-7 flex-1">
                    <div className="absolute h-full overflow-hidden rounded-md bg-neutral-200 dark:bg-neutral-800" style={{ left: `${(b.startWeek / total) * 100}%`, width: `${(b.weeks / total) * 100}%` }}>
                      <div className="h-full bg-gradient-to-r from-violet-400 to-violet-300 dark:from-violet-700 dark:to-violet-600" style={{ width: `${pr.ratio * 100}%` }} />
                      <span className="absolute inset-0 flex items-center px-2 text-[11px] font-medium text-neutral-900 dark:text-white">{fmt(b.start)} → {fmt(b.end)}</span>
                    </div>
                  </div>
                  <label className="sr-only" htmlFor={`w-${b.id}`}>Weeks for {b.id}</label>
                  <input id={`w-${b.id}`} type="number" min={1} max={52} value={b.weeks} onChange={(e) => update((s) => ({ ...s, weeks: { ...s.weeks, [b.id]: Math.max(1, Number(e.target.value) || 1) } }))} className="w-14 rounded border border-neutral-300 bg-white px-1 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900" />
                  <span className="w-6 text-xs text-neutral-500">wk</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        {MILESTONES.map((m) => {
          const pr = milestoneProgress(p, m);
          return (
            <Card key={m.id}>
              <p className="font-semibold">{m.id}. {m.title} <span className="text-sm font-normal text-neutral-500">{pr.done}/{pr.total}</span></p>
              <Bar ratio={pr.ratio} label={`${m.id} progress`} />
              <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300"><strong>Exit artefact:</strong> {m.exit}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {m.chapters.map((c) => (
                  <Link key={c} to={`/chapter/${c}`} title={CHAPTER_BY_ID[c]?.title} className={`rounded px-2 py-1 text-xs font-semibold no-underline ${isComplete(p, c) ? 'bg-violet-600 text-white' : 'bg-neutral-200 dark:bg-neutral-800'}`}>{c}</Link>
                ))}
              </div>
            </Card>
          );
        })}
      </section>

      <Card>
        <h2 className="font-bold">Backup and move between devices</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-300">Progress is stored on this device only. Export it to move between the website and the Android app until multi-user sync exists.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button onClick={() => {
            const blob = new Blob([exportProgress(p)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `embedded-hub-progress-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(a.href);
          }}>Export</Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}>Import</Button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" aria-label="Import progress file" onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try { const s = importProgress(await f.text()); update(() => s); setMsg('Progress imported.'); } catch (err) { setMsg((err as Error).message); }
          }} />
        </div>
        {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
      </Card>
    </div>
  );
}
