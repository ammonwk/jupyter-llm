import { tidy } from '../engine/tidy.ts';
import type { Notebook } from '../engine/types.ts';

type Example = { id: string; title: string; load: () => Promise<{ default: unknown }> };

/** Written in cells.ts, and run for real by `npm run examples`, which is what's in the JSON files. */
export const EXAMPLES: Example[] = [
  { id: 'bike-shop', title: 'Bike shop texts', load: () => import('./bike-shop.json') },
  { id: 'telephone', title: 'Telephone', load: () => import('./telephone.json') },
  { id: 'counting', title: 'Can it count to 1?', load: () => import('./counting.json') },
];

/** Small ones, for showing on another page with `?embed=`. */
const FIGURES: Example[] = [
  { id: 'triage', title: 'Triage', load: () => import('./triage.json') },
  { id: 'towns', title: 'Towns', load: () => import('./towns.json') },
];

export async function openExample(id: string): Promise<Notebook> {
  const example = [...EXAMPLES, ...FIGURES].find((one) => one.id === id) ?? EXAMPLES[0];
  return tidy((await example.load()).default);
}
