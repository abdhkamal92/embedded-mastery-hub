import type { Chapter, PartId } from './types';
import { partA } from './partA';
import { partB } from './partB';
import { partC } from './partC';
import { partD } from './partD';
import { partE } from './partE';
import { partF } from './partF';
import { partG } from './partG';

export const CHAPTERS: Chapter[] = [...partA, ...partB, ...partC, ...partD, ...partE, ...partF, ...partG];
export const CHAPTER_BY_ID: Record<string, Chapter> = Object.fromEntries(CHAPTERS.map((c) => [c.id, c]));
export const chaptersOf = (p: PartId) => CHAPTERS.filter((c) => c.part === p);

export { PARTS } from './parts';
export { MILESTONES, TEST_OUT } from './milestones';
export { LIBRARY, LIBRARY_BY_ID } from './library';
export { GLOSSARY } from './glossary';
