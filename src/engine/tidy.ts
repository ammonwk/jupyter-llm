import type { Cell, Json, Notebook, Version } from './types.ts';

type Loose = { [key: string]: Json | undefined };
const isLoose = (value: unknown): value is Loose => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown, otherwise = '') => (typeof value === 'string' ? value : otherwise);
const newId = () => Math.random().toString(36).slice(2, 10);

function tidyCell(cell: unknown): Cell[] {
  if (!isLoose(cell)) return [];
  const id = text(cell.id) || newId();
  if (cell.kind === 'text' || cell.kind === 'python') return [{ id, kind: cell.kind, source: text(cell.source) }];
  if (cell.kind !== 'prompt' || !Array.isArray(cell.versions)) return [];
  const versions = (cell.versions as unknown[]).filter(isLoose).map((version): Version => ({
    id: text(version.id) || newId(),
    source: text(version.source),
    model: text(version.model, 'anthropic/claude-haiku-5.5'),
    think: version.think === true,
    fields: text(version.fields),
  }));
  if (!versions.length) return [];
  const each = isLoose(cell.each) ? { item: text(cell.each.item, 'item'), list: text(cell.each.list) } : null;
  const chosen = versions.some((version) => version.id === cell.chosen) ? text(cell.chosen) : versions[0].id;
  return [{ id, kind: 'prompt', name: text(cell.name, 'answer'), each, versions, chosen, check: text(cell.check) }];
}

/** Links and files come from anywhere, so this keeps what looks like a notebook and drops the rest. */
export function tidy(from: unknown): Notebook {
  const file = isLoose(from) ? from : {};
  const cells = (Array.isArray(file.cells) ? file.cells : []).flatMap(tidyCell);
  const seen = new Set<string>();
  for (const cell of cells) {
    if (seen.has(cell.id)) cell.id = newId();
    seen.add(cell.id);
  }
  const table = <T>(value: unknown, keep: (item: Loose) => boolean) =>
    Object.fromEntries(Object.entries(isLoose(value) ? value : {}).filter(([, item]) => isLoose(item) && keep(item))) as Record<string, T>;
  return {
    id: text(file.id) || newId(),
    title: text(file.title, 'Untitled'),
    cells,
    results: table(file.results, ({ fingerprint, used, makes, outputs, touched, asked }) => typeof fingerprint === 'string' && isLoose(used) && isLoose(makes) && [outputs, touched, asked].every(Array.isArray)),
    answers: table(file.answers, (answer) => typeof answer.text === 'string'),
    scores: table(file.scores, () => true),
    edited: typeof file.edited === 'number' ? file.edited : Date.now(),
  };
}
