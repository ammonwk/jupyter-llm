import type { Json } from './types.ts';

export type Field = { name: string; schema: { [key: string]: Json }; type: string };

const TYPE_HELP = 'Try text, number, yes/no, 1 to 5, list, or choices like happy | upset';

function schemaOf(type: string): { [key: string]: Json } | null {
  const plain = type.toLowerCase();
  if (/^(text|string|str)$/.test(plain)) return { type: 'string' };
  if (/^(number|float)$/.test(plain)) return { type: 'number' };
  if (/^(whole number|integer|int)$/.test(plain)) return { type: 'integer' };
  if (/^(yes\s*\/\s*no|yes or no|bool|boolean|true\s*\/\s*false)$/.test(plain)) return { type: 'boolean' };
  const range = /^(-?\d+)\s*(?:to|-|–)\s*(-?\d+)$/.exec(plain);
  if (range) {
    const [low, high] = [Number(range[1]), Number(range[2])];
    // Spelled out, because not every model will hold itself to a minimum and a maximum.
    if (high > low && high - low <= 20) return { type: 'integer', enum: Array.from({ length: high - low + 1 }, (_, i) => low + i) };
    return high > low ? { type: 'integer', description: `From ${low} to ${high}` } : null;
  }
  if (type.includes('|')) {
    const choices = type.split('|').map((choice) => choice.trim()).filter(Boolean);
    return choices.length > 1 ? { type: 'string', enum: choices } : null;
  }
  const list = /^(?:list|array)(?:\s+of\s+(.+))?$/i.exec(type);
  if (list) {
    const items = list[1] ? schemaOf(list[1].trim().replace(/^(text|number|whole number)s$/i, '$1')) : { type: 'string' };
    return items && { type: 'array', items };
  }
  return null;
}

/** Reads `mood: happy | upset`, one field to a line. */
export function readFields(source: string): { fields: Field[]; errors: { line: number; message: string }[] } {
  const fields: Field[] = [];
  const errors: { line: number; message: string }[] = [];
  source.split('\n').forEach((text, line) => {
    if (!text.trim()) return;
    const [, name, type] = /^\s*([^:]+?)\s*(?::\s*(.*?)\s*)?$/.exec(text) ?? [];
    if (!name || !/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name)) {
      errors.push({ line, message: `“${(name ?? text).trim()}” can’t be a name. Use letters, numbers and _.` });
    } else if (fields.some((field) => field.name === name)) {
      errors.push({ line, message: `There are two called ${name}.` });
    } else {
      const schema = schemaOf(type || 'text');
      if (schema) fields.push({ name, schema, type: type || 'text' });
      else errors.push({ line, message: type ? `Not sure what “${type}” is. ${TYPE_HELP}.` : `${name} needs a type.` });
    }
  });
  return { fields, errors };
}

export function schemaFor(source: string): { [key: string]: Json } | null {
  const { fields, errors } = readFields(source);
  if (errors.length) throw new Error(errors[0].message);
  if (!fields.length) return null;
  return {
    type: 'object',
    properties: Object.fromEntries(fields.map(({ name, schema }) => [name, schema])),
    required: fields.map(({ name }) => name),
    additionalProperties: false,
  };
}

/** Reads an answer that was asked for in fields. Some models still wrap theirs in a code block. */
export function readAnswer(text: string, fields: string): Json {
  if (!fields.trim()) return text.trim();
  const inside = /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1] ?? text;
  const [from, to] = [inside.indexOf('{'), inside.lastIndexOf('}')];
  let read: Json;
  try {
    read = JSON.parse(inside.slice(from, to + 1)) as Json;
  } catch {
    throw new Error('The answer didn’t come back in the fields you asked for.');
  }
  const wanted = readFields(fields).fields.map(({ name }) => name);
  const missing = wanted.filter((name) => !(name in (read as object)));
  if (missing.length) throw new Error(`The answer came back without ${missing.join(' or ')}.`);
  return Object.fromEntries(wanted.map((name) => [name, (read as { [key: string]: Json })[name]]));
}
