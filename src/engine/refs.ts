import type { Json, Value } from './types.ts';

/** `{{review.text}}` in a prompt: a name, and maybe a way into it. */
export type Ref = { from: number; to: number; name: string; path: (string | number)[]; error?: string };

const HOLE = /\{\{([^{}]*)\}\}/g;
const NAME = /^\s*([\p{L}_][\p{L}\p{N}_]*)/u;
const STEP = /^\s*(?:\.\s*([\p{L}_][\p{L}\p{N}_]*)|\[\s*(-?\d+)\s*\]|\[\s*(?:"([^"]*)"|'([^']*)')\s*\])/u;

export function readRefs(source: string): Ref[] {
  return [...source.matchAll(HOLE)].map((match) => {
    const ref: Ref = { from: match.index, to: match.index + match[0].length, name: '', path: [] };
    const start = NAME.exec(match[1]);
    if (!start) return { ...ref, error: match[1].trim() ? `“${match[1].trim()}” isn’t a name.` : 'There’s no name in here.' };
    ref.name = start[1];
    let rest = match[1].slice(start[0].length);
    for (let step = STEP.exec(rest); step; step = STEP.exec(rest)) {
      ref.path.push(step[1] ?? (step[2] === undefined ? (step[3] ?? step[4]) : Number(step[2])));
      rest = rest.slice(step[0].length);
    }
    if (rest.trim()) ref.error = `“${match[1].trim()}” is more than a name. Work it out in a Python cell first.`;
    return ref;
  });
}

/** Turns a value into the words that go in the prompt. */
export function wording(value: Json): string {
  return typeof value === 'string' ? value : typeof value === 'object' && value ? JSON.stringify(value, null, 2) : String(value);
}

export const calls = (path: (string | number)[]) =>
  path.map((step) => (typeof step === 'number' ? `[${step}]` : /^[\p{L}_][\p{L}\p{N}_]*$/u.test(step) ? `.${step}` : `["${step}"]`)).join('');

function follow({ name, path }: Ref, value: Value): string {
  if (!path.length && value.text !== undefined) return value.text;
  if (value.json === undefined) {
    throw new Error(value.type === 'too big' ? `${name} is too big to put in a prompt.` : `${name} is a ${value.type}, and a prompt needs text or data.`);
  }
  let here: Json = value.json;
  path.forEach((step, i) => {
    const so = name + calls(path.slice(0, i));
    const next: Json | undefined = Array.isArray(here)
      ? here.at(typeof step === 'number' ? step : NaN)
      : here && typeof here === 'object'
        ? here[step]
        : undefined;
    const missing = Array.isArray(here) && typeof step !== 'number' ? undefined : next;
    if (missing === undefined) {
      const has = Array.isArray(here)
        ? `${so} is a list of ${here.length}`
        : here && typeof here === 'object'
          ? `${so} has ${Object.keys(here).join(', ') || 'nothing in it'}`
          : `${so} is just ${typeof here === 'string' ? 'text' : wording(here)}`;
      throw new Error(`There’s no ${calls([step])} here. ${has}.`);
    }
    here = missing;
  });
  return wording(here);
}

/** The prompt with everything filled in. Throws a sentence a person can use. */
export function fill(source: string, values: (name: string) => Value | undefined): string {
  let filled = '';
  let at = 0;
  for (const ref of readRefs(source)) {
    if (ref.error) throw new Error(ref.error);
    const value = values(ref.name);
    if (!value) throw new Error(`Nothing above is called ${ref.name}.`);
    filled += source.slice(at, ref.from) + follow(ref, value);
    at = ref.to;
  }
  return filled + source.slice(at);
}

export function renameRefs(source: string, from: string, to: string) {
  let out = '';
  let at = 0;
  for (const ref of readRefs(source)) {
    if (ref.name !== from) continue;
    out += source.slice(at, ref.from) + source.slice(ref.from, ref.to).replace(from, to);
    at = ref.to;
  }
  return out + source.slice(at);
}
