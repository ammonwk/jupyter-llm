// The built app in a real Chrome, with the real server and real Python, and a stand-in for the model.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { after, describe, test } from 'node:test';
import { chromium, type Page } from 'playwright-core';

const asked: string[] = [];
/** Sends flats and chains to the front desk, and otherwise says back what it was asked. */
const model = createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const { messages, response_format } = JSON.parse(body);
  const content: string = messages[0].content;
  asked.push(content);
  await new Promise((done) => setTimeout(done, 60));
  const text = response_format ? JSON.stringify({ who: /flat|chain|price|hours/.test(content.split('\n').at(-1)!) ? 'front desk' : 'mechanic', urgent: /flat/.test(content.split('\n').at(-1)!) }) : `You said: ${content.split('\n').at(-1)}`;
  response.setHeader('Content-Type', 'text/event-stream');
  for (const part of text.match(/.{1,12}/gs)!) response.write(`data: ${JSON.stringify({ choices: [{ delta: { content: part } }] })}\n\n`);
  response.end(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { cost: 0.0001, completion_tokens: 9 } })}\n\ndata: [DONE]\n\n`);
}).listen(0);
const upstream = `http://localhost:${(model.address() as { port: number }).port}`;
const PORT = 6070 + Math.floor(Math.random() * 900);
const HOME = `http://localhost:${PORT}/`;
const server = spawn('node', ['server/index.js'], { env: { ...process.env, PORT: String(PORT), OPENROUTER_API_KEY: 'x', UPSTREAM: upstream }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ready) => server.stdout.once('data', ready));
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome' });
after(async () => {
  await browser.close();
  server.kill();
  model.close();
});

async function visit(address = '', options: Parameters<typeof browser.newContext>[0] = {}) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'], ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(HOME + address);
  await page.waitForSelector('.cell');
  const cell = (id: string) => page.locator(`#cell-${id}`);
  return {
    page,
    cell,
    errors,
    status: () => page.locator('.cell').evaluateAll((cells) => Object.fromEntries(cells.map((one) => [one.id.slice(5), (one as HTMLElement).dataset.status]))),
    settled: () => page.waitForFunction(() => !document.querySelector('[data-doing=true]') && !document.querySelector('.run[aria-label=Stop]')),
    async write(id: string, text: string) {
      await cell(id).locator('.cm-content').first().click();
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.insertText(text);
    },
  };
}
const newNotebook = async (page: Page) => {
  await page.getByRole('button', { name: 'Notebooks' }).click();
  await page.getByRole('button', { name: 'New notebook' }).click();
};
const FRESH = { about: 'fresh', texts: 'fresh', routes: 'fresh', waiting: 'fresh', replies: 'fresh' };

describe('in the browser', { concurrency: 6 }, () => {
  test('opens with everything already answered', async () => {
    const { status, page, errors } = await visit();
    assert.deepEqual(await status(), FRESH);
    assert.equal(await page.getByRole('button', { name: 'All up to date' }).isDisabled(), true);
    assert.equal(await page.locator('.wire').count(), 4);
    assert.deepEqual(errors, []);
  });

  test('running a prompt brings the Python below it along, and undoing the change costs nothing', async () => {
    const { status, cell, page, settled, errors } = await visit();
    await cell('routes').locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+Home');
    await page.keyboard.insertText('Think about it (one). ');
    assert.deepEqual(await status(), { ...FRESH, routes: 'stale', waiting: 'stale', replies: 'stale' });
    await page.keyboard.press('ControlOrMeta+Enter');
    await page.waitForFunction(() => document.querySelector<HTMLElement>('#cell-waiting')!.dataset.status === 'fresh');
    await settled();
    assert.equal(asked.filter((content) => content.startsWith('Think about it (one)')).length, 8);
    assert.match(await cell('routes').locator('.under').innerText(), /8 answers for \$0\.0008, \d of 8 right/);
    const before = asked.length;
    await cell('routes').locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+Home');
    for (let i = 0; i < 'Think about it (one). '.length; i++) await page.keyboard.press('Delete');
    await page.waitForFunction(() => ['routes', 'waiting'].every((id) => document.querySelector<HTMLElement>(`#cell-${id}`)!.dataset.status === 'fresh'));
    assert.match(await cell('routes').locator('.under').innerText(), /7 of 8 right/);
    assert.deepEqual(asked.slice(before).filter((content) => content.includes('The mechanic answers about bikes')), []);
    assert.deepEqual(errors, []);
  });

  test('switching versions uses what they already said', async () => {
    const { cell, status } = await visit();
    await cell('routes').getByRole('tab').first().click();
    assert.equal((await status()).routes, 'fresh');
    await cell('routes').getByRole('button', { name: 'Side by side' }).click();
    assert.match(await cell('routes').locator('.compare thead').innerText(), /6 of 8[\s\S]*7 of 8/);
  });

  test('a notebook from nothing, with a list, a mistake and a fix', async () => {
    const { page, cell, settled, errors } = await visit();
    await newNotebook(page);
    const ids = () => page.locator('.cell').evaluateAll((cells) => cells.map((one) => one.id.slice(5)));
    const [first] = await ids();
    await page.locator('.add-last .add-python').click();
    const [, second] = await ids();
    await cell(first).getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Move down' }).click();
    assert.deepEqual(await ids(), [second, first]);

    await cell(second).locator('.cm-content').click();
    await page.keyboard.insertText('towns = ["Provo", "Moab"]\ntowns[5]');
    await page.keyboard.press('ControlOrMeta+Enter');
    await cell(second).locator('.error').waitFor();
    assert.match(await cell(second).locator('.error').innerText(), /IndexError[\s\S]*Line 2/);
    assert.equal(await cell(second).locator('.bad-line').innerText(), 'towns[5]');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.insertText('towns = ["Provo", "Moab"]');
    await page.keyboard.press('ControlOrMeta+Enter');
    await settled();

    await cell(first).locator('.cm-content').click();
    await page.keyboard.insertText('Say {{town}}');
    await cell(first).getByRole('button', { name: 'Go through towns one town at a time' }).click();
    await cell(first).getByRole('button', { name: 'Run' }).click();
    await settled();
    assert.match(await cell(first).locator('.grid').innerText(), /Provo\s+You said: Say Provo[\s\S]*Moab\s+You said: Say Moab/);
    assert.deepEqual(errors, []);
  });

  test('renaming a prompt renames it everywhere', async () => {
    const { cell, page } = await visit();
    await cell('routes').getByRole('textbox', { name: 'What to call the answer' }).fill('desks');
    await page.keyboard.press('Enter');
    assert.match(await cell('waiting').locator('.cm-content').innerText(), /zip\(texts, desks\)/);
  });

  test('deleting can be undone, with the keys from Jupyter', async () => {
    const { page, cell, status } = await visit();
    await cell('waiting').locator('.cm-content').click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('d');
    await page.keyboard.press('d');
    assert.equal('waiting' in (await status()), false);
    await page.keyboard.press('z');
    assert.deepEqual(await status(), FRESH);
  });

  test('comes back the same from a file, a link and a reload', async () => {
    const { page, cell, status } = await visit();
    await page.getByRole('textbox', { name: 'Title' }).fill('My shop');
    await page.waitForTimeout(900);
    await page.reload();
    await page.waitForSelector('.cell');
    assert.equal(await page.getByRole('textbox', { name: 'Title' }).inputValue(), 'My shop');

    await page.getByRole('button', { name: 'Share' }).click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download/ }).click()]);
    assert.equal(download.suggestedFilename(), 'my-shop.ipynb');
    const file = JSON.parse(readFileSync(await download.path(), 'utf8'));
    assert.match(file.cells.map((one: { source: string[] }) => one.source.join('')).join('\n'), /routes = ask_each\(texts, "text", """/);
    await page.getByRole('button', { name: 'Notebooks' }).click();
    await page.locator('input[type=file]').setInputFiles({ name: 'x.ipynb', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await cell('routes').waitFor();
    assert.deepEqual(await status(), FRESH);

    await page.getByRole('button', { name: 'Share' }).click();
    await page.getByRole('button', { name: /Copy a link/ }).click();
    await page.getByText('Copied').waitFor();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    await page.evaluate((hash) => (location.hash = hash), '#telephone');
    await cell('swahili').waitFor();
    await page.evaluate((hash) => (location.hash = hash), new URL(link).hash);
    await cell('routes').waitFor();
    const other = await visit(link.slice(HOME.length));
    assert.equal(await other.page.getByRole('textbox', { name: 'Title' }).inputValue(), 'My shop');
    assert.deepEqual(await other.status(), FRESH);
  });

  test('Python can be stopped, and it finds everything again afterwards', async () => {
    const { cell, page, write, settled, status } = await visit();
    await write('waiting', 'while True:\n    pass');
    await page.keyboard.press('ControlOrMeta+Enter');
    await cell('waiting').getByText('Running').waitFor();
    await page.waitForTimeout(3500);
    await cell('waiting').getByRole('button', { name: 'Stop' }).click();
    await write('waiting', 'waiting = [{"said": text["said"], "who": "mechanic"} for text in texts[:1]]');
    await page.keyboard.press('ControlOrMeta+Enter');
    await page.waitForFunction(() => document.querySelector<HTMLElement>('#cell-waiting')!.dataset.status === 'fresh');
    await settled();
    assert.equal((await status()).texts, 'fresh');
  });

  test('a cell can’t read the other notebooks or the key', async () => {
    const { cell, page, write } = await visit();
    await page.evaluate(() => sessionStorage.setItem('satellyte.connection', 'secret'));
    await write('waiting', 'import js\n[hasattr(js, name) and getattr(js, name) is not None for name in ["indexedDB", "caches", "localStorage", "sessionStorage", "document"]]');
    await page.keyboard.press('ControlOrMeta+Enter');
    await cell('waiting').locator('.value').waitFor();
    assert.equal(await cell('waiting').locator('.value').innerText(), '[False, False, False, False, False]');
  });

  test('asks to connect for a model that isn’t free', async () => {
    const { cell, page } = await visit();
    await cell('routes').getByRole('button', { name: 'Change the model' }).click();
    await cell('routes').getByRole('checkbox', { name: 'Let it think first' }).check();
    await page.keyboard.press('Escape');
    const before = asked.length;
    await cell('routes').getByRole('button', { name: 'Run', exact: true }).click();
    await page.getByRole('dialog').getByText('Thinking first isn’t part of the free answers.').waitFor();
    assert.ok(asked.length === before || asked.slice(before).every((content) => !content.includes('gravel')));
  });

  test('fits on a phone', async () => {
    const { page } = await visit('', { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  });

  test('as a figure, one run does everything below', async () => {
    const { page, cell, errors } = await visit('?embed=triage');
    assert.equal(await page.locator('.bar').count(), 0);
    await cell('texts').locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.insertText('texts = ["got a flat again (fig)"]');
    await page.keyboard.press('ControlOrMeta+Enter');
    await cell('reply').getByText('You said: ]').waitFor();
    assert.ok(asked.some((content) => /friendly sentence[\s\S]*"got a flat again \(fig\)"/.test(content)));
    assert.deepEqual(errors, []);
  });
});
