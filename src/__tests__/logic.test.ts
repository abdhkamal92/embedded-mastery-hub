import { assemble, run, runLengths, WS2812_PIO, SQUARE_PIO } from '../lib/pio';
import { tapNext, simulateNvic } from '../interactives/custom';
import { dueCards, emptyProgress, gantt, importProgress, exportProgress, isComplete, milestoneProgress, nextChapter, recordQuiz, reviewCard, scoreQuiz, loadProgress, saveProgress } from '../lib/progress';
import { MILESTONES } from '../content';

describe('PIO emulator', () => {
  it('square wave: 32 high, 32 low', () => {
    const t = run(assemble(SQUARE_PIO), [], 256);
    const runs = runLengths(t.out).slice(1, -1);
    expect(runs.every((r) => r.len === 32)).toBe(true);
  });
  it('WS2812: 10 cycles per bit; 1 = 7 high/3 low, 0 = 2 high/8 low', () => {
    const prog = assemble(WS2812_PIO);
    // one word, MSB-first 0b1010... in top bits (autopull, shift left assumed by emulator)
    const t = run(prog, [0xa0000000], 60, { autopull: true, pullThreshold: 4 });
    const runs = runLengths(t.out).filter((r) => r.len > 0);
    const highs = runs.filter((r) => r.level === 1).map((r) => r.len).slice(0, 4);
    expect(highs).toEqual([7, 2, 7, 2]);
  });
  it('stalls when the FIFO is empty', () => {
    const t = run(assemble(WS2812_PIO), [], 50);
    expect(t.stalls).toBeGreaterThan(0);
    expect(t.out.every((v) => v === 0)).toBe(true);
  });
});

describe('JTAG TAP', () => {
  it('five TMS=1 reach Test-Logic-Reset from anywhere', () => {
    for (const start of ['Shift-DR', 'Pause-IR', 'Update-DR', 'Run-Test/Idle']) {
      let s = start;
      for (let i = 0; i < 5; i++) s = tapNext(s, 1);
      expect(s).toBe('Test-Logic-Reset');
    }
  });
  it('reset → Shift-DR with TMS 0,1,0,0', () => {
    let s = 'Test-Logic-Reset';
    for (const b of [0, 1, 0, 0] as const) s = tapNext(s, b);
    expect(s).toBe('Shift-DR');
  });
});

describe('NVIC model', () => {
  it('higher priority preempts; equal priority tail-chains', () => {
    const { segs, done } = simulateNvic([
      { name: 'A', prio: 3, arrive: 0, dur: 50 },
      { name: 'B', prio: 1, arrive: 20, dur: 10 },
      { name: 'C', prio: 3, arrive: 30, dur: 10 },
    ]);
    expect(done.B).toBeLessThan(done.A);
    expect(done.A).toBeLessThan(done.C);
    const cEntry = segs.find((s) => s.name === 'C' && s.kind === 'entry')!;
    expect(cEntry.end - cEntry.start).toBe(6);
  });
});

describe('progress logic', () => {
  it('quiz scoring and best-attempt keeping', () => {
    expect(scoreQuiz([0, 1, null], [0, 1, 2]).correct).toBe(2);
    let s = recordQuiz(emptyProgress(), 'A1', 0.9);
    s = recordQuiz(s, 'A1', 0.4);
    expect(s.quiz.A1).toBe(0.9);
  });
  it('completion needs ≥80 % and an opened interactive', () => {
    let s = recordQuiz(emptyProgress(), 'A1', 0.8);
    expect(isComplete(s, 'A1')).toBe(false);
    s = { ...s, opened: { A1: true } };
    expect(isComplete(s, 'A1')).toBe(true);
  });
  it('next chapter follows milestone order', () => {
    let s = emptyProgress();
    expect(nextChapter(s, MILESTONES)?.chapter).toBe('A1');
    s = { ...recordQuiz(s, 'A1', 1), opened: { A1: true } };
    expect(nextChapter(s, MILESTONES)?.chapter).toBe('A2');
    expect(milestoneProgress(s, MILESTONES[0]).done).toBe(1);
  });
  it('gantt bars are contiguous and honour overrides', () => {
    const s = { ...emptyProgress(new Date('2027-01-04')), weeks: { M0: 2 } };
    const b = gantt(s, MILESTONES);
    expect(b[0].weeks).toBe(2);
    expect(b[1].startWeek).toBe(2);
    expect(b[1].start.getTime()).toBe(b[0].end.getTime());
  });
  it('Leitner: knew moves up, again resets to box 1', () => {
    const now = 1_000_000;
    let s = reviewCard(emptyProgress(), 'LUT', true, now);
    expect(s.cards.LUT.box).toBe(2);
    expect(dueCards(s, ['LUT'], now)).toEqual([]);
    expect(dueCards(s, ['LUT'], now + 3 * 86400000)).toEqual(['LUT']);
    s = reviewCard(s, 'LUT', false, now);
    expect(s.cards.LUT.box).toBe(1);
  });
  it('export/import round-trip and rejects junk', () => {
    const s = recordQuiz(emptyProgress(), 'B2', 1);
    expect(importProgress(exportProgress(s)).quiz.B2).toBe(1);
    expect(() => importProgress('{"x":1}')).toThrow();
  });
  it('load/save with storage, corrupt data falls back to empty', () => {
    const mem: Record<string, string> = {};
    const st = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
    saveProgress(recordQuiz(emptyProgress(), 'C1', 0.5), st);
    expect(loadProgress(st).quiz.C1).toBe(0.5);
    mem['emh.progress.v1'] = '{bad json';
    expect(loadProgress(st).quiz).toEqual({});
  });
});
