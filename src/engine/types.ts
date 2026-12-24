export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** One wording of a prompt. A prompt cell can hold a few and compare them. */
export type Version = {
  id: string;
  source: string;
  model: string;
  /** Let the model reason before it answers. Slower, and those tokens are paid for too. */
  think: boolean;
  /** What to answer with, one `name: type` per line. Empty means plain text. */
  fields: string;
};

export type PromptCell = {
  id: string;
  kind: 'prompt';
  /** What everything below calls the answer. */
  name: string;
  /** Ask once for every `item` in `list`, and answer with a list. */
  each: { item: string; list: string } | null;
  versions: Version[];
  /** The version everything below gets. */
  chosen: string;
  /** A line of Python that says whether `answer` is right. */
  check: string;
};
export type PythonCell = { id: string; kind: 'python'; source: string };
export type TextCell = { id: string; kind: 'text'; source: string };
export type Cell = PromptCell | PythonCell | TextCell;

/** Something a cell made, as plain data. The real Python object stays in the kernel. */
export type Value = {
  /** The same for the same contents, so nothing goes out of date over a value that didn't change. */
  hash: string;
  type: string;
  json?: Json;
  /** How it reads inside a prompt, when that isn't just its JSON. */
  text?: string;
};

export type Table = { columns: string[]; rows: Json[][]; total: number };
export type Output =
  | { kind: 'print'; text: string }
  | { kind: 'value'; text: string }
  | { kind: 'markdown'; text: string }
  | { kind: 'table'; table: Table }
  | { kind: 'image'; type: string; data: string }
  | { kind: 'error'; name: string; message: string; line: number | null };

/** What happened the last time a cell ran. */
export type Result = {
  /** Everything that went into it. If this still matches, so does the result. */
  fingerprint: string;
  /** The hash of each value it used, to be able to say which one changed. */
  used: Record<string, string>;
  makes: Record<string, Value>;
  outputs: Output[];
  /** Names it changed in place, which only shows up by running it. */
  touched: string[];
  /** The questions behind a prompt's answers, in order. */
  asked: string[];
  failed: boolean;
  ms: number;
  at: number;
};

/** One question and its answer, so it's never paid for twice. */
export type Answer = {
  text: string;
  model: string;
  cost: number;
  tokens: number;
  ms: number;
  at: number;
};

export type Notebook = {
  id: string;
  title: string;
  cells: Cell[];
  results: Record<string, Result>;
  answers: Record<string, Answer>;
  /** What each version got right: version, then question, then the score. */
  scores: Record<string, Record<string, number>>;
  edited: number;
};
