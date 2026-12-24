import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadPyodide } from 'pyodide';
import type { Output } from '../src/engine/types.ts';
import { type Input, startSession } from '../src/kernel/session.ts';

const pyodide = await loadPyodide({ packageBaseUrl: 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/', packageCacheDir: 'node_modules/.cache/pyodide' });
const session = startSession(pyodide, readFileSync(new URL('../src/kernel/runtime.py', import.meta.url), 'utf8'), () => {});

async function run(cell: string, source: string, inputs: Input[] = [], fingerprint = source) {
  const outputs: Output[] = [];
  const ran = await session.run(cell, fingerprint, source, inputs, (output) => outputs.push(output));
  return { ...ran, outputs, json: Object.fromEntries(Object.entries(ran.makes).map(([name, made]) => [name, made.json])) };
}

test('keeps the names a cell makes, as real Python and as data', async () => {
  const { json, makes } = await run('a', 'rows = [{"n": 1}, {"n": 2}]\ndouble = lambda n: n * 2\n_hidden = 1\npair = (1, 2.5)');
  assert.deepEqual(json, { rows: [{ n: 1 }, { n: 2 }], double: undefined, pair: [1, 2.5] });
  assert.equal(makes.double.type, 'function');
  const next = await run('b', '[double(row["n"]) for row in rows]', [['rows', 'a', null], ['double', 'a', null]]);
  assert.deepEqual(next.outputs, [{ kind: 'value', text: '[2, 4]' }]);
  assert.deepEqual(next.json, {});
});

test('running a cell twice does the same thing twice', async () => {
  await run('a', 'rows = [1, 2]');
  const append = () => run('b', 'rows.append(3)\nimport random\nluck = random.random()', [['rows', 'a', null]]);
  const [first, second] = [await append(), await append()];
  assert.deepEqual(first.json.rows, [1, 2, 3]);
  assert.deepEqual(second.json, first.json);
  assert.deepEqual(first.touched, ['rows']);
  assert.deepEqual((await run('c', 'n = len(rows)', [['rows', 'a', null]])).json, { n: 2 });
  assert.deepEqual((await run('c', 'n = len(rows)', [['rows', 'b', null]])).json, { n: 3 });
});

test('notices a change made through another name', async () => {
  await run('a', 'rows = [{"text": "hey"}]');
  const { json, touched } = await run('b', 'for row in rows:\n    row["size"] = len(row["text"])', [['rows', 'a', null]]);
  assert.deepEqual(touched, ['rows']);
  assert.deepEqual(json.rows, [{ text: 'hey', size: 3 }]);
  assert.deepEqual((await run('c', 'sum(len(r) for r in rows)', [['rows', 'a', null]])).touched, []);
});

test('takes answers as data', async () => {
  const { json } = await run('a', 'mood = answer["mood"].upper()', [['answer', null, { mood: 'it\'s "fine" \\ ok' }]]);
  assert.deepEqual(json, { mood: 'IT\'S "FINE" \\ OK' });
});

test('shows prints in order, tables for rows, and text as text', async () => {
  const { outputs } = await run('a', 'print("one")\nprint("two", end="")\ndisplay([{"a": 1, "b": [1]}, {"a": 2}])\n"line\\nline"');
  assert.deepEqual(outputs, [
    { kind: 'print', text: 'one\n' },
    { kind: 'print', text: 'two' },
    { kind: 'table', table: { columns: ['a', 'b'], rows: [[1, '[1]'], [2, null]], total: 2 } },
    { kind: 'value', text: 'line\nline' },
  ]);
});

test('says which line went wrong', async () => {
  const wrong = await run('a', 'x = 1\nd = {}\nd["mood"]');
  assert.equal(wrong.failed, true);
  assert.deepEqual(wrong.outputs, [{ kind: 'error', name: 'KeyError', message: "'mood'", line: 3 }]);
  assert.deepEqual((await run('a', 'x = 1\nif x\n  y')).outputs, [{ kind: 'error', name: 'SyntaxError', message: "expected ':'", line: 2 }]);
  await run('f', 'def half(n):\n    return 1 / n');
  assert.deepEqual((await run('a', '\nhalf(0)', [['half', 'f', null]])).outputs, [{ kind: 'error', name: 'ZeroDivisionError', message: 'division by zero', line: 2 }]);
});

test('scores answers with a line of Python', () => {
  const rows: [never, never][] = [[{ mood: 'happy' }, { want: 'happy' }], [{ mood: 'sad' }, { want: 'happy' }]] as never;
  assert.deepEqual(session.check('answer.mood == review["want"]', [], rows, 'review'), { scores: [1, 0] });
  assert.deepEqual(session.check('len(answer["mood"]) / 10', [], rows, 'review'), { scores: [0.5, 0.3] });
  assert.match((session.check('answer.moo', [], rows, 'review') as { problem: string }).problem, /no moo, only mood/);
  assert.match((session.check('x = 1', [], rows, 'review') as { problem: string }).problem, /one line of Python/);
});

test('fetches packages, draws charts and shows data frames', { timeout: 60_000 }, async () => {
  const { outputs, makes, failed } = await run(
    'a',
    'import pandas as pd\nimport matplotlib.pyplot as plt\ndf = pd.DataFrame({"n": [1, 2], "at": pd.to_datetime(["2026-01-01", "2026-01-02"])})\ndisplay(df)\nplt.plot([1, 2])',
  );
  assert.equal(failed, false, JSON.stringify(outputs));
  assert.deepEqual(outputs.map(({ kind }) => kind), ['table', 'image']);
  assert.deepEqual(outputs[0], { kind: 'table', table: { columns: ['n', 'at'], rows: [[1, '2026-01-01T00:00:00'], [2, '2026-01-02T00:00:00']], total: 2 } });
  assert.equal(makes.df.text, 'n,at\n1,2026-01-01\n2,2026-01-02');
  assert.deepEqual((makes.df.json as { n: number }[]).map(({ n }) => n), [1, 2]);
  const more = await run('b', 'df["twice"] = df.n * 2\nlen(df)', [['df', 'a', null]]);
  assert.deepEqual(more.touched, ['df']);
  assert.deepEqual((await run('c', 'len(df.columns)', [['df', 'a', null]])).outputs, [{ kind: 'value', text: '2' }]);
});
