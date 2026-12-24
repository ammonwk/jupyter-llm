import type { Question } from './graph.ts';
import type { Answer } from './types.ts';

/** Who answers: us (a few small models, for a while), your own OpenRouter account, or anything that speaks the same API. */
export type Connection = { kind: 'free' } | { kind: 'openrouter'; key: string } | { kind: 'own'; url: string; key: string };

export type Model = { id: string; name: string; maker: string; input: number; output: number; thinking: 'never' | 'optional' | 'always' };

const OPENROUTER = 'https://openrouter.ai/api/v1';

/** The ones that are free here. Also what the picker opens on, and server/index.js won't take any others. */
export const FREE: Model[] = [
  { id: 'anthropic/claude-haiku-5.5', name: 'Claude Haiku 5.5', maker: 'Anthropic', input: 0.1, output: 0.5, thinking: 'optional' },
  { id: 'openai/gpt-6-luna', name: 'GPT-6 Luna', maker: 'OpenAI', input: 0.1, output: 0.5, thinking: 'optional' },
  { id: 'deepseek/deepseek-v4.1-flash-1214', name: 'DeepSeek V4.1 Flash', maker: 'DeepSeek', input: 0.02, output: 0.1, thinking: 'optional' },
  { id: 'qwen/qwen4-35b-a3b', name: 'Qwen4 35B', maker: 'Qwen', input: 0.02, output: 0.15, thinking: 'optional' },
];
export const isFree = ({ model, think }: { model: string; think: boolean }) => !think && FREE.some(({ id }) => id === model);

type Listed = {
  id: string;
  name: string;
  pricing: { prompt: string; completion: string };
  architecture: { output_modalities: string[] };
  reasoning?: { mandatory?: boolean };
};

let all: Promise<Model[]> | null = null;
/** Everything OpenRouter has. It doesn't need an account to ask. */
export function listModels(): Promise<Model[]> {
  all ??= fetch(`${OPENROUTER}/models`)
    .then((response) => response.json() as Promise<{ data: Listed[] }>)
    .then(({ data }) =>
      data
        .filter(({ id, architecture }) => architecture.output_modalities.join() === 'text' && !/:(batch|tee|extended)$/.test(id))
        .map(({ id, name, pricing, reasoning }): Model => {
          const [maker, title] = /^([^:]+):\s*(.+)$/.exec(name)?.slice(1) ?? ['', name];
          return {
            id,
            name: title,
            maker,
            input: Number(pricing.prompt) * 1e6,
            output: Number(pricing.completion) * 1e6,
            thinking: reasoning ? (reasoning.mandatory ? 'always' : 'optional') : 'never',
          };
        }),
    )
    .catch((error) => {
      all = null;
      throw error;
    });
  return all;
}

const known = new Map(FREE.map((model) => [model.id, model]));
export const nameOf = (id: string) => known.get(id)?.name ?? id.split('/').at(-1)!;
export const remember = (models: Model[]) => models.forEach((model) => known.set(model.id, model));

/** Thrown with a sentence for the person, and whether it's any use to try again. */
export class AskError extends Error {
  again: boolean;
  /** They'd have to connect a model to get any further. */
  connect: boolean;
  constructor(message: string, { again = false, connect = false } = {}) {
    super(message);
    this.again = again;
    this.connect = connect;
  }
}

type Body = { [key: string]: unknown };

export function bodyFor({ content, schema, model, think }: Question): Body {
  return {
    model,
    stream: true,
    max_tokens: think ? 16_000 : 4_000,
    messages: [{ role: 'user', content }],
    ...(known.get(model)?.thinking !== 'never' && { reasoning: think ? { enabled: true } : known.get(model)?.thinking === 'always' ? { effort: 'low' } : { enabled: false } }),
    ...(schema && {
      response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } },
      provider: { require_parameters: true },
    }),
  };
}

async function failure(response: Response, connection: Connection) {
  const said = await response
    .json()
    .then((json: { error?: { message?: string; metadata?: { raw?: string } } | string }) => (typeof json.error === 'string' ? json.error : json.error?.message))
    .catch(() => '');
  if (connection.kind === 'free') return new AskError(said || 'The free answers aren’t working right now.', { connect: true, again: response.status >= 500 });
  if (response.status === 401) return new AskError('That key didn’t work. Connect it again.', { connect: true });
  if (response.status === 402) return new AskError('Your OpenRouter account is out of credit.');
  if (response.status === 429) return new AskError('That’s more than the model will take at once. Try again in a minute.', { again: true });
  return new AskError(said || `The model’s server said ${response.status}.`, { again: response.status >= 500 });
}

type Chunk = {
  choices?: { delta?: { content?: string }; finish_reason?: string }[];
  usage?: { cost?: number; completion_tokens?: number };
  error?: { message: string };
};

async function* events(response: Response): AsyncGenerator<Chunk> {
  let rest = '';
  for await (const text of response.body!.pipeThrough(new TextDecoderStream())) {
    const lines = (rest + text).split('\n');
    rest = lines.pop()!;
    for (const line of lines) if (line.startsWith('data: {')) yield JSON.parse(line.slice(6)) as Chunk;
  }
}

/** Asks one question. `onText` gets everything so far, as it comes in. */
export async function ask(question: Question, connection: Connection, signal: AbortSignal, onText: (text: string) => void): Promise<Answer> {
  const body = bodyFor(question);
  const [url, key] =
    connection.kind === 'free' ? ['/api/ask', ''] : connection.kind === 'openrouter' ? [`${OPENROUTER}/chat/completions`, connection.key] : [`${connection.url.replace(/\/+$/, '')}/chat/completions`, connection.key];
  const send = () =>
    fetch(url, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', ...(key && { Authorization: `Bearer ${key}` }) }, body: JSON.stringify(body) }).catch((error: Error) => {
      if (signal.aborted) throw error;
      throw new AskError(connection.kind === 'own' ? `Couldn’t reach ${connection.url}. Is it running, and does it allow this page?` : 'Couldn’t reach the model. Are you online?', { again: true });
    });

  const began = performance.now();
  let response = await send();
  if (response.status === 400 && /mandatory/i.test(await response.clone().text())) {
    body.reasoning = { effort: 'low' };
    response = await send();
  }
  if (!response.ok) throw await failure(response, connection);

  let text = '';
  let usage: Chunk['usage'];
  let end = '';
  for await (const chunk of events(response)) {
    if (chunk.error) throw new AskError(chunk.error.message, { again: true });
    const choice = chunk.choices?.[0];
    if (choice?.delta?.content) onText((text += choice.delta.content));
    if (choice?.finish_reason) end = choice.finish_reason;
    if (chunk.usage) usage = chunk.usage;
  }
  if (end === 'length') throw new AskError('The answer was too long and got cut off. Ask for something shorter.');
  if (!text.trim()) throw new AskError('It came back empty.', { again: true });
  return { text, model: question.model, cost: usage?.cost ?? 0, tokens: usage?.completion_tokens ?? 0, ms: Math.round(performance.now() - began), at: Date.now() };
}
