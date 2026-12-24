import { type DragEvent, Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { Cell } from '../engine/types.ts';
import { addCell, embedded, focusCell, getState, kernel, moveCell, openFile, removeCell, setTitle, start, turnInto, undo, update, useStore } from '../state/store.ts';
import CellView from './CellView.tsx';
import Connect from './Connect.tsx';
import TopBar from './TopBar.tsx';
import Wires from './Wires.tsx';
import { colorsOf, money } from './words.ts';

function Add({ at, last }: { at: number; last?: boolean }) {
  const kinds: [Cell['kind'], string][] = [['prompt', 'Prompt'], ['python', 'Python'], ['text', 'Text']];
  return (
    <div className={last ? 'add add-last' : 'add'} role="group" aria-label={last ? 'Add a cell at the end' : 'Add a cell here'}>
      {kinds.map(([kind, name]) => <button key={kind} className={`add-${kind}`} onClick={() => addCell(kind, at)}>+ {name}</button>)}
    </div>
  );
}

/** Jupyter's keys. They only count when a cell is selected and nobody's typing. */
function useCellKeys() {
  useEffect(() => {
    let last = '';
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || target.closest('input, textarea, select, dialog, [contenteditable="true"], .menu')) return;
      const { selected, notebook } = getState();
      const at = notebook.cells.findIndex((cell) => cell.id === selected);
      const twice = last === event.key;
      last = event.key;
      const go = (by: number) => {
        const next = notebook.cells[at + by];
        if (next) update({ selected: next.id });
        if (next) focusCell(next.id);
      };
      const does: Record<string, () => void> = {
        z: undo,
        ...(at >= 0 && target.closest('.cell') && {
          ArrowUp: () => go(-1),
          k: () => go(-1),
          ArrowDown: () => go(1),
          j: () => go(1),
          a: () => addCell('python', at),
          b: () => addCell('python', at + 1),
          p: () => turnInto(selected!, 'prompt'),
          y: () => turnInto(selected!, 'python'),
          m: () => turnInto(selected!, 'text'),
          K: () => moveCell(selected!, -1),
          J: () => moveCell(selected!, 1),
          d: () => {
            if (twice) removeCell(selected!);
            if (twice) last = '';
          },
        }),
      };
      if (!does[event.key]) return;
      event.preventDefault();
      does[event.key]();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}

function Note() {
  const note = useStore((state) => state.note);
  useEffect(() => {
    if (!note) return;
    const wait = setTimeout(() => update({ note: null }), 7000);
    return () => clearTimeout(wait);
  }, [note]);
  return <div className="note" role="status">{note && <p>{note.text} {note.away && <a className="link" href={`${location.origin}/#bike-shop`} target="_blank" rel="noreferrer">Open the real one</a>} {note.undo && <button className="link" onClick={undo}>Undo</button>}</p>}</div>;
}

/** Tells the page around it how tall it is, and takes day or night from there. */
function useFrame() {
  useEffect(() => {
    if (!embedded || window.parent === window) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => window.parent.postMessage({ satellyte: Math.ceil(document.getElementById('root')!.getBoundingClientRect().height) }, '*'));
    observer.observe(document.getElementById('root')!);
    const onMessage = ({ data, source }: MessageEvent<{ theme?: string }>) => {
      if (source === window.parent && (data?.theme === 'night' || data?.theme === 'day')) root.dataset.theme = data.theme;
    };
    addEventListener('message', onMessage);
    return () => {
      observer.disconnect();
      removeEventListener('message', onMessage);
    };
  }, []);
}

export default function App() {
  const { notebook, looks, live, selected, ready } = useStore((state) => state);
  const page = useRef<HTMLDivElement>(null);
  const [dropping, setDropping] = useState(false);
  const colors = useMemo(() => colorsOf(notebook), [notebook]);
  const cost = Object.values(notebook.answers).reduce((sum, answer) => sum + answer.cost, 0);
  useCellKeys();
  useFrame();
  useEffect(() => void start(), []);
  // Somebody who's clicked into a cell will probably want Python soon, and it takes a few seconds to load.
  const python = notebook.cells.some(({ kind }) => kind === 'python');
  useEffect(() => {
    if (selected && python) kernel.warm();
  }, [selected, python]);

  const onDrag = (event: DragEvent, over: boolean) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    setDropping(over);
  };
  return (
    <div
      className="app"
      data-dropping={dropping}
      onDragOver={(event) => onDrag(event, true)}
      onDragLeave={(event) => event.currentTarget === event.target && setDropping(false)}
      onDrop={(event) => {
        onDrag(event, false);
        if (event.dataTransfer.files[0]) void openFile(event.dataTransfer.files[0]);
      }}
    >
      {!embedded && <TopBar />}
      {notebook.id && (
        <main className="page" ref={page}>
          {embedded ? <h1 className="visually-hidden">{notebook.title}</h1> : <h1><input aria-label="Title" value={notebook.title} placeholder="Untitled" onChange={(event) => setTitle(event.target.value)} /></h1>}
          <Wires page={page} looks={looks} live={live} colors={colors} selected={selected} />
          {notebook.cells.map((cell, at) => (
            <Fragment key={cell.id}>
              {!embedded && <Add at={at} />}
              <CellView cell={cell} look={looks.get(cell.id)!} live={live[cell.id]} result={notebook.results[cell.id]} colors={colors} />
            </Fragment>
          ))}
          {!embedded && <Add at={notebook.cells.length} last />}
          {!embedded && ready && cost > 0 && <p className="total">Every answer in here cost {money(cost)} altogether.</p>}
        </main>
      )}
      <Note />
      <Connect />
    </div>
  );
}
