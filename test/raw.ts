import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

/** Lets Node import `file?raw` as a string, the way Vite does. */
registerHooks({
  load: (url, context, next) =>
    url.endsWith('?raw') ? { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(readFileSync(new URL(url), 'utf8'))}` } : next(url, context),
});
