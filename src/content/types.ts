export type InteractiveType = 'SIM' | 'CALC' | '3D' | 'WALK' | 'DND' | 'CODE' | 'MATRIX';

export interface InteractiveRef {
  type: InteractiveType;
  /** Key into the interactive registry. */
  id: string;
}

export interface Equation {
  label: string;
  tex: string;
  note?: string;
  /** Textbook relation, not sourced from a specific datasheet. */
  std?: boolean;
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface Section {
  h: string;
  /** Paragraphs. Inline markup: **bold**, `code`, $tex$. Lines starting with "- " are bullets. */
  p: string[];
}

export interface Chapter {
  id: string;
  part: PartId;
  title: string;
  summary: string;
  objectives: string[];
  sections: Section[];
  equations: Equation[];
  interactives: InteractiveRef[];
  quiz: QuizQuestion[];
  /** Library document ids. */
  library: string[];
  /** Facts that must be checked before publishing. */
  verify?: string[];
}

export type PartId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export interface Part {
  id: PartId;
  title: string;
  blurb: string;
}

export type License = 'link' | 'redistributable' | 'members' | 'paywalled';

export interface LibraryDoc {
  id: string;
  title: string;
  vendor: string;
  docNumber?: string;
  category: 'Datasheet' | 'Reference manual' | 'Specification' | 'App note' | 'User guide' | 'Software docs' | 'Article' | 'Book';
  domain: 'Foundations' | 'Buses' | 'Accessories' | 'MCU' | 'SBC' | 'FPGA';
  url: string;
  /** true = fetched by the research team in Dec 2026; false = canonical location to verify. */
  verified: boolean;
  license: License;
  licenseNote?: string;
  tags: string[];
}

export interface GlossaryTerm {
  term: string;
  def: string;
  domain: LibraryDoc['domain'];
}

export interface Milestone {
  id: string;
  title: string;
  chapters: string[];
  exit: string;
  /** Planned duration in weeks for the Gantt view (editable by the user). */
  weeks: number;
}
