import './raw.ts';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import type { Notebook, PromptCell } from '../src/engine/types.ts';

const { fromIpynb, toIpynb, promptSource } = await import('../src/engine/ipynb.ts');
const { fromLink, toLink } = await import('../src/engine/link.ts');

const sorting: PromptCell = {
  id: 'sort',
  kind: 'prompt',
  name: 'sorted_texts',
  each: { item: 'text', list: 'texts' },
  versions: [{ id: 'a', source: 'We’re "{{shop["name"]}}". Who takes this?\n{{text.text}}\n"""ok""" \\n', model: 'some/model', think: false, fields: 'who: mechanic | front desk\nstars: 1 to 5\ntags: list' }],
  chosen: 'a',
  check: 'answer.who == text.want',
};
const NOTEBOOK: Notebook = {
  id: 'x',
  title: 'Shop',
  cells: [
    { id: 'about', kind: 'text', source: '# Shop\n\nSome words.' },
    { id: 'texts', kind: 'python', source: 'shop = {"name": "Spoke"}\ntexts = [{"text": "chain"}, {"text": "hours"}]\ntexts' },
    sorting,
    { id: 'reply', kind: 'prompt', name: 'reply', each: null, versions: [{ id: 'a', source: 'Sum up {{sorted_texts}}', model: 'some/model', think: true, fields: '' }], chosen: 'a', check: '' },
    { id: 'end', kind: 'python', source: 'print(len(sorted_texts), sorted_texts[0]["who"], reply)' },
  ],
  results: { texts: { fingerprint: 'f', used: {}, makes: {}, outputs: [{ kind: 'print', text: 'a\nb' }], touched: [], asked: [], failed: false, ms: 1, at: 1 } },
  answers: { k: { text: 'hi', model: 'some/model', cost: 0, tokens: 1, ms: 1, at: 1 } },
  scores: {},
  edited: 1,
};
const same = ({ title, cells, results, answers, scores }: Notebook) => ({ title, cells, results, answers, scores });

test('comes back from a file just as it was', () => {
  const file = JSON.parse(JSON.stringify(toIpynb(NOTEBOOK)));
  assert.deepEqual(same(fromIpynb(file)), same(NOTEBOOK));
});

test('comes back from a link just as it was', async () => {
  const link = await toLink(NOTEBOOK, 'https://example.com/');
  assert.deepEqual(same((await fromLink(link))!), same(NOTEBOOK));
  assert.equal(await fromLink('https://example.com/'), null);
});

test('a prompt edited in Jupyter comes back as the Python it became', () => {
  const file = toIpynb(NOTEBOOK);
  file.cells[3].source = 'sorted_texts = []';
  assert.deepEqual(fromIpynb(file).cells[2], { id: 'sort', kind: 'python', source: 'sorted_texts = []' });
});

test('opens a notebook from somewhere else', () => {
  const file = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {},
    cells: [
      { cell_type: 'markdown' as const, metadata: {}, source: ['# Hi\n', 'there'] },
      { cell_type: 'code' as const, metadata: {}, source: ['%matplotlib inline\n', '!pip install x\n', 'a = 5 % 2\n', 'a'], outputs: [{ output_type: 'execute_result' as const, data: { 'text/html': '<b>1</b>', 'text/plain': ['1'] }, metadata: {}, execution_count: 1 }] },
    ],
  };
  const { cells, results, title } = fromIpynb(file, 'theirs');
  assert.equal(title, 'theirs');
  assert.deepEqual(cells.map((cell) => 'source' in cell && cell.source), ['# Hi\nthere', '# %matplotlib inline\n# !pip install x\na = 5 % 2\na']);
  assert.deepEqual(results[cells[1].id].outputs, [{ kind: 'value', text: '1' }]);
  assert.throws(() => fromIpynb({} as never), /isn’t a notebook/);
});

test('writes prompts as Python you’d want to read', () => {
  assert.equal(promptSource(NOTEBOOK.cells[3] as PromptCell), 'reply = ask("Sum up {{sorted_texts}}", model="some/model", think=True, sorted_texts=sorted_texts)\nreply');
  assert.match(promptSource(sorting), /^sorted_texts = ask_each\(texts, "text", """\n/);
  assert.match(promptSource(sorting), /fields=\{"who": \("mechanic", "front desk"\), "stars": range\(1, 6\), "tags": \[str\]\}/);
});

test('runs in plain Jupyter and asks the same things', { timeout: 90_000 }, async () => {
  const asked: { messages: { content: string }[]; response_format?: { json_schema: { schema: object } } }[] = [];
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const question = JSON.parse(body);
    asked.push(question);
    const content = question.response_format ? JSON.stringify({ who: 'mechanic', stars: 5, tags: [] }) : 'All mechanics.';
    response.setHeader('Content-Type', 'application/json').end(JSON.stringify({ choices: [{ message: { content } }] }));
  }).listen(0);
  const { port } = server.address() as { port: number };
  const folder = mkdtempSync(join(tmpdir(), 'satellyte-'));
  const [from, to] = [join(folder, 'in.ipynb'), join(folder, 'out.ipynb')];
  writeFileSync(from, JSON.stringify(toIpynb(NOTEBOOK)));
  const run = `import nbformat, nbclient; nb = nbformat.read(${JSON.stringify(from)}, 4); nbformat.validate(nb); nbclient.NotebookClient(nb, kernel_name="python3").execute(); nbformat.write(nb, ${JSON.stringify(to)})`;
  await promisify(execFile)('uv', ['run', '--no-project', '--with', 'nbclient,ipykernel', 'python', '-c', run], {
    cwd: folder,
    env: { ...process.env, OPENROUTER_API_KEY: 'x', OPENROUTER_URL: `http://localhost:${port}` },
  });
  server.close();

  const done = JSON.parse(readFileSync(to, 'utf8'));
  assert.equal(done.cells.at(-1).outputs[0].text.join?.('') ?? done.cells.at(-1).outputs[0].text, '2 mechanic All mechanics.\n');
  const { questionsFor } = await import('../src/engine/graph.ts');
  const list = [{ text: 'chain' }, { text: 'hours' }];
  const value = (json: never) => ({ cell: '', fresh: true, value: { hash: '', type: '', json } });
  const ours = questionsFor(sorting, sorting.versions[0], new Map([['texts', value(list as never)], ['shop', value({ name: 'Spoke' } as never)]]));
  const theirs = asked.filter((question) => question.response_format);
  assert.deepEqual(theirs.map(({ messages }) => messages[0].content).sort(), ours.map(({ content }) => content).sort());
  assert.deepEqual(theirs[0].response_format!.json_schema.schema, ours[0].schema);
});
