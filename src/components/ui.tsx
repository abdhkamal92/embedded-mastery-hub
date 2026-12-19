import { ReactNode } from 'react';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-700 dark:bg-neutral-900 ${className}`}>
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'blue' | 'green' | 'amber' | 'red' | 'violet' }) {
  const tones: Record<string, string> = {
    slate: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200',
    blue: 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-100',
    green: 'bg-green-100 text-green-800 dark:bg-green-900/60 dark:text-green-100',
    amber: 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100',
    red: 'bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-100',
    violet: 'bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-100',
  };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  disabled,
  className = '',
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost' | 'outline';
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const v = {
    primary: 'bg-violet-600 text-white hover:bg-violet-500 disabled:bg-neutral-300 disabled:text-neutral-600',
    ghost: 'hover:bg-neutral-100 dark:hover:bg-neutral-800',
    outline: 'border border-neutral-300 hover:bg-neutral-50 dark:border-neutral-600 dark:hover:bg-neutral-800',
  }[variant];
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${v} ${className}`}
    >
      {children}
    </button>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  display?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="flex justify-between gap-2">
        <span>{label}</span>
        <span className="font-mono text-neutral-600 dark:text-neutral-300">{display ?? value}</span>
      </span>
      <input
        type="range"
        className="mt-1 w-full "
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </label>
  );
}

const PREFIX: [number, string][] = [
  [1e12, 'T'],
  [1e9, 'G'],
  [1e6, 'M'],
  [1e3, 'k'],
  [1, ''],
  [1e-3, 'm'],
  [1e-6, 'µ'],
  [1e-9, 'n'],
  [1e-12, 'p'],
  [1e-15, 'f'],
];
/** Format with an SI prefix, e.g. eng(1.77e3,'Ω') = "1.77 kΩ". */
export function eng(v: number, unit = '', digits = 3): string {
  if (!isFinite(v)) return v > 0 ? '∞' : '—';
  if (v === 0) return `0 ${unit}`.trim();
  const a = Math.abs(v);
  for (const [s, p] of PREFIX) {
    if (a >= s * 0.9995) return `${(v / s).toPrecision(digits)} ${p}${unit}`.trim();
  }
  return `${v.toExponential(2)} ${unit}`.trim();
}
