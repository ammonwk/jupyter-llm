import { readFileSync } from 'node:fs';
import { loadPyodide } from 'pyodide';
import type { Python } from '../src/engine/runner.ts';
import { startSession } from '../src/kernel/session.ts';

const pyodide = await loadPyodide({ packageBaseUrl: 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/', packageCacheDir: 'node_modules/.cache/pyodide' });
const runtime = readFileSync(new URL('../src/kernel/runtime.py', import.meta.url), 'utf8');

/** What the browser's kernel does, minus the worker. `ran` is every run, in order. */
export function realPython() {
  const start = () => startSession(pyodide, runtime, () => {}, Promise.resolve(new Uint8Array(readFileSync(new URL('../src/fonts/chart.ttf', import.meta.url)))));
  let session = start();
  const holds = new Map<string, string>();
  const ran: string[] = [];
  const python: Python = {
    has: (cell, fingerprint) => holds.get(cell) === fingerprint,
    async run(cell, fingerprint, source, inputs, onOutput) {
      ran.push(cell);
      const done = await session.run(cell, fingerprint, source, inputs, onOutput);
      if (done.failed) holds.delete(cell);
      else holds.set(cell, fingerprint);
      return done;
    },
    check: async (source, inputs, rows, item) => session.check(source, inputs, rows, item),
    stop() {
      holds.clear();
      session = start();
    },
  };
  return { python, ran };
}
