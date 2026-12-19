import { lazy, Suspense } from 'react';
import type { InteractiveType } from '../content/types';
import { CalcEngine, MatrixEngine, RigEngine, SimEngine, SortEngine, TableEngine, TimelineEngine, WalkEngine } from './engines';
import type { Spec } from './specs';
import { specsAB } from './specs-ab';
import { specsCD } from './specs-cd';
import { specsEFG } from './specs-efg';
import { AdcLab, EyeSim, JtagTap, LutEditor, NvicTimeline, PioSandbox, SpiModes, VerilogSandbox } from './custom';

const Board3D = lazy(() => import('./Board3D'));
const CodeSandbox = lazy(() => import('./CodeSandbox'));

export const SPECS: Record<string, Spec> = { ...specsAB, ...specsCD, ...specsEFG };

const CUSTOM: Record<string, () => JSX.Element> = {
  SpiModes: () => <SpiModes />,
  EyeSim: () => <EyeSim />,
  JtagTap: () => <JtagTap />,
  AdcLab: () => <AdcLab />,
  NvicTimeline: () => <NvicTimeline />,
  PioSandbox: () => <PioSandbox />,
  LutEditor: () => <LutEditor />,
  VerilogSandbox: () => <VerilogSandbox />,
  CodeSandbox: () => <CodeSandbox />,
  CodeSandboxEnob: () => <CodeSandbox initial="ENOB from capture" />,
};

export const TYPE_LABEL: Record<InteractiveType, string> = {
  SIM: 'Simulation',
  CALC: 'Calculator',
  '3D': '3D model',
  WALK: 'Walkthrough',
  DND: 'Builder',
  CODE: 'Code sandbox',
  MATRIX: 'Decision matrix',
};

export function specTitle(id: string) {
  return SPECS[id]?.title ?? id;
}

export function Interactive({ id }: { id: string }) {
  const spec = SPECS[id];
  if (!spec) return <p className="text-sm text-red-600">Missing interactive: {id}</p>;
  const body = (() => {
    switch (spec.kind) {
      case 'calc':
        return <CalcEngine spec={spec} />;
      case 'sim':
        return <SimEngine spec={spec} />;
      case 'walk':
        return <WalkEngine spec={spec} />;
      case 'matrix':
        return <MatrixEngine spec={spec} />;
      case 'table':
        return <TableEngine spec={spec} />;
      case 'sort':
        return <SortEngine spec={spec} />;
      case 'rig':
        return <RigEngine spec={spec} />;
      case 'timeline':
        return <TimelineEngine spec={spec} />;
      case '3d':
        return <Board3D spec={spec} />;
      case 'custom':
        return CUSTOM[spec.component]?.() ?? <p>Unknown component {spec.component}</p>;
    }
  })();
  return <Suspense fallback={<p className="text-sm text-neutral-500">Loading…</p>}>{body}</Suspense>;
}
