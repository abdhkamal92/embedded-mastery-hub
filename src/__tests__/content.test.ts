import { CHAPTERS, GLOSSARY, LIBRARY, LIBRARY_BY_ID, MILESTONES, PARTS } from '../content';
import { SPECS } from '../interactives/registry';
import { search } from '../pages/SearchPage';

describe('content integrity', () => {
  it('58 unique chapters across parts A–G', () => {
    expect(CHAPTERS).toHaveLength(58);
    expect(new Set(CHAPTERS.map((c) => c.id)).size).toBe(58);
    for (const c of CHAPTERS) expect(PARTS.map((p) => p.id)).toContain(c.part);
  });
  it('every chapter has objectives, sections and a quiz with valid answers', () => {
    for (const c of CHAPTERS) {
      expect(c.objectives.length, c.id).toBeGreaterThan(0);
      expect(c.sections.length, c.id).toBeGreaterThan(0);
      expect(c.quiz.length, c.id).toBeGreaterThan(0);
      for (const q of c.quiz) {
        expect(q.answer, `${c.id}: ${q.q}`).toBeGreaterThanOrEqual(0);
        expect(q.answer, `${c.id}: ${q.q}`).toBeLessThan(q.options.length);
        expect(new Set(q.options).size, `${c.id} duplicate options: ${q.q}`).toBe(q.options.length);
      }
    }
  });
  it('every referenced interactive exists', () => {
    const missing = CHAPTERS.flatMap((c) => c.interactives.filter((i) => !SPECS[i.id]).map((i) => `${c.id}:${i.id}`));
    expect(missing).toEqual([]);
  });
  it('every referenced library doc exists and ids are unique', () => {
    const missing = CHAPTERS.flatMap((c) => c.library.filter((l) => !LIBRARY_BY_ID[l]).map((l) => `${c.id}:${l}`));
    expect(missing).toEqual([]);
    expect(new Set(LIBRARY.map((d) => d.id)).size).toBe(LIBRARY.length);
    for (const d of LIBRARY) expect(d.url, d.id).toMatch(/^https?:\/\//);
  });
  it('only the HAT+ spec is marked redistributable', () => {
    expect(LIBRARY.filter((d) => d.license === 'redistributable').map((d) => d.id)).toEqual(['rpi-hatplus']);
  });
  it('milestones cover every chapter exactly once', () => {
    const all = MILESTONES.flatMap((m) => m.chapters);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(CHAPTERS.map((c) => c.id).sort());
  });
  it('glossary terms are unique', () => expect(new Set(GLOSSARY.map((g) => g.term)).size).toBe(GLOSSARY.length));
  it('search finds chapters, terms and docs', () => {
    const r = search('PIO');
    expect(r.chapters.length).toBeGreaterThan(0);
    expect(r.terms.some((t) => t.term === 'PIO')).toBe(true);
    expect(search('').chapters).toEqual([]);
  });
});
