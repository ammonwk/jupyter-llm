import type { Json, Output } from '../engine/types.ts';
import type { Order } from './kernel.worker.ts';
import type { Checked, Input, Ran } from './session.ts';

type Reply = { status: string } | { id: number; output: Output } | { id: number; done: Ran | Checked } | { id: number; lost: string };
type Waiting = { resolve: (done: Ran | Checked) => void; reject: (error: Error) => void; onOutput?: (output: Output) => void };
type Unnumbered<T> = T extends unknown ? Omit<T, 'id'> : never;

export class Stopped extends Error {}

/**
 * Python, in a worker so it can't freeze the page. Stopping it throws the whole thing away, which is
 * fine: whatever a cell needs from another one that isn't here gets run again first.
 */
export class Kernel {
  #worker: Worker | null = null;
  #waiting = new Map<number, Waiting>();
  #holds = new Map<string, string>();
  #count = 0;
  #onStatus: (doing: string) => void;

  constructor(onStatus: (doing: string) => void) {
    this.#onStatus = onStatus;
  }

  /** Gets it going early, since the first time takes a few seconds. */
  warm() {
    if (this.#worker) return this.#worker;
    const worker = new Worker(new URL('./kernel.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if ('status' in data) return this.#onStatus(data.status);
      const waiting = this.#waiting.get(data.id);
      if (!waiting) return;
      if ('output' in data) return waiting.onOutput?.(data.output);
      this.#waiting.delete(data.id);
      if ('done' in data) waiting.resolve(data.done);
      else waiting.reject(new Error(data.lost));
    };
    worker.onerror = () => this.#drop(new Error('Python couldn’t start. Are you online?'));
    return (this.#worker = worker);
  }

  #send<Done extends Ran | Checked>(order: Unnumbered<Order>, onOutput?: (output: Output) => void) {
    const id = ++this.#count;
    return new Promise<Done>((resolve, reject) => {
      this.#waiting.set(id, { resolve: resolve as Waiting['resolve'], reject, onOutput });
      this.warm().postMessage({ ...order, id });
    });
  }

  /** Whether what this cell made is still in Python, and not just its data on the page. */
  has = (cell: string, fingerprint: string) => this.#holds.get(cell) === fingerprint;

  async run(cell: string, fingerprint: string, source: string, inputs: Input[], onOutput: (output: Output) => void) {
    this.#holds.delete(cell);
    const ran = await this.#send<Ran>({ order: 'run', cell, fingerprint, source, inputs }, onOutput);
    if (!ran.failed) this.#holds.set(cell, fingerprint);
    return ran;
  }

  check = (source: string, inputs: Input[], rows: [Json, Json][], item: string | null) => this.#send<Checked>({ order: 'check', source, inputs, rows, item });

  stop() {
    if (this.#waiting.size) this.#drop(new Stopped());
  }

  #drop(why: Error) {
    this.#worker?.terminate();
    this.#worker = null;
    this.#holds.clear();
    this.#onStatus('');
    const waiting = [...this.#waiting.values()];
    this.#waiting.clear();
    waiting.forEach(({ reject }) => reject(why));
  }
}
