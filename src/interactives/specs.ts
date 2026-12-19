import type { HLine, Series } from '../components/Plot';
import type { WaveSignal } from '../components/Wave';

export interface CalcInput {
  key: string;
  label: string;
  unit?: string;
  /** Value in display units. */
  default: number;
  /** Multiply display value by this to get SI. */
  scale?: number;
  step?: number;
  min?: number;
  options?: { label: string; value: number }[];
}
export interface Check {
  ok: boolean;
  msg: string;
}
export interface CalcOutput {
  label: string;
  /** Receives SI input values. */
  value: (v: Record<string, number>) => number | string;
  unit?: string;
  format?: 'eng' | 'fixed' | 'raw' | 'pct';
  digits?: number;
  check?: (v: Record<string, number>) => Check | null;
}
export interface CalcSpec {
  kind: 'calc';
  title: string;
  intro?: string;
  inputs: CalcInput[];
  outputs: CalcOutput[];
  note?: string;
}

export interface SimParam {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  unit?: string;
  scale?: number;
  options?: { label: string; value: number }[];
}
export interface SimResult {
  series?: Series[];
  hlines?: HLine[];
  xLabel?: string;
  yLabel?: string;
  logY?: boolean;
  yMin?: number;
  yMax?: number;
  readouts?: { label: string; value: string; ok?: boolean }[];
  bars?: { bars: { label: string; value: number; color?: string }[]; limit?: { value: number; label: string }; unit: string };
}
export interface SimSpec {
  kind: 'sim';
  title: string;
  intro?: string;
  params: SimParam[];
  compute: (p: Record<string, number>) => SimResult;
  note?: string;
}

export interface WalkStep {
  title: string;
  text: string;
  wave?: WaveSignal[];
  highlight?: [number, number];
  /** Index into spec.nodes to highlight. */
  active?: number | number[];
  marks?: { at: number; label: string }[];
}
export interface WalkSpec {
  kind: 'walk';
  title: string;
  intro?: string;
  nodes?: string[];
  steps: WalkStep[];
}

export interface MatrixSpec {
  kind: 'matrix';
  title: string;
  intro?: string;
  criteria: { name: string; weight: number; note?: string }[];
  options: { name: string; scores: number[]; note?: string; badge?: string }[];
  note?: string;
}
export interface TableSpec {
  kind: 'table';
  title: string;
  intro?: string;
  columns: string[];
  rows: string[][];
  note?: string;
}

export interface SortSpec {
  kind: 'sort';
  title: string;
  intro?: string;
  /** Items in the correct order. */
  items: string[];
  explain: string;
}

export interface RigPart {
  id: string;
  name: string;
  group: string;
  props: Record<string, number | string>;
}
export interface RigSpec {
  kind: 'rig';
  title: string;
  intro?: string;
  parts: RigPart[];
  initial?: string[];
  evaluate: (selected: RigPart[]) => { checks: Check[]; summary: { label: string; value: string }[] };
}

export interface TimelineSpec {
  kind: 'timeline';
  title: string;
  intro?: string;
  blocks: { name: string; currentMa: number; durationS: number }[];
  library: { name: string; currentMa: number; durationS: number }[];
}

export interface Board3DSpec {
  kind: '3d';
  title: string;
  intro?: string;
  board: { w: number; h: number; t?: number; color: string; label: string };
  parts: { name: string; x: number; y: number; w: number; h: number; d: number; color: string; layer?: number; desc?: string }[];
  note?: string;
}

export interface CustomSpec {
  kind: 'custom';
  title: string;
  component: string;
}

export type Spec = CalcSpec | SimSpec | WalkSpec | MatrixSpec | TableSpec | SortSpec | RigSpec | TimelineSpec | Board3DSpec | CustomSpec;
