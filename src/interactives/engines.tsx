import { useEffect, useMemo, useRef, useState } from 'react';
import { Bars, Plot } from '../components/Plot';
import { Inline } from '../components/RichText';
import { Badge, Button, eng, Slider } from '../components/ui';
import { Wave } from '../components/Wave';
import { weightedScore } from '../lib/formulas';
import type { CalcSpec, MatrixSpec, RigSpec, SimSpec, SortSpec, TableSpec, TimelineSpec, WalkSpec } from './specs';

function fmt(v: number | string, format: string | undefined, unit = '', digits = 4) {
  if (typeof v === 'string') return v;
  if (!isFinite(v)) return v > 0 ? '∞' : '—';
  switch (format) {
    case 'fixed':
      return `${v.toFixed(digits)} ${unit}`.trim();
    case 'raw':
      return `${v} ${unit}`.trim();
    case 'pct':
      return `${v.toFixed(digits)} %`;
    default:
      return eng(v, unit, digits);
  }
}

export function Intro({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p className="mb-3 text-sm text-neutral-600 dark:text-neutral-300">
      <Inline text={text} />
    </p>
  );
}

// ---------------- Calculator ----------------
export function CalcEngine({ spec }: { spec: CalcSpec }) {
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(spec.inputs.map((i) => [i.key, i.default])));
  const si = useMemo(() => Object.fromEntries(spec.inputs.map((i) => [i.key, (vals[i.key] ?? 0) * (i.scale ?? 1)])), [vals, spec.inputs]);
  return (
    <div>
      <Intro text={spec.intro} />
      <div className="grid gap-3 sm:grid-cols-2">
        {spec.inputs.map((i) => (
          <label key={i.key} className="text-sm">
            <span className="block text-neutral-600 dark:text-neutral-300">
              {i.label} {i.unit && <span className="text-xs">({i.unit})</span>}
            </span>
            {i.options ? (
              <select
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white p-2 dark:border-neutral-600 dark:bg-neutral-800"
                value={vals[i.key]}
                onChange={(e) => setVals({ ...vals, [i.key]: parseFloat(e.target.value) })}
              >
                {i.options.map((o) => (
                  <option key={o.label} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="number"
                inputMode="decimal"
                step={i.step ?? 'any'}
                min={i.min}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white p-2 font-mono dark:border-neutral-600 dark:bg-neutral-800"
                value={Number.isNaN(vals[i.key]) ? '' : vals[i.key]}
                onChange={(e) => setVals({ ...vals, [i.key]: parseFloat(e.target.value) })}
              />
            )}
          </label>
        ))}
      </div>
      <div className="mt-4 divide-y divide-neutral-200 rounded-lg border border-neutral-200 dark:divide-neutral-700 dark:border-neutral-700" aria-live="polite">
        {spec.outputs.map((o) => {
          let v: number | string;
          let check = null;
          try {
            v = o.value(si);
            check = o.check?.(si) ?? null;
          } catch {
            v = '—';
          }
          return (
            <div key={o.label} className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
              <span>{o.label}</span>
              <span className="flex items-center gap-2 font-mono font-semibold">
                {fmt(v, o.format, o.unit, o.digits)}
                {check && <Badge tone={check.ok ? 'green' : 'red'}>{check.msg}</Badge>}
              </span>
            </div>
          );
        })}
      </div>
      {spec.note && <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{spec.note}</p>}
    </div>
  );
}

// ---------------- Parameter simulation ----------------
export function SimEngine({ spec }: { spec: SimSpec }) {
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(spec.params.map((p) => [p.key, p.default])));
  const si = useMemo(() => Object.fromEntries(spec.params.map((p) => [p.key, vals[p.key] * (p.scale ?? 1)])), [vals, spec.params]);
  const r = useMemo(() => spec.compute(si), [si, spec]);
  return (
    <div>
      <Intro text={spec.intro} />
      <div className="grid gap-4 md:grid-cols-[minmax(0,240px)_1fr]">
        <div className="space-y-3">
          {spec.params.map((p) =>
            p.options ? (
              <label key={p.key} className="block text-sm">
                {p.label}
                <select
                  className="mt-1 w-full rounded-lg border border-neutral-300 bg-white p-2 dark:border-neutral-600 dark:bg-neutral-800"
                  value={vals[p.key]}
                  onChange={(e) => setVals({ ...vals, [p.key]: parseFloat(e.target.value) })}
                >
                  {p.options.map((o) => (
                    <option key={o.label} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <Slider
                key={p.key}
                label={p.label}
                min={p.min}
                max={p.max}
                step={p.step}
                value={vals[p.key]}
                display={`${Number(vals[p.key].toPrecision(4))}${p.unit ? ' ' + p.unit : ''}`}
                onChange={(v) => setVals({ ...vals, [p.key]: v })}
              />
            ),
          )}
          {r.readouts && (
            <div className="space-y-1 rounded-lg bg-neutral-50 p-2 text-sm dark:bg-neutral-800" aria-live="polite">
              {r.readouts.map((ro) => (
                <div key={ro.label} className="flex justify-between gap-2">
                  <span>{ro.label}</span>
                  <span className={`font-mono font-semibold ${ro.ok === false ? 'text-red-600 dark:text-red-400' : ro.ok ? 'text-green-700 dark:text-green-400' : ''}`}>{ro.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          {r.series && <Plot series={r.series} hlines={r.hlines} xLabel={r.xLabel ?? ''} yLabel={r.yLabel ?? ''} logY={r.logY} yMin={r.yMin} yMax={r.yMax} />}
          {r.bars && <Bars {...r.bars} />}
        </div>
      </div>
      {spec.note && <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{spec.note}</p>}
    </div>
  );
}

// ---------------- Walkthrough ----------------
export function WalkEngine({ spec }: { spec: WalkSpec }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const step = spec.steps[i];
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (i < spec.steps.length - 1) setI(i + 1);
      else setPlaying(false);
    }, 2600);
    return () => clearTimeout(t);
  }, [playing, i, spec.steps.length]);
  const active = Array.isArray(step.active) ? step.active : step.active !== undefined ? [step.active] : [];
  return (
    <div>
      <Intro text={spec.intro} />
      {spec.nodes && (
        <ol className="mb-3 flex flex-wrap items-center gap-1 text-xs" aria-label="flow stages">
          {spec.nodes.map((n, k) => (
            <li key={n} className="flex items-center gap-1">
              <span
                className={`rounded-md border px-2 py-1 transition-colors duration-300 ${
                  active.includes(k) ? 'border-violet-500 bg-violet-600 text-white' : 'border-neutral-300 dark:border-neutral-600'
                }`}
              >
                {n}
              </span>
              {k < spec.nodes!.length - 1 && <span aria-hidden>→</span>}
            </li>
          ))}
        </ol>
      )}
      <div className="rounded-lg bg-neutral-50 p-3 dark:bg-neutral-800/60">
        <div className="mb-1 text-xs text-neutral-500 dark:text-neutral-400">
          Step {i + 1} / {spec.steps.length}
        </div>
        <h4 className="font-semibold">{step.title}</h4>
        <p className="mt-1 text-sm leading-relaxed">
          <Inline text={step.text} />
        </p>
        {step.wave && (
          <div className="mt-3 overflow-x-auto rounded bg-white p-2 dark:bg-neutral-900">
            <Wave signals={step.wave} highlight={step.highlight} marks={step.marks} />
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>
          ← Prev
        </Button>
        <Button onClick={() => setI(Math.min(spec.steps.length - 1, i + 1))} disabled={i === spec.steps.length - 1}>
          Next →
        </Button>
        <Button variant="ghost" onClick={() => (playing ? setPlaying(false) : (i === spec.steps.length - 1 && setI(0), setPlaying(true)))}>
          {playing ? '⏸ Pause' : '▶ Auto-play'}
        </Button>
      </div>
    </div>
  );
}

// ---------------- Decision matrix ----------------
export function MatrixEngine({ spec }: { spec: MatrixSpec }) {
  const [w, setW] = useState(spec.criteria.map((c) => c.weight));
  const scores = spec.options.map((o) => weightedScore(w, o.scores));
  const ranked = scores.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s);
  // Sensitivity: does the winner change if any single weight is perturbed by ±50%?
  const fragile = spec.criteria.some((_, k) =>
    [0.5, 1.5].some((f) => {
      const w2 = w.map((x, j) => (j === k ? x * f : x));
      const s2 = spec.options.map((o) => weightedScore(w2, o.scores));
      return s2.indexOf(Math.max(...s2)) !== ranked[0].i;
    }),
  );
  return (
    <div>
      <Intro text={spec.intro} />
      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {spec.criteria.map((c, k) => (
          <Slider key={c.name} label={`Weight: ${c.name}`} min={0} max={5} step={1} value={w[k]} onChange={(v) => setW(w.map((x, j) => (j === k ? v : x)))} />
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-neutral-300 dark:border-neutral-600">
              <th className="p-1 text-left">Option</th>
              {spec.criteria.map((c) => (
                <th key={c.name} className="p-1 text-center font-medium" title={c.note}>
                  {c.name}
                </th>
              ))}
              <th className="p-1 text-right">Score</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map(({ s, i }, rank) => {
              const o = spec.options[i];
              return (
                <tr key={o.name} className={`border-b border-neutral-100 dark:border-neutral-800 ${rank === 0 ? 'bg-green-50 dark:bg-green-950/40' : ''}`}>
                  <td className="p-1">
                    <div className="font-medium">
                      {o.name} {o.badge && <Badge tone="amber">{o.badge}</Badge>}
                    </div>
                    {o.note && <div className="text-xs text-neutral-500 dark:text-neutral-400">{o.note}</div>}
                  </td>
                  {o.scores.map((sc, k) => (
                    <td key={k} className="p-1 text-center">
                      <span className="inline-block w-6 rounded font-mono" style={{ background: `rgba(37,99,235,${sc / 6})`, color: sc > 3 ? 'white' : undefined }}>
                        {sc}
                      </span>
                    </td>
                  ))}
                  <td className="p-1 text-right font-mono font-semibold">{s.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs">
        Sensitivity: {fragile ? <Badge tone="amber">winner flips if one weight moves ±50 %</Badge> : <Badge tone="green">winner robust to ±50 % on any single weight</Badge>}
      </p>
      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">Scores are 1 (poor) to 5 (best) and are editorial judgments{spec.note ? `. ${spec.note}` : '.'}</p>
    </div>
  );
}

export function TableEngine({ spec }: { spec: TableSpec }) {
  const [q, setQ] = useState('');
  const rows = spec.rows.filter((r) => r.join(' ').toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <Intro text={spec.intro} />
      <input
        aria-label="Filter rows"
        placeholder="Filter…"
        className="mb-2 w-full rounded-lg border border-neutral-300 bg-white p-2 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-neutral-300 dark:border-neutral-600">
              {spec.columns.map((c) => (
                <th key={c} className="p-1 text-left font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-b border-neutral-100 align-top dark:border-neutral-800">
                {r.map((c, k) => (
                  <td key={k} className={`p-1 ${k === 0 ? 'font-medium' : ''}`}>
                    <Inline text={c} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {spec.note && <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">{spec.note}</p>}
    </div>
  );
}

// ---------------- Sort / ordering builder (touch friendly) ----------------
function shuffled<T>(a: T[], seed: number) {
  const r = [...a];
  let s = seed;
  for (let i = r.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  if (r.every((x, i) => x === a[i])) r.reverse();
  return r;
}

export function SortEngine({ spec }: { spec: SortSpec }) {
  const [order, setOrder] = useState(() => shuffled(spec.items, spec.items.length * 7 + 3));
  const [checked, setChecked] = useState(false);
  const drag = useRef<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return;
    const n = [...order];
    const [x] = n.splice(from, 1);
    n.splice(to, 0, x);
    setOrder(n);
    setChecked(false);
  };
  const correct = order.every((x, i) => x === spec.items[i]);
  return (
    <div>
      <Intro text={spec.intro} />
      <ol className="space-y-1">
        {order.map((it, i) => (
          <li
            key={it}
            draggable
            onDragStart={() => (drag.current = i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => drag.current !== null && move(drag.current, i)}
            className={`flex items-center gap-2 rounded-lg border p-2 text-sm ${
              checked ? (spec.items[i] === it ? 'border-green-500 bg-green-50 dark:bg-green-950/40' : 'border-red-400 bg-red-50 dark:bg-red-950/40') : 'border-neutral-300 dark:border-neutral-600'
            }`}
          >
            <span className="cursor-grab select-none text-neutral-400" aria-hidden>
              ⠿
            </span>
            <span className="flex-1">{it}</span>
            <Button variant="ghost" ariaLabel={`Move ${it} up`} onClick={() => move(i, i - 1)}>
              ↑
            </Button>
            <Button variant="ghost" ariaLabel={`Move ${it} down`} onClick={() => move(i, i + 1)}>
              ↓
            </Button>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex gap-2">
        <Button onClick={() => setChecked(true)}>Check order</Button>
        <Button variant="outline" onClick={() => (setOrder(shuffled(spec.items, Date.now() % 1000)), setChecked(false))}>
          Shuffle
        </Button>
      </div>
      {checked && (
        <p className={`mt-2 text-sm ${correct ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`} role="status">
          {correct ? `Correct. ${spec.explain}` : 'Not yet: red items are in the wrong position.'}
        </p>
      )}
    </div>
  );
}

// ---------------- Rig / bus builder (tap to add, works on touch) ----------------
export function RigEngine({ spec }: { spec: RigSpec }) {
  const [sel, setSel] = useState<string[]>(spec.initial ?? []);
  const selected = sel.map((id, k) => ({ ...spec.parts.find((p) => p.id === id)!, key: `${id}-${k}` }));
  const res = spec.evaluate(selected);
  const groups = [...new Set(spec.parts.map((p) => p.group))];
  return (
    <div>
      <Intro text={spec.intro} />
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h4 className="mb-1 text-sm font-semibold">Parts bin (tap or drag to add)</h4>
          {groups.map((g) => (
            <div key={g} className="mb-2">
              <div className="text-xs uppercase tracking-wide text-neutral-500">{g}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {spec.parts
                  .filter((p) => p.group === g)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)}
                      onClick={() => setSel([...sel, p.id])}
                      className="min-h-[36px] rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs hover:border-violet-500 dark:border-neutral-600 dark:bg-neutral-800"
                      title={Object.entries(p.props)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(', ')}
                    >
                      + {p.name}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const id = e.dataTransfer.getData('text/plain');
            if (id) setSel([...sel, id]);
          }}
          className="min-h-[140px] rounded-lg border-2 border-dashed border-neutral-300 p-2 dark:border-neutral-600"
        >
          <h4 className="mb-1 text-sm font-semibold">Your build ({selected.length})</h4>
          {selected.length === 0 && <p className="text-xs text-neutral-500">Drop or tap parts to add them.</p>}
          <ul className="space-y-1">
            {selected.map((p, k) => (
              <li key={p.key} className="flex items-center justify-between rounded bg-neutral-50 px-2 py-1 text-xs dark:bg-neutral-800">
                <span>
                  {p.name}{' '}
                  <span className="text-neutral-500">
                    {Object.entries(p.props)
                      .map(([a, b]) => `${a}=${b}`)
                      .join(' · ')}
                  </span>
                </span>
                <button type="button" className="ml-2 min-h-[44px] min-w-[44px] rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950" aria-label={`Remove ${p.name}`} onClick={() => setSel(sel.filter((_, j) => j !== k))}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2" aria-live="polite">
        <div className="space-y-1">
          {res.checks.map((c) => (
            <div key={c.msg} className="flex items-start gap-2 text-sm">
              <span aria-hidden>{c.ok ? '✅' : '⚠️'}</span>
              <span className={c.ok ? '' : 'text-red-700 dark:text-red-400'}>{c.msg}</span>
            </div>
          ))}
        </div>
        <div className="space-y-1 rounded-lg bg-neutral-50 p-2 text-sm dark:bg-neutral-800">
          {res.summary.map((s) => (
            <div key={s.label} className="flex justify-between">
              <span>{s.label}</span>
              <span className="font-mono">{s.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------- Duty-cycle timeline (battery life) ----------------
export function TimelineEngine({ spec }: { spec: TimelineSpec }) {
  const [blocks, setBlocks] = useState(spec.blocks);
  const [cap, setCap] = useState(220);
  const [derate, setDerate] = useState(0.7);
  const [iq, setIq] = useState(0.002);
  const T = blocks.reduce((s, b) => s + b.durationS, 0) || 1;
  const charge = blocks.reduce((s, b) => s + b.currentMa * b.durationS, 0);
  const iavg = charge / T + iq;
  const hours = (cap * derate) / iavg;
  const colors = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2'];
  return (
    <div>
      <Intro text={spec.intro} />
      <div className="relative mb-2 flex h-10 w-full overflow-hidden rounded bg-neutral-100 dark:bg-neutral-800" role="img" aria-label="charge per phase">
        {blocks.map((b, i) => (
          <div
            key={i}
            className="flex items-center justify-center overflow-hidden text-[10px] text-white"
            title={`${b.name}: ${((b.currentMa * b.durationS * 100) / (charge || 1)).toFixed(1)} % of charge`}
            style={{ width: `${(b.currentMa * b.durationS * 100) / (charge || 1)}%`, background: colors[i % colors.length] }}
          >
            {b.name}
          </div>
        ))}
      </div>
      <p className="mb-2 text-xs text-neutral-500">Bar width = share of total charge per cycle (not time). Long sleeps at µA often dominate.</p>
      <div className="space-y-1">
        {blocks.map((b, i) => (
          <div key={i} className="grid grid-cols-[1fr_90px_90px_32px] items-center gap-1 text-sm">
            <input aria-label="phase name" className="rounded border border-neutral-300 bg-white p-1 dark:border-neutral-600 dark:bg-neutral-800" value={b.name} onChange={(e) => setBlocks(blocks.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <input aria-label="current mA" type="number" step="any" className="rounded border border-neutral-300 bg-white p-1 font-mono dark:border-neutral-600 dark:bg-neutral-800" value={b.currentMa} onChange={(e) => setBlocks(blocks.map((x, j) => (j === i ? { ...x, currentMa: parseFloat(e.target.value) || 0 } : x)))} />
            <input aria-label="duration s" type="number" step="any" className="rounded border border-neutral-300 bg-white p-1 font-mono dark:border-neutral-600 dark:bg-neutral-800" value={b.durationS} onChange={(e) => setBlocks(blocks.map((x, j) => (j === i ? { ...x, durationS: parseFloat(e.target.value) || 0 } : x)))} />
            <button type="button" aria-label="remove phase" className="min-h-[44px] min-w-[44px] rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950" onClick={() => setBlocks(blocks.filter((_, j) => j !== i))}>
              ✕
            </button>
          </div>
        ))}
        <div className="grid grid-cols-[1fr_90px_90px_32px] text-xs text-neutral-500">
          <span>phase</span>
          <span>mA</span>
          <span>seconds</span>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {spec.library.map((b) => (
          <Button key={b.name} variant="outline" onClick={() => setBlocks([...blocks, b])}>
            + {b.name}
          </Button>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Slider label="Battery capacity" min={20} max={3000} step={10} value={cap} display={`${cap} mAh`} onChange={setCap} />
        <Slider label="Derating (pulse load, temp)" min={0.3} max={1} step={0.05} value={derate} display={`${derate}`} onChange={setDerate} />
        <Slider label="Always-on Iq (regulator, BOD)" min={0} max={0.1} step={0.0005} value={iq} display={`${(iq * 1000).toFixed(1)} µA`} onChange={setIq} />
      </div>
      <div className="mt-3 rounded-lg bg-neutral-50 p-2 font-mono text-sm dark:bg-neutral-800" aria-live="polite">
        I_avg = {(iavg * 1000).toFixed(2)} µA · cycle {T.toFixed(3)} s · life ≈ {hours > 48 ? `${(hours / 24).toFixed(1)} days (${(hours / 8760).toFixed(2)} years)` : `${hours.toFixed(1)} h`}
      </div>
    </div>
  );
}
