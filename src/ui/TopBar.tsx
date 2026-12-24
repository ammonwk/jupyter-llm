import { useRef } from 'react';
import { EXAMPLES } from '../examples/index.ts';
import { pending } from '../engine/runner.ts';
import { copyLink, download, forget, openFile, openNew, openSaved, runChanged, startOver, stop, update, useStore } from '../state/store.ts';
import { Down, Mark, No, Play, Sky, Stop } from './icons.tsx';
import Menu from './Menu.tsx';

function toggleSky() {
  const root = document.documentElement;
  const next = root.dataset.theme === 'night' ? 'day' : 'night';
  root.dataset.theme = next;
  try {
    localStorage.setItem('sky', next);
  } catch {
    // Storage is blocked. The choice still holds for this visit.
  }
}

function Shelf({ close }: { close: () => void }) {
  const shelved = useStore((state) => state.shelved);
  const current = useStore((state) => state.notebook.id);
  const file = useRef<HTMLInputElement>(null);
  const mine = shelved.filter(({ id }) => !EXAMPLES.some((example) => example.id === id));
  const then = (work: () => void) => () => {
    close();
    work();
  };
  return (
    <>
      <button onClick={then(openNew)}>New notebook</button>
      <button onClick={() => file.current!.click()}>Open a file</button>
      <input ref={file} type="file" accept=".ipynb,application/json" hidden onChange={(event) => event.target.files?.[0] && (close(), void openFile(event.target.files[0]))} />
      {mine.length > 0 && <h2>Yours</h2>}
      {mine.map(({ id, title }) => (
        <div className="shelf-row" key={id}>
          <button aria-current={id === current} onClick={then(() => void openSaved(id))}>{title || 'Untitled'}</button>
          <button aria-label={`Delete ${title}`} title="Delete" onClick={() => void forget(id)}><No /></button>
        </div>
      ))}
      <h2>To look at</h2>
      {EXAMPLES.map(({ id, title }) => (
        <div className="shelf-row" key={id}>
          <button aria-current={id === current} onClick={then(() => void openSaved(id))}>{title}</button>
          {shelved.some((one) => one.id === id) && <button className="link" onClick={then(() => void startOver(id))}>Start over</button>}
        </div>
      ))}
    </>
  );
}

const WHO = { free: 'Free answers', openrouter: 'OpenRouter', own: 'Your own model' } as const;

export default function TopBar() {
  const connection = useStore((state) => state.connection);
  const waiting = useStore((state) => pending(state.notebook, state.looks).length);
  const busy = useStore((state) => Object.keys(state.live).length > 0);
  return (
    <header className="bar">
      <Menu className="shelf" name="Notebooks" label={<><Mark /><span className="wordmark">Satellyte</span><Down /></>}>{(close) => <Shelf close={close} />}</Menu>
      <div className="bar-right">
        <button className="link bar-who" onClick={() => update({ connecting: '' })}>{WHO[connection.kind]}</button>
        <Menu className="share" align="right" name="Share" label="Share">
          {(close) => (
            <>
              <button onClick={() => (close(), void copyLink())}>Copy a link <small>The whole notebook goes in it</small></button>
              <button onClick={() => (close(), download())}>Download .ipynb <small>Runs in Jupyter without this</small></button>
            </>
          )}
        </Menu>
        <button className="big" onClick={() => (busy ? stop() : void runChanged())} disabled={!busy && !waiting}>
          {busy ? <Stop /> : <Play />}
          <span>{busy ? 'Stop' : waiting ? 'Run what changed' : 'All up to date'}</span>
          {!busy && waiting > 0 && <small>{waiting}</small>}
        </button>
        <button className="bar-sky" aria-label="Switch between day and night" onClick={toggleSky}><Sky /></button>
      </div>
    </header>
  );
}
