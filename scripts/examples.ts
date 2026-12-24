// Runs the notebooks in src/examples/cells.ts for real and saves them with their answers.
// OPENROUTER_API_KEY=... npm run examples [name]
import { writeFileSync } from 'node:fs';
import { look, settle } from '../src/engine/graph.ts';
import { ask } from '../src/engine/models.ts';
import { checkOf, createRunner, pending, scoreKey } from '../src/engine/runner.ts';
import type { Notebook, PromptCell } from '../src/engine/types.ts';
import { WRITTEN } from '../src/examples/cells.ts';
import { questionsFor } from '../src/engine/graph.ts';
import { realPython } from '../test/python.ts';

const key = process.env.OPENROUTER_API_KEY;
if (!key) throw new Error('This needs OPENROUTER_API_KEY.');
const only = process.argv[2];

for (const [id, { title, cells }] of Object.entries(WRITTEN)) {
  if (only && id !== only) continue;
  let notebook: Notebook = { id, title, cells, results: {}, answers: {}, scores: {}, edited: 0 };
  const { python } = realPython();
  const runner = createRunner({
    get: () => notebook,
    set: (change) => (notebook = settle(change(notebook))),
    python,
    ask: (question, signal, onText) => ask(question, { kind: 'openrouter', key }, signal, onText),
    onLive: () => {},
    onConnect: (why) => console.log(why),
  });
  await runner.run(pending(notebook, look(notebook)));
  for (const cell of cells) if (cell.kind === 'prompt' && cell.versions.length > 1) await runner.run([cell.id], { versions: true });

  const looks = look(notebook);
  console.log(`\n== ${title}  $${Object.values(notebook.answers).reduce((sum, { cost }) => sum + cost, 0).toFixed(5)}`);
  for (const cell of cells) {
    const { status, problem, scope } = looks.get(cell.id)!;
    console.log(`${cell.id}: ${status} ${problem ?? ''} ${notebook.results[cell.id]?.ms ?? ''}ms`);
    for (const output of notebook.results[cell.id]?.outputs ?? []) console.log('  ', JSON.stringify(output).slice(0, 700));
    if (cell.kind !== 'prompt') continue;
    const { key: checkKey } = checkOf(cell as PromptCell, scope);
    for (const version of cell.versions) {
      const questions = questionsFor(cell, version, scope);
      const scores = questions.map((question) => notebook.scores[checkKey]?.[scoreKey(question)]);
      console.log(`   ${version.id}: ${scores.filter((score) => score === 1).length}/${questions.length}`);
      questions.forEach((question, i) => console.log(`      ${scores[i] ?? ' '} ${JSON.stringify(question.item)?.slice(0, 80)} -> ${notebook.answers[question.key]?.text.replace(/\s+/g, ' ').slice(0, 200)}`));
    }
  }
  writeFileSync(new URL(`../src/examples/${id}.json`, import.meta.url), `${JSON.stringify(notebook)}\n`);
}
