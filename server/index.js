// Serves the built app, and answers a few prompts for people who haven't connected a model of their own.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const { PORT = 6050, OPENROUTER_API_KEY, UPSTREAM = 'https://openrouter.ai/api/v1/chat/completions' } = process.env;
const DIST = join(import.meta.dirname, process.env.DIST ?? '../dist');

/** The small ones only. The same four as FREE in src/engine/models.ts. */
const MODELS = ['anthropic/claude-haiku-5.5', 'openai/gpt-6-luna', 'deepseek/deepseek-v4.1-flash-1214', 'qwen/qwen4-35b-a3b'];
const LONGEST = 12_000;
const HOMES = /^https?:\/\/(satellyte\.ammonkunzler\.com|localhost(:\d+)?|127\.0\.0\.1(:\d+)?)$/;

/** Counts since the last time the window started over. The key has its own hard limit behind this. */
function limit(most, minutes) {
  const counts = new Map();
  setInterval(() => counts.clear(), minutes * 60_000).unref();
  return (who) => {
    counts.set(who, (counts.get(who) ?? 0) + 1);
    return counts.get(who) > most;
  };
}
const tooManySoon = limit(150, 10);
const tooManyToday = limit(500, 24 * 60);
const everyoneToday = limit(3000, 24 * 60);

const say = (response, status, error) => {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({ error }));
};

async function read(request, most) {
  const parts = [];
  let size = 0;
  for await (const part of request) {
    if ((size += part.length) > most) return null;
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString());
  } catch {
    return null;
  }
}

async function answer(request, response) {
  if (request.method !== 'POST' || !HOMES.test(request.headers.origin ?? '')) return say(response, 403, 'These answers are only for Satellyte.');
  if (!OPENROUTER_API_KEY) return say(response, 503, 'There are no free answers right now. Connect a model to keep going.');
  const who = request.headers['x-forwarded-for']?.split(',').at(-1).trim() ?? request.socket.remoteAddress;
  if (tooManySoon(who) || tooManyToday(who) || everyoneToday('')) return say(response, 429, 'That’s all the free answers for now. Connect a model to keep going.');

  const asked = await read(request, 60_000);
  const content = asked?.messages?.[0]?.content;
  if (typeof content !== 'string' || !content.trim()) return say(response, 400, 'There’s no prompt in there.');
  if (content.length > LONGEST) return say(response, 400, 'That’s too long for a free answer. Connect a model to send it.');
  if (!MODELS.includes(asked.model)) return say(response, 400, 'That model isn’t one of the free ones. Connect one to use it.');
  const schema = asked.response_format?.json_schema?.schema;

  const leaving = new AbortController();
  response.on('close', () => leaving.abort());
  // Written out again from scratch, so nothing gets through but the prompt and the shape of its answer.
  const upstream = await fetch(UPSTREAM, {
    method: 'POST',
    signal: leaving.signal,
    headers: { Authorization: `Bearer ${OPENROUTER_API_KEY}`, 'Content-Type': 'application/json', 'X-Title': 'Satellyte' },
    body: JSON.stringify({
      model: asked.model,
      stream: true,
      max_tokens: 1500,
      reasoning: { enabled: false },
      messages: [{ role: 'user', content }],
      ...(schema && typeof schema === 'object' && {
        response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } },
        provider: { require_parameters: true },
      }),
    }),
  });
  if (!upstream.ok) {
    console.error(new Date().toISOString(), upstream.status, (await upstream.text()).slice(0, 300));
    // 402 and 403 are the key running into its limit.
    const out = [401, 402, 403].includes(upstream.status);
    return say(response, out ? 429 : 502, out ? 'The free answers have run out. Connect a model to keep going.' : 'The model had a problem with that. Try again.');
  }
  response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
  for await (const part of upstream.body) response.write(part);
  response.end();
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ipynb': 'application/json', '.txt': 'text/plain; charset=utf-8' };

const PAGE = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  // Nothing from anywhere else, or an answer with a picture in it could send your notebook out in the address.
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "worker-src 'self'",
  "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self' https://ammonkunzler.com https://www.ammonkunzler.com http://localhost:*",
].join('; ');
/** Python lives in the worker. It needs to compile things, and to fetch packages and whatever a cell asks for. */
const WORKER = "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; connect-src 'self' https:";

function file(request, response) {
  const { pathname } = new URL(request.url, 'http://x');
  let path;
  try {
    path = join(DIST, normalize(decodeURIComponent(pathname)));
  } catch {
    return say(response, 400, 'That address doesn’t make sense.');
  }
  if (!path.startsWith(DIST)) return say(response, 404, 'Not here.');
  const found = existsSync(path) && statSync(path).isFile();
  if (!found && extname(path)) return say(response, 404, 'Not here.');
  if (!found) path = join(DIST, 'index.html');
  response.writeHead(200, {
    'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream',
    'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'Content-Security-Policy': /\/assets\/kernel\.worker/.test(pathname) ? WORKER : PAGE,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=31536000',
  });
  if (request.method === 'HEAD') return response.end();
  createReadStream(path).pipe(response);
}

createServer((request, response) => {
  const work = request.url === '/api/ask' ? answer(request, response) : file(request, response);
  Promise.resolve(work).catch((error) => {
    if (error.name === 'AbortError') return;
    console.error(error);
    if (response.headersSent) response.end();
    else say(response, 500, 'Something went wrong on our side.');
  });
}).listen(PORT, () => console.log(`Satellyte on ${PORT}`));
