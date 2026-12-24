import type { Connection } from '../engine/models.ts';

const KEEP = 'satellyte.connection';
const VERIFIER = 'satellyte.verifier';

/**
 * A key is only kept for as long as the tab is open, unless they ask for longer. Nothing that runs in a
 * notebook can get to either place: Python is in a worker, and workers can't see page storage.
 */
export function savedConnection(): Connection {
  try {
    const saved = sessionStorage.getItem(KEEP) ?? localStorage.getItem(KEEP);
    if (saved) return JSON.parse(saved) as Connection;
  } catch {
    // Storage is blocked, so there's nothing saved.
  }
  return { kind: 'free' };
}

export function saveConnection(connection: Connection, remember: boolean) {
  try {
    sessionStorage.removeItem(KEEP);
    localStorage.removeItem(KEEP);
    if (connection.kind !== 'free') (remember ? localStorage : sessionStorage).setItem(KEEP, JSON.stringify(connection));
  } catch {
    // Storage is blocked. It still works until the page closes.
  }
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');

/** Off to OpenRouter, which sends them back here with a code. */
export async function signIn(remember: boolean) {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  sessionStorage.setItem(VERIFIER, JSON.stringify({ verifier, remember, back: location.hash }));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const query = new URLSearchParams({
    callback_url: `${location.origin}/`,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    key_label: 'Satellyte',
    // Where the form starts out. They can change either one there.
    limit: '5',
    expiration: '30-days',
  });
  location.href = `https://openrouter.ai/auth?${query}`;
}

/** Trades the code for a key. Null if this isn't somebody coming back. */
export async function finishSignIn(): Promise<Connection | null> {
  const code = new URLSearchParams(location.search).get('code');
  const saved = code && sessionStorage.getItem(VERIFIER);
  if (!saved) return null;
  const { verifier, remember, back } = JSON.parse(saved) as { verifier: string; remember: boolean; back: string };
  sessionStorage.removeItem(VERIFIER);
  history.replaceState(null, '', `/${back}`);
  const response = await fetch('https://openrouter.ai/api/v1/auth/keys', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
  });
  if (!response.ok) throw new Error('OpenRouter didn’t finish signing you in. Try it again.');
  const { key } = (await response.json()) as { key: string };
  const connection: Connection = { kind: 'openrouter', key };
  saveConnection(connection, remember);
  return connection;
}
