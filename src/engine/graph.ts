import { readAnswer, schemaFor } from './fields.ts';
import { hash, hashJson } from './hash.ts';
import { python } from './python.ts';
import { fill, readRefs } from './refs.ts';
import type { Answer, Cell, Json, Notebook, PromptCell, Result, Value, Version } from './types.ts';

/** Exactly what gets sent, and `key` is the same whenever that is. */
export type Question = {
  key: string;
  content: string;
  schema: { [key: string]: Json } | null;
  model: string;
  think: boolean;
  /** Which one of the list it's about. */
  item?: Json;
};

/** What a cell can see under a name, and which cell put it there. */
export type Known = { cell: string; value?: Value; fresh: boolean };

export type Look = {
  /** `new` has never run and `stale` has, but not on what's here now. */
  status: 'new' | 'fresh' | 'stale' | 'failed';
  /** The names it uses from above, and who they come from. */
  uses: Map<string, string>;
  makes: string[];
  fingerprint: string;
  /** The hash of each value it uses. */
  used: Record<string, string>;
  /** Why it can't run at all, in a sentence. */
  problem?: string;
  /** Names it asks for that only turn up further down. For Python that's a guess until it runs. */
  below: string[];
  /** Why it's stale: the names that aren't what they were last time. */
  changed: string[];
  /** Any of what it uses is itself out of date. */
  waiting: boolean;
  /** What the prompt's chosen version asks, once everything it uses is known. */
  questions: Question[];
  scope: Map<string, Known>;
};

export const versionOf = (cell: PromptCell, id = cell.chosen) => cell.versions.find((version) => version.id === id) ?? cell.versions[0];

/** Every name a version's prompt mentions, and the list it goes through, but not the `item` it makes itself. */
export function promptNames(cell: PromptCell, version: Version) {
  const names = new Set(readRefs(version.source).filter((ref) => !ref.error && ref.name !== cell.each?.item).map((ref) => ref.name));
  if (cell.each) names.add(cell.each.list);
  return [...names];
}

const asValue = (json: Json): Value => ({ hash: hashJson(json), type: Array.isArray(json) ? 'list' : typeof json === 'string' ? 'text' : 'dict', json });

/** The questions one version asks. Throws a sentence if it can't. */
export function questionsFor(cell: PromptCell, version: Version, scope: Map<string, Known>): Question[] {
  const schema = schemaFor(version.fields);
  const ask = (item?: Json): Question => {
    const content = fill(version.source, (name) => (cell.each && name === cell.each.item ? asValue(item!) : scope.get(name)?.value)).trim();
    const { model, think } = version;
    return { key: hash(model, String(think), content, JSON.stringify(schema)), content, schema, model, think, item };
  };
  if (!version.source.trim()) throw new Error('This prompt is empty.');
  if (!cell.each) return [ask()];
  const list = scope.get(cell.each.list)?.value;
  if (!list) throw new Error(cell.each.list ? `Nothing above is called ${cell.each.list}.` : 'Pick a list to go through.');
  if (list.type === 'too big') throw new Error(`${cell.each.list} is too big to go through.`);
  if (!Array.isArray(list.json)) throw new Error(`${cell.each.list} is a ${list.type}, and this needs a list.`);
  return list.json.map(ask);
}

/** What the cells below get, once every question has an answer. */
export function answersTo(cell: PromptCell, version: Version, questions: Question[], answers: Record<string, Answer>): Value | null {
  if (!questions.every(({ key }) => key in answers)) return null;
  const read = questions.map(({ key }) => readAnswer(answers[key].text, version.fields));
  return asValue(cell.each ? read : read[0]);
}

const makesOf = (cell: Cell): string[] => (cell.kind === 'prompt' ? [cell.name] : cell.kind === 'python' ? python(cell.source).makes : []);

/** Goes from the top down, once, and says how every cell stands. */
export function look({ cells, results, answers }: Notebook): Map<string, Look> {
  const looks = new Map<string, Look>();
  const scope = new Map<string, Known>();

  cells.forEach((cell, at) => {
    const last: Result | undefined = results[cell.id];
    const version = cell.kind === 'prompt' ? versionOf(cell) : null;
    const wants =
      cell.kind === 'python'
        ? [...python(cell.source).reads.keys()]
        : cell.kind === 'prompt'
          ? promptNames(cell, version!)
          : readRefs(cell.source).filter((ref) => !ref.error).map((ref) => ref.name);

    const uses = new Map<string, string>();
    const used: Record<string, string> = {};
    let waiting = false;
    for (const name of wants.sort()) {
      const known = scope.get(name);
      if (!known) continue;
      uses.set(name, known.cell);
      used[name] = known.value?.hash ?? '';
      if (!known.fresh) waiting = true;
    }

    const mine: Look = { status: 'new', uses, makes: makesOf(cell), fingerprint: '', used, changed: [], waiting, below: [], questions: [], scope: new Map(scope) };
    looks.set(cell.id, mine);

    const absent = wants.find((name) => !scope.has(name));
    mine.below = wants.filter((name) => name && !scope.has(name) && cells.slice(at + 1).some((other) => makesOf(other).includes(name)));
    if (cell.kind !== 'python' && absent !== undefined) mine.problem = mine.below.includes(absent) ? `${absent} comes from a cell further down. Move that one above this.` : absent ? `Nothing above is called ${absent}.` : 'Pick a list to go through.';

    let value: Value | null = null;
    if (cell.kind === 'text') {
      mine.status = waiting ? 'stale' : 'fresh';
      return;
    }
    if (cell.kind === 'python') {
      mine.fingerprint = hash('python', cell.source.trimEnd(), ...Object.entries(used).flat());
    } else {
      try {
        mine.questions = questionsFor(cell, version!, scope);
        mine.fingerprint = hash('prompt', cell.name, version!.fields, String(Boolean(cell.each)), ...mine.questions.map(({ key }) => key));
        value = answersTo(cell, version!, mine.questions, answers);
      } catch (error) {
        // Before the cells above have run there's nothing to fill it with, and that isn't a problem yet.
        if (!waiting || !wants.some((name) => scope.has(name) && !scope.get(name)!.value)) mine.problem ??= (error as Error).message;
      }
    }

    if (value) mine.status = 'fresh';
    else if (last && last.fingerprint === mine.fingerprint) mine.status = last.failed ? 'failed' : 'fresh';
    else if (last) mine.status = 'stale';
    if (waiting && mine.status !== 'new') mine.status = 'stale';
    if (mine.status === 'stale') mine.changed = Object.keys({ ...last?.used, ...used }).filter((name) => last?.used[name] !== used[name]);

    const fresh = mine.status === 'fresh';
    const makes: Record<string, Value | undefined> =
      cell.kind === 'prompt'
        ? { [cell.name]: value ?? last?.makes[cell.name] }
        : fresh
          ? last.makes
          : Object.fromEntries([...mine.makes, ...(last?.touched ?? [])].map((name) => [name, last?.makes[name]]));
    // Once it has run, what it really made wins over what it looked like it would.
    if (fresh && cell.kind === 'python') mine.makes = Object.keys(makes);
    for (const [name, made] of Object.entries(makes)) if (name) scope.set(name, { cell: cell.id, value: made, fresh });
  });
  return looks;
}

/**
 * Gives every prompt whose questions have all been answered before its result back, without asking
 * again. It's how changing a prompt back to what it was brings back what it said.
 */
export function settle(notebook: Notebook, looks = look(notebook)): Notebook {
  const results = { ...notebook.results };
  let settled = false;
  for (const cell of notebook.cells) {
    const mine = looks.get(cell.id)!;
    if (cell.kind !== 'prompt' || mine.status !== 'fresh' || results[cell.id]?.fingerprint === mine.fingerprint) continue;
    const value = answersTo(cell, versionOf(cell), mine.questions, notebook.answers)!;
    results[cell.id] = {
      fingerprint: mine.fingerprint,
      used: mine.used,
      makes: { [cell.name]: value },
      outputs: [],
      touched: [],
      asked: mine.questions.map(({ key }) => key),
      failed: false,
      ms: 0,
      at: Date.now(),
    };
    settled = true;
  }
  return settled ? { ...notebook, results } : notebook;
}

/** Everything below that would change if this did. */
export function dependents(id: string, looks: Map<string, Look>): Set<string> {
  const found = new Set([id]);
  for (const [cell, { uses }] of looks) if ([...uses.values()].some((from) => found.has(from))) found.add(cell);
  found.delete(id);
  return found;
}

/** Everything above that has to be right before this can be. */
export function sources(id: string, looks: Map<string, Look>): Set<string> {
  const found = new Set<string>();
  const add = (cell: string) =>
    looks.get(cell)?.uses.forEach((from) => {
      if (!found.has(from)) {
        found.add(from);
        add(from);
      }
    });
  add(id);
  return found;
}
