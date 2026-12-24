import { useSyncExternalStore } from 'react';
import { look, settle, versionOf, type Look } from '../engine/graph.ts';
import { freeName, fromIpynb, toIpynb, type Ipynb } from '../engine/ipynb.ts';
import { fromLink, toLink } from '../engine/link.ts';
import { ask, FREE, isFree, type Connection } from '../engine/models.ts';
import { renameReads } from '../engine/python.ts';
import { renameRefs } from '../engine/refs.ts';
import { createRunner, pending, type Live } from '../engine/runner.ts';
import type { Cell, Notebook, PromptCell, Version } from '../engine/types.ts';
import { Kernel } from '../kernel/kernel.ts';
import { EXAMPLES, openExample } from '../examples/index.ts';
import { finishSignIn, savedConnection, saveConnection } from './connect.ts';
import * as shelf from './shelf.ts';

export type Shelved = { id: string; title: string; edited: number };
export type State = {
  notebook: Notebook;
  looks: Map<string, Look>;
  live: Record<string, Live>;
  /** What Python is busy with before it can run, like fetching pandas. */
  doing: string;
  selected: string | null;
  /** What's wrong with a cell's check, by cell. */
  checks: Record<string, string>;
  connection: Connection;
  /** Why the connect dialog is open, or null when it isn't. An empty string is no reason at all. */
  connecting: string | null;
  note: { text: string; undo?: boolean; away?: boolean } | null;
  shelved: Shelved[];
  ready: boolean;
};

const EMPTY: Notebook = { id: '', title: '', cells: [], results: {}, answers: {}, scores: {}, edited: 0 };
let state: State = {
  notebook: EMPTY,
  looks: new Map(),
  live: {},
  doing: '',
  selected: null,
  checks: {},
  connection: { kind: 'free' },
  connecting: null,
  note: null,
  shelved: [],
  ready: false,
};

const listeners = new Set<() => void>();
let told = 0;
/** Answers come in many pieces a second, so the page hears about them once a frame. */
function tell(now = false) {
  if (now) {
    cancelAnimationFrame(told);
    told = 0;
    listeners.forEach((listener) => listener());
  } else told ||= requestAnimationFrame(() => tell(true));
}
export const update = (change: Partial<State>, now = true) => {
  state = { ...state, ...change };
  tell(now);
};
export const getState = () => state;
export function useStore<T>(pick: (state: State) => T): T {
  return useSyncExternalStore(
    (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    () => pick(state),
  );
}

// Changing the notebook

const past: Notebook[] = [];
let saving = 0;

function setNotebook(change: (notebook: Notebook) => Notebook, now = true) {
  const changed = change(state.notebook);
  if (changed === state.notebook) return;
  let looks = look(changed);
  const notebook = settle(changed, looks);
  if (notebook !== changed) looks = look(notebook);
  const back = now ? notebook.cells.filter(({ id }) => notebook.results[id] !== changed.results[id]) : [];
  update({ notebook, looks }, now);
  back.forEach(({ id }) => runner.catchUp(id));
  clearTimeout(saving);
  saving = window.setTimeout(save, 500);
}

async function save() {
  clearTimeout(saving);
  saving = 0;
  const { notebook } = state;
  if (!notebook.id || embedded) return;
  await shelf.put(trim(notebook));
  update({ shelved: await shelf.list() });
}
addEventListener('pagehide', () => saving && !embedded && void shelf.put(trim(state.notebook)));

/** Old answers are worth keeping, in case a prompt gets changed back, but not all of them forever. */
function trim(notebook: Notebook): Notebook {
  const needed = new Set(Object.values(notebook.results).flatMap(({ asked }) => asked));
  const answers = Object.entries(notebook.answers);
  if (answers.length < 2000) return notebook;
  const kept = answers.sort(([a, x], [b, y]) => Number(needed.has(b)) - Number(needed.has(a)) || y.at - x.at).slice(0, 2000);
  return { ...notebook, answers: Object.fromEntries(kept) };
}

const edit = (change: (notebook: Notebook) => Notebook) => setNotebook((notebook) => ({ ...change(notebook), edited: Date.now() }));

/** For changes to the cells themselves, which can be undone. Typing has its own undo in the editors. */
function rearrange(change: (cells: Cell[]) => Cell[]) {
  past.push(state.notebook);
  if (past.length > 50) past.shift();
  edit((notebook) => ({ ...notebook, cells: change(notebook.cells) }));
}

export function undo() {
  const before = past.pop();
  if (!before) return;
  update({ note: null });
  // Whatever ran since then is still true.
  edit(({ results, answers, scores }) => ({ ...before, results: { ...before.results, ...results }, answers, scores }));
}

const newId = () => Math.random().toString(36).slice(2, 10);
export const setCell = <T extends Cell>(id: string, change: (cell: T) => T) =>
  edit((notebook) => ({ ...notebook, cells: notebook.cells.map((cell) => (cell.id === id ? change(cell as T) : cell)) }));
export const setTitle = (title: string) => edit((notebook) => ({ ...notebook, title }));

export const setSource = (id: string, source: string) =>
  setCell(id, (cell) => (cell.kind === 'prompt' ? { ...cell, versions: cell.versions.map((version) => (version.id === versionOf(cell).id ? { ...version, source } : version)) } : { ...cell, source }));
export const setVersion = (id: string, change: Partial<Version>) =>
  setCell<PromptCell>(id, (cell) => ({ ...cell, versions: cell.versions.map((version) => (version.id === versionOf(cell).id ? { ...version, ...change } : version)) }));

export function makeCell(kind: Cell['kind'], source = ''): Cell {
  const id = newId();
  if (kind !== 'prompt') return { id, kind, source };
  const last = state.notebook.cells.findLast((cell) => cell.kind === 'prompt');
  const model = last?.kind === 'prompt' ? versionOf(last).model : FREE[0].id;
  const version: Version = { id: newId(), source, model, think: false, fields: '' };
  return { id, kind, name: freeName(state.notebook.cells), each: null, versions: [version], chosen: version.id, check: '' };
}

export function addCell(kind: Cell['kind'], at: number) {
  const cell = makeCell(kind);
  rearrange((cells) => cells.toSpliced(at, 0, cell));
  update({ selected: cell.id });
  focusCell(cell.id, true);
}

export function removeCell(id: string) {
  const at = state.notebook.cells.findIndex((cell) => cell.id === id);
  if (at < 0) return;
  rearrange((cells) => cells.toSpliced(at, 1));
  const next = state.notebook.cells[Math.min(at, state.notebook.cells.length - 1)];
  update({ selected: next?.id ?? null, note: { text: 'Deleted that cell.', undo: true } });
  if (next) focusCell(next.id);
}

export function moveCell(id: string, by: number) {
  const at = state.notebook.cells.findIndex((cell) => cell.id === id);
  const to = at + by;
  if (at < 0 || to < 0 || to >= state.notebook.cells.length) return;
  rearrange((cells) => cells.toSpliced(at, 1).toSpliced(to, 0, cells[at]));
}

export function turnInto(id: string, kind: Cell['kind']) {
  rearrange((cells) =>
    cells.map((cell) => {
      if (cell.id !== id || cell.kind === kind) return cell;
      return { ...makeCell(kind, cell.kind === 'prompt' ? versionOf(cell).source : cell.source), id };
    }),
  );
}

/** Everything that used the old name uses the new one, as far down as it means the same thing. */
export function renamePrompt(id: string, name: string) {
  setNotebook((notebook) => {
    const looks = look(notebook);
    const cells = notebook.cells.map((cell): Cell => {
      if (cell.id === id) return { ...(cell as PromptCell), name };
      const old = (notebook.cells.find((one) => one.id === id) as PromptCell).name;
      if (!old || looks.get(cell.id)!.uses.get(old) !== id) return cell;
      if (cell.kind === 'python') return { ...cell, source: renameReads(cell.source, old, name) };
      if (cell.kind === 'text') return { ...cell, source: renameRefs(cell.source, old, name) };
      return {
        ...cell,
        each: cell.each?.list === old ? { ...cell.each, list: name } : cell.each,
        versions: cell.versions.map((version) => ({ ...version, source: renameRefs(version.source, old, name) })),
        check: renameReads(cell.check, old, name),
      };
    });
    return { ...notebook, cells, edited: Date.now() };
  });
}

export function addVersion(id: string) {
  setCell<PromptCell>(id, (cell) => {
    const version = { ...versionOf(cell), id: newId() };
    return { ...cell, versions: [...cell.versions, version], chosen: version.id };
  });
}
export function removeVersion(id: string, version: string) {
  past.push(state.notebook);
  setCell<PromptCell>(id, (cell) => {
    const versions = cell.versions.filter((one) => one.id !== version);
    return { ...cell, versions, chosen: cell.chosen === version ? versions.at(-1)!.id : cell.chosen };
  });
  update({ note: { text: 'Deleted that version.', undo: true } });
}

// Moving around

/** Editors aren't on the page yet when a cell is brand new, so this waits a frame. */
export function focusCell(id: string, inside = false) {
  requestAnimationFrame(() => {
    const element = document.getElementById(`cell-${id}`);
    const target = inside ? (element?.querySelector<HTMLElement>('.cm-content, textarea') ?? element) : element;
    target?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}

// Running

export const kernel = new Kernel((doing) => update({ doing }));

export const runner = createRunner({
  get: () => state.notebook,
  set: (change) => setNotebook(change, false),
  python: kernel,
  ask: (question, signal, onText) => ask(question, usable(question) ?? { kind: 'free' }, signal, onText),
  onLive: (cell, live) => {
    const { [cell]: _, ...rest } = state.live;
    update({ live: live ? { ...rest, [cell]: live } : rest }, !live);
  },
  onConnect: (why) => needsConnection(why),
});

/** Nobody can sign in from inside another page, so that has to happen in the real one. */
const needsConnection = (why: string) => update(embedded ? { note: { text: why.replace(/ Connect (a model|one).*$/, ''), away: true } } : { connecting: why });

/** The free answers only cover a few models. Null means nobody here can answer it. */
const usable = (question: { model: string; think: boolean }): Connection | null => (state.connection.kind !== 'free' || isFree(question) ? state.connection : null);

function canAsk(ids: string[]) {
  const stuck = ids
    .map((id) => state.notebook.cells.find((cell) => cell.id === id))
    .find((cell) => cell?.kind === 'prompt' && state.looks.get(cell.id)!.questions.some((question) => !(question.key in state.notebook.answers) && !usable(question)));
  if (stuck?.kind !== 'prompt') return true;
  needsConnection(versionOf(stuck).think ? 'Thinking first isn’t part of the free answers.' : 'That model isn’t one of the free ones.');
  return false;
}

export async function run(ids: string[], options?: { anew?: boolean; versions?: boolean }) {
  // As a figure there's no button for everything else that changed, so any of them does the whole thing.
  if (embedded) ids = [...new Set([...ids, ...pending(state.notebook, state.looks)])];
  if (!canAsk(ids)) return;
  update({ note: null });
  await runner.run(ids, options);
}
export const runChanged = () => run(pending(state.notebook, state.looks));
export const stop = () => runner.stop();

export async function score(id: string) {
  const problem = await runner.score(id).catch((error: Error) => error.message);
  const { [id]: _, ...rest } = state.checks;
  update({ checks: problem ? { ...rest, [id]: problem } : rest });
}

// Opening and sharing

export function open(notebook: Notebook) {
  if (runner.busy()) runner.stop();
  if (saving) void save();
  kernel.stop();
  past.length = 0;
  update({ notebook: EMPTY, looks: new Map(), live: {}, checks: {}, selected: null, note: null });
  const looks = look(notebook);
  const settled = settle(notebook, looks);
  update({ notebook: settled, looks: settled === notebook ? looks : look(settled) });
  document.title = notebook.title ? `${notebook.title} · Satellyte` : 'Satellyte';
  scrollTo({ top: 0 });
}

const isExample = (id: string) => EXAMPLES.some((example) => example.id === id);
const at = (id: string) => history.replaceState(null, '', `#${id}`);

export async function openSaved(id: string) {
  const saved = (await shelf.take(id)) ?? (isExample(id) ? await openExample(id) : null);
  if (!saved) return;
  open(saved);
  at(id);
}
export async function startOver(id: string) {
  await shelf.drop(id);
  open(await openExample(id));
  update({ shelved: await shelf.list() });
}
export function openNew() {
  const notebook = { ...EMPTY, id: newId(), title: 'Untitled', edited: Date.now() };
  open({ ...notebook, cells: [{ ...makeCell('prompt'), name: 'answer' } as Cell] });
  at(notebook.id);
}
export async function forget(id: string) {
  await shelf.drop(id);
  update({ shelved: await shelf.list() });
  if (state.notebook.id === id) await openSaved(EXAMPLES[0].id);
}

export async function openFile(file: File) {
  try {
    const notebook = fromIpynb(JSON.parse(await file.text()) as Ipynb, file.name.replace(/\.ipynb$/, ''));
    open(notebook);
    at(notebook.id);
    await save();
  } catch (error) {
    update({ note: { text: error instanceof SyntaxError ? 'That file isn’t a notebook.' : (error as Error).message } });
  }
}

export function download() {
  const { notebook } = state;
  const url = URL.createObjectURL(new Blob([JSON.stringify(toIpynb(notebook), null, 1)], { type: 'application/x-ipynb+json' }));
  const name = notebook.title.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'notebook';
  Object.assign(document.createElement('a'), { href: url, download: `${name}.ipynb` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyLink() {
  const link = await toLink(trim(state.notebook), `${location.origin}/`);
  await navigator.clipboard.writeText(link);
  const size = Math.round(link.length / 1000);
  update({ note: { text: size > 30 ? `Copied. It’s a long one (${size} KB), and some apps cut those off, so a file might be better.` : 'Copied. The whole notebook is in the link.' } });
}

export function connect(connection: Connection, remember: boolean) {
  saveConnection(connection, remember);
  update({ connection, connecting: null });
}

/** Set when this is a figure on some other page: just the cells of one notebook, and nothing gets kept. */
export const embedded = new URLSearchParams(location.search).get('embed');

export async function start() {
  if (embedded) {
    open(await openExample(embedded));
    return update({ ready: true });
  }
  update({ connection: savedConnection() });
  try {
    const connected = await finishSignIn();
    if (connected) update({ connection: connected, note: { text: 'Connected. Your prompts go straight to OpenRouter from here.' } });
  } catch (error) {
    update({ note: { text: (error as Error).message } });
  }
  await openAddress();
  // Pasting a link into a tab that's already here doesn't load the page again.
  addEventListener('hashchange', () => void openAddress());
  update({ ready: true, shelved: await shelf.list() });
}

/** Whatever the address says to open: a whole notebook in a link, one that's saved here, or an example. */
async function openAddress() {
  const linked = await fromLink(location.href).catch(() => (update({ note: { text: 'That link got cut off somewhere, so it won’t open.' } }), null));
  if (linked) {
    open(linked);
    at(linked.id);
    await save();
  } else {
    await openSaved(location.hash.slice(1));
    if (!state.notebook.id) await openSaved(EXAMPLES[0].id);
  }
}
