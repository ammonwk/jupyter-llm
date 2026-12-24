import type { Json } from './types.ts';

/** cyrb53, run twice with different seeds. Not for secrets, just for telling things apart. */
function half(text: string, seed: number) {
  let a = 0xdeadbeef ^ seed;
  let b = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export const hash = (...parts: string[]) => {
  const text = parts.map((part) => `${part.length}:${part}`).join('');
  return `${half(text, 1)}${half(text, 2)}`;
};

export const hashJson = (json: Json) => hash(JSON.stringify(json));
