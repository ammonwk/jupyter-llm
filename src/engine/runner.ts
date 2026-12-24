import { Stopped } from '../kernel/kernel.ts';
import type { Checked, Input, Ran } from '../kernel/session.ts';
import { readAnswer } from './fields.ts';
import { answersTo, look, questionsFor, versionOf, sources, type Look, type Question } from './graph.ts';
import { hash, hashJson } from './hash.ts';
import { AskError } from './models.ts';
import { python } from './python.ts';
import type { Answer, Json, Notebook, Output, PromptCell, PythonCell, Result, Value, Version } from './types.ts';

/** What a cell is up to right now. None of it is saved. */
export type Live = {
  state: 'queued' | 'running';
  outputs: Output[];
  /** Answers as they come in, by question. */
  texts: Record<string, string>;
  done: number;
  total: number;
};

export type Python = {
  has(cell: string, fingerprint: string): boolean;
  run(cell: string, fingerprint: string, source: string, inputs: Input[], onOutput: (output: Output) => void): Promise<Ran>;
  check(source: string, inputs: Input[], rows: [Json, Json][], item: string | null): Promise<Checked>;
  stop(): void;
};

type Options = {
  get: () => Notebook;
  set: (change: (notebook: Notebook) => Notebook) => void;
  python: Python;
  ask: (question: Question, signal: AbortSignal, onText: (text: string) => void) => Promise<Answer>;
  onLive: (cell: string, live: Live | null) => void;
  /** An answer needs a model that isn't connected. */
  onConnect: (why: string) => void;
  atOnce?: number;
  pause?: (ms: number) => Promise<void>;
};

/** A question in one version may come up again for a different item, and those can be scored differently. */
export const scoreKey = (question: Question) => hash(question.key, hashJson(question.item ?? null));

/** The names the check uses from above, and everything a score depends on besides the answer. */
export function checkOf(cell: PromptCell, scope: Look['scope']) {
  const names = [...python(cell.check).reads.keys()].filter((name) => name !== 'answer' && name !== cell.each?.item && scope.has(name));
  const key = hash(cell.check.trim(), cell.each?.item ?? '', ...names.flatMap((name) => [name, scope.get(name)!.value?.hash ?? '']));
  return { names, key };
}

const RETRIES = 3;

/**
 * Runs what it's asked to and whatever that needs first, in whatever order the names allow. Prompts go
 * out side by side and Python goes one at a time. Python that depends on something that changed keeps
 * itself up to date, since that's free, and prompts wait to be asked.
 */
export function createRunner({ get, set, python: py, ask, onLive, onConnect, atOnce = 6, pause = (ms) => new Promise((done) => setTimeout(done, ms)) }: Options) {
  const wanted = new Set<string>();
  /** Asked for again even though nothing changed. */
  const again = new Set<string>();
  const everyVersion = new Set<string>();
  const going = new Map<string, Promise<void>>();
  let stopper = new AbortController();
  const idle: (() => void)[] = [];

  let open = 0;
  const line: (() => void)[] = [];
  const turn = async <T>(work: () => Promise<T>) => {
    if (open >= atOnce) await new Promise<void>((go) => line.push(go));
    open++;
    try {
      return await work();
    } finally {
      open--;
      line.shift()?.();
    }
  };

  const save = (cell: string, result: Result) => set((notebook) => ({ ...notebook, results: { ...notebook.results, [cell]: result } }));

  /** Gets what these names are into Python, running the cells they come from if Python doesn't have them anymore. */
  async function inputsFor(names: Iterable<string>, scope: Look['scope'], looks: Map<string, Look>): Promise<Input[]> {
    const inputs: Input[] = [];
    for (const name of names) {
      const known = scope.get(name);
      if (!known) continue;
      const from = get().cells.find(({ id }) => id === known.cell);
      if (from?.kind === 'python') {
        const { fingerprint, uses, scope: above } = looks.get(from.id)!;
        if (!py.has(from.id, fingerprint)) {
          const { failed } = await py.run(from.id, fingerprint, from.source, await inputsFor(uses.keys(), above, looks), () => {});
          if (failed) throw new Error(`The cell that makes ${name} doesn’t run anymore. Run that one again.`);
        }
        inputs.push([name, from.id, null]);
      } else inputs.push([name, null, known.value?.json ?? null]);
    }
    return inputs;
  }

  async function runPython(cell: PythonCell, { fingerprint, uses, used, scope }: Look, looks: Map<string, Look>) {
    const outputs: Output[] = [];
    const live = (): Live => ({ state: 'running', outputs: [...outputs], texts: {}, done: 0, total: 0 });
    onLive(cell.id, live());
    const inputs = await inputsFor(uses.keys(), scope, looks);
    const began = performance.now();
    const ran = await py.run(cell.id, fingerprint, cell.source, inputs, (output) => {
      const last = outputs.at(-1);
      if (output.kind === 'print' && last?.kind === 'print') outputs[outputs.length - 1] = { kind: 'print', text: last.text + output.text };
      else outputs.push(output);
      onLive(cell.id, live());
    });
    const makes = Object.fromEntries(
      Object.entries(ran.makes).map(([name, { digest, ...made }]): [string, Value] => [name, { ...made, hash: digest ?? hash(fingerprint, name) }]),
    );
    save(cell.id, { fingerprint, used, makes, outputs, touched: ran.touched, asked: [], failed: ran.failed, ms: Math.round(performance.now() - began), at: Date.now() });
  }

  async function askOne(question: Question, version: Version, signal: AbortSignal, onText: (text: string) => void) {
    for (let tried = 1; ; tried++) {
      try {
        const answer = await turn(() => {
          if (signal.aborted) throw new Stopped();
          return ask(question, signal, onText);
        });
        readAnswer(answer.text, version.fields); // Throws if it isn't what was asked for.
        return answer;
      } catch (error) {
        if (signal.aborted) throw new Stopped();
        if (tried >= RETRIES || (error instanceof AskError && !error.again)) throw error;
        await pause(600 * 3 ** tried * (0.5 + Math.random()));
      }
    }
  }

  async function runPrompt(cell: PromptCell, mine: Look, versions: Version[], fresh: boolean) {
    const { signal } = stopper;
    const asked = new Map<string, { question: Question; version: Version }>();
    for (const version of versions) {
      const questions = version.id === versionOf(cell).id ? mine.questions : tryTo(() => questionsFor(cell, version, mine.scope)) ?? [];
      for (const question of questions) if (fresh || !(question.key in get().answers)) asked.set(question.key, { question, version });
    }
    const live: Live = { state: 'running', outputs: [], texts: {}, done: 0, total: asked.size };
    const show = () => onLive(cell.id, { ...live, texts: { ...live.texts } });
    show();
    const began = performance.now();
    const problems: Error[] = [];
    await Promise.all(
      [...asked].map(async ([key, { question, version }]) => {
        try {
          const answer = await askOne(question, version, signal, (text) => {
            live.texts[key] = text;
            show();
          });
          set((notebook) => ({ ...notebook, answers: { ...notebook.answers, [key]: answer } }));
          live.done++;
          show();
        } catch (error) {
          delete live.texts[key];
          if (!(error instanceof Stopped)) problems.push(error as Error);
        }
      }),
    );
    if (signal.aborted) throw new Stopped();

    const needy = problems.find((problem) => problem instanceof AskError && problem.connect);
    if (needy) onConnect(needy.message);
    const value = tryTo(() => answersTo(cell, versionOf(cell), mine.questions, get().answers));
    const missed = mine.questions.filter(({ key }) => !(key in get().answers)).length;
    const message = problems[0]?.message ?? 'Some of these never got an answer.';
    const result: Result = {
      fingerprint: mine.fingerprint,
      used: mine.used,
      makes: value ? { [cell.name]: value } : (get().results[cell.id]?.makes ?? {}),
      outputs: value ? [] : [{ kind: 'error', name: missed < mine.questions.length ? `${missed} of ${mine.questions.length} didn’t work` : '', message, line: null }],
      touched: [],
      asked: mine.questions.map(({ key }) => key),
      failed: !value,
      ms: Math.round(performance.now() - began),
      at: Date.now(),
    };
    save(cell.id, result);
    // The answers are good either way. If the check itself is broken, the cell says so.
    if (value) await score(cell.id).catch(() => null);
  }

  /** Runs the check on every version that has all its answers. Says what's wrong with the check, if anything. */
  async function score(id: string): Promise<string | null> {
    const looks = look(get());
    const cell = get().cells.find((one) => one.id === id);
    const mine = looks.get(id);
    if (cell?.kind !== 'prompt' || !mine || !cell.check.trim()) return null;
    const { names, key } = checkOf(cell, mine.scope);
    const done = get().scores[key] ?? {};
    const rows: { at: string; answer: Json; item: Json }[] = [];
    for (const version of cell.versions) {
      for (const question of tryTo(() => questionsFor(cell, version, mine.scope)) ?? []) {
        const answer = get().answers[question.key];
        const at = scoreKey(question);
        if (answer && !(at in done)) rows.push({ at, answer: readAnswer(answer.text, version.fields), item: question.item ?? null });
      }
    }
    if (!rows.length) return null;
    const checked = await py.check(cell.check, await inputsFor(names, mine.scope, looks), rows.map(({ answer, item }) => [answer, item]), cell.each?.item ?? null);
    if ('problem' in checked) return checked.problem;
    const scores = Object.fromEntries(rows.map(({ at }, i) => [at, checked.scores[i]]));
    set((notebook) => ({ ...notebook, scores: { ...notebook.scores, [key]: { ...notebook.scores[key], ...scores } } }));
    return null;
  }

  const letGo = (id: string) => {
    wanted.delete(id);
    again.delete(id);
    everyVersion.delete(id);
    onLive(id, null);
  };

  /** Starts everything that can start, and gives up on anything whose sources aren't coming. */
  function pump() {
    const looks = look(get());
    for (const cell of get().cells) {
      if (!wanted.has(cell.id) || going.has(cell.id)) continue;
      const mine = looks.get(cell.id)!;
      const done = mine.status === 'fresh' && !again.has(cell.id) && !everyVersion.has(cell.id);
      if (cell.kind === 'text' || done || (mine.problem && !mine.waiting)) letGo(cell.id);
      else if (mine.waiting) {
        const coming = [...mine.uses.values()].every((from) => looks.get(from)!.status === 'fresh' || wanted.has(from) || going.has(from));
        if (!coming) letGo(cell.id);
      } else {
        const fresh = again.has(cell.id);
        const versions = cell.kind === 'prompt' ? (everyVersion.has(cell.id) ? cell.versions : [versionOf(cell)]) : [];
        wanted.delete(cell.id);
        again.delete(cell.id);
        everyVersion.delete(cell.id);
        const work = (cell.kind === 'python' ? runPython(cell, mine, looks) : runPrompt(cell, mine, versions, fresh))
          .catch((error: Error) => {
            if (error instanceof Stopped) return;
            const outputs: Output[] = [{ kind: 'error', name: '', message: error.message, line: null }];
            save(cell.id, { fingerprint: mine.fingerprint, used: mine.used, makes: {}, touched: [], asked: [], outputs, failed: true, ms: 0, at: Date.now() });
          })
          .then(() => {
            going.delete(cell.id);
            onLive(cell.id, null);
            follow(cell.id);
            pump();
          });
        going.set(cell.id, work);
      }
    }
    if (!going.size && !wanted.size) idle.splice(0).forEach((done) => done());
  }

  /** Python that already ran and uses what just changed goes again by itself. */
  function follow(id: string) {
    if (stopper.signal.aborted) return;
    const looks = look(get());
    for (const cell of get().cells) {
      const mine = looks.get(cell.id)!;
      if (cell.kind === 'python' && mine.status === 'stale' && !mine.waiting && [...mine.uses.values()].includes(id)) want(cell.id);
    }
  }

  function want(id: string) {
    if (wanted.has(id)) return;
    wanted.add(id);
    if (!going.has(id)) onLive(id, { state: 'queued', outputs: [], texts: {}, done: 0, total: 0 });
  }

  return {
    /** Brings these up to date, and everything they need. `anew` runs them even if they already are. */
    run(ids: string[], { anew = false, versions = false } = {}): Promise<void> {
      if (stopper.signal.aborted) stopper = new AbortController();
      const looks = look(get());
      for (const id of ids) {
        for (const source of sources(id, looks)) if (looks.get(source)!.status !== 'fresh') want(source);
        if (anew) again.add(id);
        if (versions) everyVersion.add(id);
        want(id);
      }
      const done = new Promise<void>((resolve) => idle.push(resolve));
      pump();
      return done;
    },
    stop() {
      stopper.abort();
      [...wanted].forEach(letGo);
      py.stop();
    },
    score,
    /** For when a cell came back up to date without running, like by switching to a version that already has. */
    catchUp(id: string) {
      if (stopper.signal.aborted) stopper = new AbortController();
      follow(id);
      pump();
    },
    busy: () => going.size > 0,
  };
}

export type Runner = ReturnType<typeof createRunner>;

function tryTo<T>(work: () => T): T | null {
  try {
    return work();
  } catch {
    return null;
  }
}

/** The cells "Run what changed" would run. Python that has never run counts, and so do prompts. */
export function pending({ cells }: Notebook, looks: Map<string, Look>) {
  return cells.filter(({ id, kind }) => kind !== 'text' && looks.get(id)!.status !== 'fresh' && !(looks.get(id)!.problem && !looks.get(id)!.waiting)).map(({ id }) => id);
}

