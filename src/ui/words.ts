import { python } from '../engine/python.ts';
import type { Look, Known } from '../engine/graph.ts';
import type { Cell, Json, Notebook } from '../engine/types.ts';
import type { Name } from './Editor.tsx';

export const COLORS = 4;

/** Every cell that makes something gets a color, and its names keep it wherever they turn up. */
export function colorsOf({ cells }: Notebook): Map<string, number> {
  const makers = cells.filter((cell) => cell.kind === 'prompt' || (cell.kind === 'python' && python(cell.source).makes.length > 0));
  return new Map(makers.map(({ id }, i) => [id, i % COLORS]));
}

const isRow = (value: Json | undefined): value is { [key: string]: Json } => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** A few words about a value, for the list that comes up while you type. */
export function aboutValue({ value }: Known): string {
  if (!value) return 'not made yet';
  const { json, type } = value;
  if (Array.isArray(json)) return `${json.length} ${isRow(json[0]) ? `with ${Object.keys(json[0]).slice(0, 3).join(', ')}` : 'things'}`;
  if (typeof json === 'string') return json.length > 28 ? `${json.slice(0, 27).trim()}…` : json;
  if (isRow(json)) return Object.keys(json).slice(0, 4).join(', ');
  return json === undefined ? type : String(json);
}

const peekAt = (json: Json | undefined) => {
  if (json === undefined) return '';
  const text = typeof json === 'string' ? json : Array.isArray(json) ? json.slice(0, 6).map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join('\n') : JSON.stringify(json, null, 1);
  return text.length > 420 ? `${text.slice(0, 420).trimEnd()}…` : text;
};

export function namesFor(look: Look, colors: Map<string, number>, own?: { item: string; list: string } | null): Name[] {
  const names = [...look.scope]
    .filter(([, { value }]) => value?.type !== 'module')
    .map(([name, known]): Name => ({ name, color: colors.get(known.cell) ?? null, about: aboutValue(known), peek: peekAt(known.value?.json), fields: isRow(known.value?.json) ? Object.keys(known.value.json) : [] }));
  if (!own) return names;
  const list = look.scope.get(own.list);
  const first = Array.isArray(list?.value?.json) ? list.value.json[0] : undefined;
  const item: Name = { name: own.item, color: list ? (colors.get(list.cell) ?? null) : null, about: `each of ${own.list}`, peek: first === undefined ? '' : `The first one: ${typeof first === 'string' ? first : JSON.stringify(first, null, 1)}`, fields: isRow(first) ? Object.keys(first) : [] };
  return [item, ...names.filter(({ name }) => name !== own.item)];
}

/** `texts` is a list, so one of them is a `text`. */
export function oneOf(list: string): string {
  const single = /ies$/.test(list) ? list.replace(/ies$/, 'y') : /(ss|x|ch|sh)es$/.test(list) ? list.replace(/es$/, '') : /[^s]s$/.test(list) ? list.slice(0, -1) : '';
  return single || 'item';
}

export const letter = (cell: { versions: { id: string }[] }, id: string) => String.fromCharCode(65 + cell.versions.findIndex((version) => version.id === id));

/** What to call something from a list when there's only room for one line. */
export function labelOf(item: Json | undefined): string {
  if (item === undefined || item === null) return '';
  if (typeof item !== 'object') return String(item);
  if (Array.isArray(item)) return item.map(labelOf).join(', ');
  const key = ['text', 'said', 'title', 'name', 'question', 'message'].find((name) => typeof item[name] === 'string') ?? Object.keys(item).find((name) => typeof item[name] === 'string');
  return key ? String(item[key]) : JSON.stringify(item);
}

export function valueText(value: Json): string {
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (Array.isArray(value)) return value.map(valueText).join(', ');
  return value === null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
}

export const seconds = (ms: number) => (ms < 950 ? `${ms} ms` : `${(ms / 1000).toFixed(ms < 9500 ? 1 : 0)} s`);
/** Most of these are a fraction of a cent, so it keeps going until there's something to see. */
export function money(cost: number) {
  if (cost === 0) return 'free';
  return cost >= 0.995 ? `$${cost.toFixed(2)}` : `$${Number(cost.toPrecision(cost < 0.01 ? 1 : 2)).toFixed(Math.min(6, cost < 0.01 ? 1 - Math.floor(Math.log10(cost)) - 1 : 2))}`;
}

/** What a cell is there to make. Nobody needs to be told it also imported something. */
export const makesNames = (cell: Cell, look: Look) => (cell.kind === 'prompt' ? [cell.name] : cell.kind === 'python' ? look.makes.filter((name) => !python(cell.source).imports.has(name)) : []);
