import type { PyodideInterface } from 'pyodide';
import type { Json, Output } from '../engine/types.ts';

/** A name for the cell to use: either plain data, or something another cell left in Python. */
export type Input = [name: string, cell: string | null, data: Json];
export type Made = { type: string; digest?: string; json?: Json; text?: string };
export type Ran = { failed: boolean; makes: Record<string, Made>; touched: string[] };
export type Checked = { scores: number[] } | { problem: string };

type Python = {
  missing(source: string, names: string[]): { toJs(): string[] };
  run(cell: string, fingerprint: string, source: string, inputs: string, emit: (output: string) => void): Promise<string>;
  check(source: string, inputs: string, rows: string, item: string | null): string;
};

/** The same for the worker in the browser and the tests in Node. */
export function startSession(pyodide: PyodideInterface, runtime: string, onStatus: (doing: string) => void, chartFont?: Promise<Uint8Array | null>) {
  const module = pyodide.toPy({ __name__: 'satellyte' });
  pyodide.runPython(runtime, { globals: module, filename: 'satellyte.py' });
  const python = Object.fromEntries(['missing', 'run', 'check'].map((name) => [name, module.get(name)])) as unknown as Python;

  const packages = async (source: string, names: string[]) => {
    const here = pyodide.toPy(names) as string[];
    const wanted = () => python.missing(source, here).toJs();
    if (!wanted().length) return;
    onStatus(`Getting ${wanted().join(', ')}`);
    const font = await chartFont;
    if (font) pyodide.FS.writeFile('/tmp/chart.ttf', font);
    await pyodide.loadPackagesFromImports(source, { messageCallback: () => {} });
    const rest = wanted();
    if (!rest.length) return;
    // Not one of Pyodide's own, so see if PyPI has it. If it doesn't, the import will say so.
    await pyodide.loadPackage('micropip', { messageCallback: () => {} });
    const pip = pyodide.pyimport('micropip');
    for (const name of rest) await pip.install(name).catch(() => {});
  };

  return {
    async run(cell: string, fingerprint: string, source: string, inputs: Input[], onOutput: (output: Output) => void): Promise<Ran> {
      await packages(source, inputs.map(([name]) => name));
      onStatus('');
      return JSON.parse(await python.run(cell, fingerprint, source, JSON.stringify(inputs), (output) => onOutput(JSON.parse(output)))) as Ran;
    },
    check: (source: string, inputs: Input[], rows: [Json, Json][], item: string | null): Checked =>
      JSON.parse(python.check(source, JSON.stringify(inputs), JSON.stringify(rows), item)) as Checked,
  };
}
