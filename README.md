# Satellyte

A notebook where some of the cells are prompts and the rest are Python, and each one can use what the others made.

It's at [satellyte.ammonkunzler.com](https://satellyte.ammonkunzler.com). There's nothing to sign up for. Python runs in your browser, notebooks stay in your browser, and it saves to a normal `.ipynb` that runs in Jupyter without any of this.

```
npm install
npm run dev
```

For the free answers to work locally, `OPENROUTER_API_KEY=... npm start` in another terminal. Or connect your own model in the app and skip that.

## How it works

**Every cell makes something with a name.** Python cells make whatever they assign, and a prompt makes its answer. A prompt uses a name with `{{name}}`, `{{name.field}}` or `{{name[0]}}`, and Python just uses it.

**It knows what depends on what.** `src/engine/python.ts` reads each Python cell and works out what it needs and what it leaves behind, without running it. When something changes, only what depended on it goes out of date, and if a cell runs again and gets the same value, nothing below it has to.

**Nothing gets asked twice.** An answer is kept under a hash of exactly what got sent. Add a row to a list and only that row gets asked. Change a prompt back to what it was and its answers come back too.

**Running a cell twice does the same thing twice.** Each Python cell gets copies of what it uses, and the same random numbers. `rows.append(x)` changes this cell's copy, and that's the one the cells below it get.

**Prompts can be tested.** Go through a list, ask for the answer in fields, say when it's right in one line of Python, and compare a few versions or models side by side.

## Where things are

| | |
| --- | --- |
| `src/engine` | Everything that isn't the page. `graph.ts` says how each cell stands, `runner.ts` runs them, `refs.ts` and `fields.ts` read prompts, `ipynb.ts` and `link.ts` save them. |
| `src/engine/ask.py` | What goes in the first cell of a downloaded notebook, so its prompts work in plain Jupyter. |
| `src/kernel` | Python, in a worker. `runtime.py` is the inside of it. |
| `src/state` | What's open, what's saved, and signing in to OpenRouter. |
| `src/ui` | The page. |
| `src/examples` | The notebooks it comes with. Edit `cells.ts`, then `OPENROUTER_API_KEY=... npm run examples` runs them for real and saves the answers. |
| `server` | Serves the app and the free answers. It never sees anything from somebody who connected their own model. |

## Tests

`npm test` runs the engine against real Python, compares the dependency reader with Python's own parser over the standard library, and runs a downloaded notebook in real Jupyter. It needs `python3` and [uv](https://docs.astral.sh/uv/).

`npm run test:browser` clicks through the built app in Chrome with a stand-in for the model.

## On another page

`https://satellyte.ammonkunzler.com/?embed=triage` is just the cells of one notebook. It posts `{ satellyte: height }` to the page around it, and takes `{ theme: 'day' | 'night' }` back.

## Keys

The ones from Jupyter. <kbd>Shift</kbd>+<kbd>Enter</kbd> runs a cell and goes to the next, <kbd>Ctrl</kbd>+<kbd>Enter</kbd> runs it and stays. After <kbd>Esc</kbd>: <kbd>a</kbd> and <kbd>b</kbd> add a cell above and below, <kbd>p</kbd>, <kbd>y</kbd> and <kbd>m</kbd> turn it into a prompt, Python or text, <kbd>d</kbd> <kbd>d</kbd> deletes it, <kbd>z</kbd> undoes that, and <kbd>Shift</kbd>+<kbd>J</kbd> or <kbd>K</kbd> moves it.

---

Copyright © Ammon Kunzler. The font is [Recursive](https://www.recursive.design), under the Open Font License.
