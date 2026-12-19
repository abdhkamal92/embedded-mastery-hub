export interface Series {
  name: string;
  points: [number, number][];
  color?: string;
  dashed?: boolean;
}
export interface HLine {
  y: number;
  label: string;
  color?: string;
}

const PALETTE = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2'];

function nice(v: number) {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e4 || a < 1e-2) return v.toExponential(1);
  return Number(v.toPrecision(3)).toString();
}

export function Plot({
  series,
  hlines = [],
  xLabel,
  yLabel,
  height = 220,
  logY = false,
  yMin,
  yMax,
}: {
  series: Series[];
  hlines?: HLine[];
  xLabel: string;
  yLabel: string;
  height?: number;
  logY?: boolean;
  yMin?: number;
  yMax?: number;
}) {
  const W = 560,
    H = height,
    L = 52,
    R = 12,
    T = 10,
    B = 36;
  const all = series.flatMap((s) => s.points);
  if (!all.length) return null;
  const tf = (y: number) => (logY ? Math.log10(Math.max(y, 1e-30)) : y);
  const xs = all.map((p) => p[0]);
  const ys = [...all.map((p) => tf(p[1])), ...hlines.map((h) => tf(h.y))].filter(isFinite);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs);
  let y0 = yMin !== undefined ? tf(yMin) : Math.min(...ys);
  let y1 = yMax !== undefined ? tf(yMax) : Math.max(...ys);
  if (y1 - y0 < 1e-12) {
    y0 -= 1;
    y1 += 1;
  }
  const pad = (y1 - y0) * 0.06;
  if (yMin === undefined) y0 -= pad;
  if (yMax === undefined) y1 += pad;
  const sx = (x: number) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - R);
  const sy = (y: number) => T + (1 - (tf(y) - y0) / (y1 - y0)) * (H - T - B);
  const ticks = 4;
  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${yLabel} versus ${xLabel}`}>
        <rect x={L} y={T} width={W - L - R} height={H - T - B} className="fill-neutral-50 dark:fill-neutral-800/50" />
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const yv = y0 + ((y1 - y0) * i) / ticks;
          const xv = x0 + ((x1 - x0) * i) / ticks;
          const py = T + (1 - i / ticks) * (H - T - B);
          const px = L + (i / ticks) * (W - L - R);
          return (
            <g key={i} className="text-[10px]" fill="currentColor">
              <line x1={L} x2={W - R} y1={py} y2={py} stroke="currentColor" opacity={0.1} />
              <text x={L - 4} y={py + 3} textAnchor="end" opacity={0.7}>
                {logY ? `1e${yv.toFixed(0)}` : nice(yv)}
              </text>
              <text x={px} y={H - B + 14} textAnchor="middle" opacity={0.7}>
                {nice(xv)}
              </text>
            </g>
          );
        })}
        {hlines.map((h, i) => (
          <g key={`h${i}`}>
            <line x1={L} x2={W - R} y1={sy(h.y)} y2={sy(h.y)} stroke={h.color ?? '#d97706'} strokeDasharray="5 4" />
            <text x={W - R - 4} y={sy(h.y) - 4} textAnchor="end" fontSize="10" fill={h.color ?? '#d97706'}>
              {h.label}
            </text>
          </g>
        ))}
        {series.map((s, i) => (
          <polyline
            key={s.name}
            fill="none"
            stroke={s.color ?? PALETTE[i % PALETTE.length]}
            strokeWidth={2}
            strokeDasharray={s.dashed ? '6 4' : undefined}
            points={s.points
              .filter((p) => isFinite(p[1]))
              .map((p) => `${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`)
              .join(' ')}
          />
        ))}
        <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" fontSize="11" fill="currentColor">
          {xLabel}
        </text>
        <text x={12} y={(T + H - B) / 2} textAnchor="middle" fontSize="11" fill="currentColor" transform={`rotate(-90 12 ${(T + H - B) / 2})`}>
          {yLabel}
        </text>
      </svg>
      {series.length > 1 && (
        <figcaption className="mt-1 flex flex-wrap gap-3 text-xs">
          {series.map((s, i) => (
            <span key={s.name} className="inline-flex items-center gap-1">
              <span className="inline-block h-0.5 w-4" style={{ background: s.color ?? PALETTE[i % PALETTE.length] }} />
              {s.name}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

export function Bars({ bars, limit, unit }: { bars: { label: string; value: number; color?: string }[]; limit?: { value: number; label: string }; unit: string }) {
  const max = Math.max(...bars.map((b) => b.value), limit?.value ?? 0) * 1.1 || 1;
  let acc = 0;
  return (
    <div className="space-y-1">
      <div className="relative h-10 w-full overflow-hidden rounded bg-neutral-100 dark:bg-neutral-800" role="img" aria-label="stacked budget">
        {bars.map((b, i) => {
          const left = (acc / max) * 100;
          acc += b.value;
          return (
            <div
              key={i}
              title={`${b.label}: ${b.value.toFixed(3)} ${unit}`}
              className="absolute top-0 flex h-full items-center justify-center overflow-hidden text-[10px] text-white"
              style={{ left: `${left}%`, width: `${(b.value / max) * 100}%`, background: b.color ?? PALETTE[i % PALETTE.length] }}
            >
              {b.label}
            </div>
          );
        })}
        {limit && <div className="absolute top-0 h-full w-0.5 bg-black dark:bg-white" style={{ left: `${(limit.value / max) * 100}%` }} />}
      </div>
      {limit && (
        <div className="text-xs text-neutral-600 dark:text-neutral-300">
          Marker: {limit.label} = {limit.value.toFixed(3)} {unit}; total = {acc.toFixed(3)} {unit}
        </div>
      )}
    </div>
  );
}
