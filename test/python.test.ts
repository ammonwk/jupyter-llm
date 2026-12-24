import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';
import { readPython, renameReads } from '../src/engine/python.ts';

const names = (source: string) => {
  const { reads, makes } = readPython(source);
  return { reads: [...reads.keys()].sort(), makes: [...makes].sort() };
};
const check = (source: string, reads: string, makes: string) => {
  const list = (text: string) => text.split(' ').filter(Boolean).sort();
  assert.deepEqual(names(source), { reads: list(reads), makes: list(makes) }, source);
};

test('reads what a cell needs and makes', () => {
  check('x = x + 1', 'x', 'x');
  check('x = 1\nx += 1', '', 'x');
  check('rows.append(1)', 'rows', 'rows');
  check('df["n"] = df.a + 1', 'df', 'df');
  check('for r in rows:\n  y = r * k\n  last = y', 'rows k', 'r y last');
  check('if a:\n  x = 1\nx', 'a x', 'x');
  check('if a:\n  x = 1\nelse:\n  x = 2\nx', 'a', 'x');
  check('def f(a, b=c):\n  d = a + e\n  return d + g\ng = 1', 'c e', 'f g');
  check('total = sum(x * tax for x in prices)', 'sum tax prices', 'total');
  check('f(x, key=value)', 'f x value', '');
  check('_scratch = 1\nout = _scratch', '', 'out');
  check('f"{name} {rows[k]:>{width}}"', 'name rows k width', '');
  check('import numpy as np, os.path\nfrom a import b as c', '', 'np os c');
});

test('renames only the one from above', () => {
  assert.equal(renameReads('x = x + 1\nprint(x)', 'x', 'mood'), 'x = mood + 1\nprint(x)');
  assert.equal(renameReads('def f(mood):\n  return mood\nf(mood)', 'mood', 'm'), 'def f(mood):\n  return mood\nf(m)');
});

test('agrees with Python itself about the standard library', () => {
  const cells = JSON.parse(
    execFileSync('python3', [join(import.meta.dirname, 'names.py')], { encoding: 'utf8', maxBuffer: 1 << 28 }),
  ) as { source: string; reads: string[]; makes: string[] }[];
  const minus = (a: string[], b: string[]) => a.filter((name) => !b.includes(name)).join(' ');
  const wrong = cells.flatMap(({ source, ...theirs }) => {
    const ours = names(source);
    if (JSON.stringify(ours) === JSON.stringify(theirs)) return [];
    return `reads +[${minus(ours.reads, theirs.reads)}] -[${minus(theirs.reads, ours.reads)}] makes +[${minus(ours.makes, theirs.makes)}] -[${minus(theirs.makes, ours.makes)}] in ${source.length} characters: ${JSON.stringify(source.slice(0, 90))}`;
  });
  console.log(`${cells.length} cells compared, ${wrong.length} differ`);
  assert.ok(cells.length > 1000);
  assert.deepEqual(wrong.slice(0, 40), []);
});
