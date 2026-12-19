import type { Milestone } from '../content/types';

export const PASS_MARK = 0.8;

export type ReadStatus = 'unread' | 'reading' | 'read';

export interface ProgressState {
  version: 1;
  /** Best quiz score per chapter, 0..1. */
  quiz: Record<string, number>;
  /** Chapters whose core interactive has been opened. */
  opened: Record<string, boolean>;
  /** Library reading status. */
  reading: Record<string, ReadStatus>;
  /** Leitner box per glossary term (1..5). */
  cards: Record<string, { box: number; due: number }>;
  /** Milestone week overrides and start date (ISO) for the Gantt view. */
  weeks: Record<string, number>;
  start: string;
}

export const emptyProgress = (today = new Date()): ProgressState => ({
  version: 1, quiz: {}, opened: {}, reading: {}, cards: {}, weeks: {}, start: today.toISOString().slice(0, 10),
});

export function scoreQuiz(answers: (number | null)[], key: number[]): { correct: number; total: number; ratio: number } {
  const total = key.length;
  const correct = key.reduce((n, a, i) => n + (answers[i] === a ? 1 : 0), 0);
  return { correct, total, ratio: total ? correct / total : 0 };
}

/** Keep the best attempt. */
export function recordQuiz(s: ProgressState, chapter: string, ratio: number): ProgressState {
  const best = Math.max(s.quiz[chapter] ?? 0, ratio);
  return { ...s, quiz: { ...s.quiz, [chapter]: best } };
}

export function isComplete(s: ProgressState, chapter: string, requireOpened = true): boolean {
  return (s.quiz[chapter] ?? 0) >= PASS_MARK && (!requireOpened || !!s.opened[chapter]);
}

export function milestoneProgress(s: ProgressState, m: Milestone): { done: number; total: number; ratio: number } {
  const done = m.chapters.filter((c) => isComplete(s, c)).length;
  return { done, total: m.chapters.length, ratio: m.chapters.length ? done / m.chapters.length : 0 };
}

/** First incomplete chapter in milestone order. */
export function nextChapter(s: ProgressState, milestones: Milestone[]): { milestone: Milestone; chapter: string } | null {
  for (const m of milestones) for (const c of m.chapters) if (!isComplete(s, c)) return { milestone: m, chapter: c };
  return null;
}

export interface GanttBar { id: string; title: string; startWeek: number; weeks: number; start: Date; end: Date }

export function gantt(s: ProgressState, milestones: Milestone[]): GanttBar[] {
  const t0 = new Date(s.start + 'T00:00:00');
  let w = 0;
  return milestones.map((m) => {
    const weeks = Math.max(1, s.weeks[m.id] ?? m.weeks);
    const start = new Date(t0.getTime() + w * 7 * 86400000);
    const end = new Date(start.getTime() + weeks * 7 * 86400000);
    const bar = { id: m.id, title: m.title, startWeek: w, weeks, start, end };
    w += weeks;
    return bar;
  });
}

/** Leitner intervals in days for boxes 1..5. */
export const LEITNER_DAYS = [0, 1, 3, 7, 16, 35];

export function reviewCard(s: ProgressState, term: string, knew: boolean, now = Date.now()): ProgressState {
  const cur = s.cards[term]?.box ?? 1;
  const box = knew ? Math.min(5, cur + 1) : 1;
  const due = now + LEITNER_DAYS[box] * 86400000;
  return { ...s, cards: { ...s.cards, [term]: { box, due } } };
}

export function dueCards(s: ProgressState, terms: string[], now = Date.now()): string[] {
  return terms.filter((t) => (s.cards[t]?.due ?? 0) <= now);
}

const KEY = 'emh.progress.v1';

export function loadProgress(storage: Pick<Storage, 'getItem'> = localStorage): ProgressState {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw);
    if (p?.version !== 1) return emptyProgress();
    return { ...emptyProgress(), ...p };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(s: ProgressState, storage: Pick<Storage, 'setItem'> = localStorage) {
  storage.setItem(KEY, JSON.stringify(s));
}

/** Export/import so progress can move between web and Android until multi-user sync exists. */
export function exportProgress(s: ProgressState): string { return JSON.stringify(s, null, 2); }
export function importProgress(json: string): ProgressState {
  const p = JSON.parse(json);
  if (p?.version !== 1 || typeof p.quiz !== 'object') throw new Error('Not a progress file from this app.');
  return { ...emptyProgress(), ...p };
}
