import assert from 'node:assert/strict';
import { test } from 'node:test';
import { look, settle } from '../src/engine/graph.ts';
import { AskError } from '../src/engine/models.ts';
import { checkOf, createRunner, pending } from '../src/engine/runner.ts';
import type { Cell, Notebook, PromptCell, Version } from '../src/engine/types.ts';
import { realPython } from './python.ts';

const python = (id: string, source: string): Cell => ({ id, kind: 'python', source });
const prompt = (id: string, name: string, source: string, more: Partial<PromptCell> & { fields?: string } = {}): PromptCell => {
  const { fields = '', ...rest } = more;
  const version: Version = { id: 'a', source, model: 'm', think: false, fields };
  return { id, kind: 'prompt', name, each: null, versions: [version], chosen: 'a', check: '', ...rest };
};

const SHOP = [
  python('texts', 'texts = [\n  {"text": "chain slips", "want": "mechanic"},\n  {"text": "open sunday?", "want": "desk"},\n]'),
  prompt('sort', 'sorted_texts', 'Who takes this? {{text.text}}', { each: { item: 'text', list: 'texts' }, fields: 'who: mechanic | desk', check: 'answer.who == text.want' }),
  python('count', 'mine = [t["text"] for t, s in zip(texts, sorted_texts) if s["who"] == "mechanic"]\nlen(mine)'),
  prompt('reply', 'reply', 'Write back about: {{mine}}'),
];

/** Answers like a model would, and remembers what it was asked. */
function setUp(cells: Cell[]) {
  let notebook: Notebook = { id: 'n', title: '', cells, results: {}, answers: {}, scores: {}, edited: 0 };
  const asked: string[] = [];
  const broken = new Set<string>();
  const { python, ran } = realPython();
  const connect: string[] = [];
  const set = (change: (notebook: Notebook) => Notebook) => {
    notebook = change(notebook);
    notebook = settle(notebook);
  };
  const runner = createRunner({
    get: () => notebook,
    set,
    python,
    onLive: () => {},
    onConnect: (why) => connect.push(why),
    pause: async () => {},
    async ask({ content, schema, model }) {
      asked.push(content);
      await new Promise((done) => setTimeout(done, 1));
      if ([...broken].some((word) => content.includes(word))) throw new AskError('No luck.');
      const text = schema ? JSON.stringify({ who: /chain|tire/.test(content) && model !== 'bad' ? 'mechanic' : 'desk' }) : `re: ${content}`;
      return { text, model, cost: 1, tokens: 1, ms: 1, at: 0 };
    },
  });
  const edit = (id: string, source: string) =>
    set((now) => ({
      ...now,
      cells: now.cells.map((cell) => (cell.id !== id ? cell : cell.kind === 'prompt' ? { ...cell, versions: [{ ...cell.versions[0], source }] } : { ...cell, source })),
    }));
  const status = () => Object.fromEntries([...look(notebook)].map(([id, { status }]) => [id, status]));
  const runAll = () => runner.run(pending(notebook, look(notebook)));
  return { runner, set, edit, status, runAll, asked, ran, broken, connect, get: () => notebook, value: (id: string, name: string) => notebook.results[id]?.makes[name]?.json };
}
const FRESH = { texts: 'fresh', sort: 'fresh', count: 'fresh', reply: 'fresh' };

test('runs everything in an order that works', async () => {
  const { runAll, status, asked, value } = setUp(SHOP);
  assert.deepEqual(status(), { texts: 'new', sort: 'new', count: 'new', reply: 'new' });
  await runAll();
  assert.deepEqual(status(), FRESH);
  assert.deepEqual(value('sort', 'sorted_texts'), [{ who: 'mechanic' }, { who: 'desk' }]);
  assert.equal(value('reply', 'reply'), 're: Write back about: [\n  "chain slips"\n]');
  assert.equal(asked.length, 3);
});

test('running one cell runs what it needs and nothing else', async () => {
  const { runner, status } = setUp(SHOP);
  await runner.run(['count']);
  assert.deepEqual(status(), { ...FRESH, reply: 'new' });
});

test('a new row only asks about the new row', async () => {
  const { runAll, edit, asked, status, get } = setUp(SHOP);
  await runAll();
  const { source } = get().cells[0] as { source: string };
  edit('texts', source.replace('\n]', '\n  {"text": "flat tire", "want": "mechanic"},\n]'));
  assert.deepEqual(status(), { texts: 'stale', sort: 'stale', count: 'stale', reply: 'stale' });
  await runAll();
  assert.deepEqual(status(), FRESH);
  assert.deepEqual(asked.slice(3), ['Who takes this? flat tire', 'Write back about: [\n  "chain slips",\n  "flat tire"\n]']);
});

test('changing a prompt back brings its answers back without asking', async () => {
  const { runAll, edit, asked, status } = setUp(SHOP);
  await runAll();
  edit('sort', 'Who should get this? {{text.text}}');
  assert.deepEqual(status(), { texts: 'fresh', sort: 'stale', count: 'stale', reply: 'stale' });
  await runAll();
  const before = asked.length;
  edit('sort', 'Who takes this? {{text.text}}');
  assert.deepEqual(status(), FRESH);
  assert.equal(asked.length, before);
});

test('nothing below goes stale over a value that came out the same', async () => {
  const { runner, runAll, edit, status, asked } = setUp(SHOP);
  await runAll();
  edit('count', `# only a comment\n${(SHOP[2] as { source: string }).source}`);
  assert.deepEqual(status(), { ...FRESH, count: 'stale', reply: 'stale' });
  await runner.run(['count']);
  assert.deepEqual(status(), FRESH);
  assert.equal(asked.length, 3);
});

test('Python keeps up by itself, and prompts wait', async () => {
  const { runner, runAll, edit, status, value } = setUp(SHOP);
  await runAll();
  edit('texts', 'texts = [{"text": "chain slips"}, {"text": "chain fell off"}]');
  await runner.run(['sort']);
  assert.deepEqual(status(), { ...FRESH, reply: 'stale' });
  assert.deepEqual(value('count', 'mine'), ['chain slips', 'chain fell off']);
});

test('one bad answer doesn’t lose the others', async () => {
  const { runner, runAll, broken, status, asked, get } = setUp(SHOP);
  broken.add('sunday');
  await runAll();
  assert.deepEqual(status(), { texts: 'fresh', sort: 'failed', count: 'new', reply: 'new' });
  assert.deepEqual(get().results.sort.outputs, [{ kind: 'error', name: '1 of 2 didn’t work', message: 'No luck.', line: null }]);
  broken.clear();
  await runner.run(['reply']);
  assert.deepEqual(status(), FRESH);
  assert.equal(asked.filter((content) => content.includes('chain slips') && content.startsWith('Who')).length, 1);
});

test('asks again when told to', async () => {
  const { runner, runAll, asked } = setUp(SHOP);
  await runAll();
  await runner.run(['reply']);
  assert.equal(asked.length, 3);
  await runner.run(['reply'], { anew: true });
  assert.equal(asked.length, 4);
});

test('gets everything back after Python is thrown away', async () => {
  const { runner, runAll, edit, python: _, ran, status, value } = { ...setUp(SHOP), python: null };
  await runAll();
  runner.stop();
  ran.length = 0;
  edit('count', 'mine = [texts[0]["text"], sorted_texts[1]["who"]]');
  await runner.run(['count']);
  assert.deepEqual(ran, ['texts', 'count']);
  assert.deepEqual(value('count', 'mine'), ['chain slips', 'desk']);
  assert.equal(status().count, 'fresh');
});

test('stopping leaves everything as it was', async () => {
  const { runner, status, runAll } = setUp(SHOP);
  const running = runner.run(['reply']);
  runner.stop();
  await running;
  assert.equal(status().reply, 'new');
  await runAll();
  assert.deepEqual(status(), FRESH);
});

test('scores every version, and only what changed', async () => {
  const cell = SHOP[1] as PromptCell;
  const versions = [cell.versions[0], { ...cell.versions[0], id: 'b', model: 'bad' }];
  const { runner, asked, get } = setUp([SHOP[0], { ...cell, versions }]);
  await runner.run(['sort'], { versions: true });
  assert.equal(asked.length, 4);
  const { key } = checkOf(get().cells[1] as PromptCell, look(get()).get('sort')!.scope);
  assert.deepEqual(Object.values(get().scores[key]).sort(), [0, 1, 1, 1]);
});

test('Python that only looks like it needs something from below still runs', async () => {
  const { runner, status } = setUp([python('a', 'for t in [1, 2]:\n  pass\nlast = t'), python('b', 't = 5\nlast')]);
  await runner.run(['a', 'b']);
  assert.deepEqual(status(), { a: 'fresh', b: 'fresh' });
});

test('changing a cell doesn’t matter to one that only uses its imports', async () => {
  const { runner, status, edit } = setUp([python('a', 'import math\nn = 1'), python('b', 'm = math.floor(2.5)')]);
  await runner.run(['b']);
  edit('a', 'import math\nn = 2');
  await runner.run(['a']);
  assert.deepEqual(status(), { a: 'fresh', b: 'fresh' });
});

test('says what’s wrong before running', () => {
  const problem = (...cells: Cell[]) => look({ id: '', title: '', cells, results: {}, answers: {}, scores: {}, edited: 0 }).get(cells[0].id)!.problem;
  assert.equal(problem(prompt('p', 'x', 'About {{nobody}}')), 'Nothing above is called nobody.');
  assert.match(problem(prompt('p', 'x', 'About {{rows}}'), python('a', 'rows = 1'))!, /further down/);
  assert.match(problem(prompt('p', 'x', 'About {{len(rows)}}'))!, /more than a name/);
  assert.match(problem(prompt('p', 'x', 'Hi', { fields: 'mood: happyish' }))!, /Not sure what “happyish” is/);
});
