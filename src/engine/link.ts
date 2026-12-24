import { tidy } from './tidy.ts';
import type { Notebook } from './types.ts';

/** The whole notebook, squeezed into the part of an address that never gets sent to a server. */
export async function toLink(notebook: Notebook, page: string) {
  const { title, cells, results, answers, scores } = notebook;
  const bytes = await through(new TextEncoder().encode(JSON.stringify({ title, cells, results, answers, scores })), new CompressionStream('deflate-raw'));
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `${page}#n=${btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`;
}

export async function fromLink(address: string): Promise<Notebook | null> {
  const packed = /#n=([\w-]+)/.exec(address)?.[1];
  if (!packed) return null;
  const text = atob(packed.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = await through(Uint8Array.from(text, (letter) => letter.charCodeAt(0)), new DecompressionStream('deflate-raw'));
  return tidy(JSON.parse(new TextDecoder().decode(bytes)));
}

async function through(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
