import askSource from './ask.py?raw';
import { readFields } from './fields.ts';
import { versionOf, promptNames } from './graph.ts';
import { python } from './python.ts';
import { tidy } from './tidy.ts';
import type { Cell, Json, Notebook, Output, PromptCell, Result, Table } from './types.ts';

type Mime = { [type: string]: string | string[] | Json };
type IpynbOutput =
  | { output_type: 'stream'; name: string; text: string | string[] }
  | { output_type: 'display_data' | 'execute_result'; data: Mime; metadata: object; execution_count?: number | null }
  | { output_type: 'error'; ename: string; evalue: string; traceback: string[] };
type IpynbCell = { cell_type: 'markdown' | 'code' | 'raw'; id?: string; metadata: { satellyte?: Json; [key: string]: unknown }; source: string | string[]; outputs?: IpynbOutput[]; execution_count?: number | null };
export type Ipynb = { nbformat: number; nbformat_minor: number; metadata: { [key: string]: unknown }; cells: IpynbCell[] };

const lines = (text: string) => text.split(/(?<=\n)/);
const joined = (text: string | string[] | undefined) => (Array.isArray(text) ? text.join('') : (text ?? ''));

/** A string the way you'd type it in Python. */
function quoted(text: string) {
  if (!text.includes('\n')) return JSON.stringify(text);
  return `"""\n${text.replaceAll('\\', '\\\\').replaceAll('"""', '\\"\\"\\"').trimEnd()}\n"""`;
}

/** What the setup cell's `ask` takes: `{"mood": ("happy", "upset"), "stars": range(1, 6)}`. */
function kindOf(schema: { [key: string]: Json }): string {
  if (schema.type === 'array') return `[${kindOf(schema.items as { [key: string]: Json })}]`;
  const choices = schema.enum as Json[] | undefined;
  if (choices && schema.type === 'integer') return `range(${choices[0]}, ${Number(choices.at(-1)) + 1})`;
  if (choices) return `(${choices.map((choice) => JSON.stringify(choice)).join(', ')})`;
  return { string: 'str', number: 'float', integer: 'int', boolean: 'bool' }[schema.type as string]!;
}

/** A prompt as a line of Python that asks the same thing. */
export function promptSource(cell: PromptCell) {
  const version = versionOf(cell);
  const { fields } = readFields(version.fields);
  const names = promptNames(cell, version).filter((name) => name !== cell.each?.list || version.source.includes(name));
  const uses = names.filter((name) => new RegExp(`\\{\\{\\s*${name}\\b`, 'u').test(version.source));
  const args = [
    ...(cell.each ? [cell.each.list, JSON.stringify(cell.each.item)] : []),
    quoted(version.source),
    ...(fields.length ? [`fields={${fields.map(({ name, schema }) => `${JSON.stringify(name)}: ${kindOf(schema)}`).join(', ')}}`] : []),
    `model=${JSON.stringify(version.model)}`,
    ...(version.think ? ['think=True'] : []),
    ...uses.map((name) => `${name}=${name}`),
  ];
  return `${cell.name} = ${cell.each ? 'ask_each' : 'ask'}(${args.join(', ')})\n${cell.name}`;
}

const cellText = (value: Json) => (typeof value === 'string' ? value : value === null ? '' : JSON.stringify(value)).replaceAll('|', '\\|').replaceAll('\n', ' ');
const tableText = ({ columns, rows }: Table) =>
  [columns, columns.map(() => '---'), ...rows.map((row) => row.map(cellText))].map((row) => `| ${row.join(' | ')} |`).join('\n');

const shown = (data: Mime): IpynbOutput => ({ output_type: 'display_data', data, metadata: {} });

function outputOf(output: Output): IpynbOutput {
  switch (output.kind) {
    case 'print':
      return { output_type: 'stream', name: 'stdout', text: lines(output.text) };
    case 'value':
      return shown({ 'text/plain': lines(output.text) });
    case 'markdown':
      return shown({ 'text/markdown': lines(output.text), 'text/plain': lines(output.text) });
    case 'table':
      return shown({ 'text/markdown': lines(tableText(output.table)), 'text/plain': lines(tableText(output.table)) });
    case 'image':
      return shown({ [output.type]: output.type === 'image/svg+xml' ? new TextDecoder().decode(Uint8Array.from(atob(output.data), (c) => c.charCodeAt(0))) : output.data });
    case 'error':
      return { output_type: 'error', ename: output.name || 'Error', evalue: output.message, traceback: [`${output.name}: ${output.message}`] };
  }
}

/** A prompt's answers, readable wherever the notebook ends up, like on GitHub. */
function answersOutput(cell: PromptCell, result: Result | undefined): IpynbOutput[] {
  const value = result?.makes[cell.name]?.json;
  if (value === undefined) return [];
  const isRow = (row: Json): row is { [key: string]: Json } => Boolean(row) && typeof row === 'object' && !Array.isArray(row);
  if (typeof value === 'string') return [outputOf({ kind: 'markdown', text: value })];
  const rows = Array.isArray(value) ? value : [value];
  const columns = rows.every(isRow) ? Object.keys(rows[0] ?? {}) : [cell.name];
  return [outputOf({ kind: 'table', table: { columns, rows: rows.map((row) => (isRow(row) ? Object.values(row) : [row])), total: rows.length } })];
}

/** A notebook Jupyter can open and run. Everything only Satellyte knows about rides along in the metadata. */
export function toIpynb(notebook: Notebook): Ipynb {
  let count = 0;
  const cells = notebook.cells.map((cell): IpynbCell => {
    if (cell.kind === 'text') return { cell_type: 'markdown', id: cell.id, metadata: {}, source: lines(cell.source) };
    const result = notebook.results[cell.id];
    return {
      cell_type: 'code',
      id: cell.id,
      metadata: cell.kind === 'prompt' ? { satellyte: cell as unknown as Json } : {},
      execution_count: result ? ++count : null,
      source: lines(cell.kind === 'prompt' ? promptSource(cell) : cell.source),
      outputs: cell.kind === 'prompt' ? answersOutput(cell, result) : (result?.outputs ?? []).map(outputOf),
    };
  });
  const setup: IpynbCell = { cell_type: 'code', id: 'satellyte', metadata: { satellyte: 'setup', jupyter: { source_hidden: true } }, execution_count: null, source: lines(askSource.trimEnd()), outputs: [] };
  const { title, results, answers, scores } = notebook;
  return {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' },
      language_info: { name: 'python' },
      satellyte: { title, results, answers, scores },
    },
    cells: notebook.cells.some(({ kind }) => kind === 'prompt') ? [setup, ...cells] : cells,
  };
}

function outputFrom(output: IpynbOutput): Output[] {
  if (output.output_type === 'stream') return [{ kind: 'print', text: joined(output.text) }];
  // eslint-disable-next-line no-control-regex
  if (output.output_type === 'error') return [{ kind: 'error', name: output.ename, message: output.evalue.replace(/\x1b\[[\d;]*m/g, ''), line: null }];
  const { data } = output;
  const text = (type: string) => joined(data[type] as string | string[] | undefined);
  for (const type of ['image/png', 'image/jpeg']) if (data[type]) return [{ kind: 'image', type, data: text(type).replace(/\s/g, '') }];
  if (data['image/svg+xml']) return [{ kind: 'image', type: 'image/svg+xml', data: btoa(String.fromCharCode(...new TextEncoder().encode(text('image/svg+xml')))) }];
  if (data['text/markdown']) return [{ kind: 'markdown', text: text('text/markdown') }];
  return data['text/plain'] ? [{ kind: 'value', text: text('text/plain') }] : [];
}

/** Lines only Jupyter understands. Packages get installed on import here, so most of them aren't needed. */
const withoutMagic = (source: string) => source.replace(/^(\s*)([%!].*)$/gm, '$1# $2');

const newId = () => Math.random().toString(36).slice(2, 10);

/** Opens any notebook. One of ours comes back just as it was, unless somebody edited a prompt's Python. */
export function fromIpynb(file: Ipynb, name = 'Untitled'): Notebook {
  if (!Array.isArray(file?.cells)) throw new Error('That isn’t a notebook.');
  const ours = file.metadata?.satellyte as Pick<Notebook, 'title' | 'results' | 'answers' | 'scores'> | undefined;
  const results: Notebook['results'] = { ...ours?.results };
  const cells = file.cells.flatMap((cell): Cell[] => {
    const source = joined(cell.source);
    const about = cell.metadata?.satellyte;
    if (about === 'setup' || !source.trim()) return [];
    const id = cell.id ?? newId();
    if (cell.cell_type !== 'code') return [{ id, kind: 'text', source }];
    const prompt = about as unknown as PromptCell | undefined;
    if (prompt?.kind === 'prompt' && promptSource(prompt).trim() === source.trim()) return [prompt];
    const outputs = (cell.outputs ?? []).flatMap(outputFrom);
    // From somewhere else, so what it shows is worth keeping but there's no telling if it's still true.
    if (outputs.length && !results[id]) results[id] = { fingerprint: '', used: {}, makes: {}, outputs, touched: [], asked: [], failed: false, ms: 0, at: 0 };
    return [{ id, kind: 'python', source: withoutMagic(source) }];
  });
  return tidy({ title: ours?.title ?? name, cells, results, answers: ours?.answers, scores: ours?.scores });
}

/** Names to call a new prompt that nothing else is using. */
export function freeName(cells: Cell[], wanted = 'answer') {
  const taken = new Set(cells.flatMap((cell) => (cell.kind === 'prompt' ? [cell.name] : cell.kind === 'python' ? python(cell.source).makes : [])));
  for (let i = 1; ; i++) if (!taken.has(i === 1 ? wanted : `${wanted}_${i}`)) return i === 1 ? wanted : `${wanted}_${i}`;
}
