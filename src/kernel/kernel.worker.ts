import type { loadPyodide as Load } from 'pyodide';
import type { Json } from '../engine/types.ts';
import chartFont from '../fonts/chart.ttf?url';
import runtime from './runtime.py?raw';
import { type Checked, type Input, type Ran, startSession } from './session.ts';

export type Order =
  | { id: number; order: 'run'; cell: string; fingerprint: string; source: string; inputs: Input[] }
  | { id: number; order: 'check'; source: string; inputs: Input[]; rows: [Json, Json][]; item: string | null };

const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';

// A notebook somebody sent you shouldn't be able to read your other ones, which is where they're kept.
for (const name of ['indexedDB', 'caches']) {
  let at: object | null = self;
  for (; at; at = Object.getPrototypeOf(at) as object | null) Reflect.deleteProperty(at, name);
  Object.defineProperty(self, name, { value: undefined });
}

const status = (doing: string) => postMessage({ status: doing });

const session = (async () => {
  status('Starting Python');
  const { loadPyodide } = (await import(/* @vite-ignore */ `${PYODIDE}pyodide.mjs`)) as { loadPyodide: typeof Load };
  const pyodide = await loadPyodide({ indexURL: PYODIDE });
  const font = fetch(new URL(chartFont, self.location.origin)).then(async (response) => (response.ok ? new Uint8Array(await response.arrayBuffer()) : null));
  const started = startSession(pyodide, runtime, status, font.catch(() => null));
  status('');
  return started;
})();

async function follow(data: Order): Promise<Ran | Checked> {
  const python = await session;
  if (data.order === 'check') return python.check(data.source, data.inputs, data.rows, data.item);
  return python.run(data.cell, data.fingerprint, data.source, data.inputs, (output) => postMessage({ id: data.id, output }));
}

let last: Promise<unknown> = session;
onmessage = ({ data }: MessageEvent<Order>) => {
  last = last
    .then(() => follow(data))
    .then((done) => postMessage({ id: data.id, done }), (error: Error) => postMessage({ id: data.id, lost: String(error.message ?? error) }));
};
