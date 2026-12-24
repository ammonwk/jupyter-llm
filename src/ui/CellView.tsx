import { memo, type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { readFields } from '../engine/fields.ts';
import { versionOf, type Look } from '../engine/graph.ts';
import { fill } from '../engine/refs.ts';
import type { Live } from '../engine/runner.ts';
import type { Cell, PromptCell, PythonCell, Result, TextCell } from '../engine/types.ts';
import {
  addVersion, focusCell, getState, moveCell, removeCell, removeVersion, renamePrompt, run, score, setCell, setSource, setVersion, stop, turnInto, update, useStore,
} from '../state/store.ts';
import Answers, { askedOf, oldAnswers, OldAnswers, scoreText, Sent, type Asked } from './Answers.tsx';
import Editor, { type Keys } from './Editor.tsx';
import { Again, Dots, Down, Play, Stop } from './icons.tsx';
import Menu from './Menu.tsx';
import ModelPicker from './ModelPicker.tsx';
import Outputs, { Words } from './Outputs.tsx';
import { letter, makesNames, money, namesFor, oneOf, seconds } from './words.ts';

type Props<T extends Cell> = { cell: T; look: Look; live: Live | undefined; result: Result | undefined; colors: Map<string, number> };

const nextTo = (id: string, by: number) => {
  const { cells } = getState().notebook;
  return cells[cells.findIndex((cell) => cell.id === id) + by];
};
const go = (id: string, by: number, inside: boolean) => {
  const next = nextTo(id, by);
  if (!next) return;
  update({ selected: next.id });
  focusCell(next.id, inside && next.kind !== 'text');
};

function useKeys(id: string): Keys {
  return useMemo(
    () => ({
      onRun: (then) => {
        void run([id]);
        if (then === 'next') go(id, 1, true);
      },
      onLeave: () => focusCell(id),
      onMove: (by) => go(id, by, true),
    }),
    [id],
  );
}

function RunButton({ id, look, live, again }: { id: string; look: Look; live: Live | undefined; again: string }) {
  if (live) return <button className="run" aria-label="Stop" title="Stop" onClick={stop}><Stop /></button>;
  const fresh = look.status === 'fresh';
  return <button className="run" aria-label={fresh ? again : 'Run'} title={fresh ? again : 'Run (Shift+Enter)'} onClick={() => void run([id], { anew: fresh })}>{fresh ? <Again /> : <Play />}</button>;
}

const KINDS = { prompt: 'a prompt', python: 'Python', text: 'text' } as const;

function CellMenu({ cell, children }: { cell: Cell; children?: (close: () => void) => ReactNode }) {
  return (
    <Menu className="more" align="right" name="More" label={<Dots />}>
      {(close) => {
        const then = (work: () => void) => () => {
          close();
          work();
        };
        return (
          <>
            {children?.(close)}
            <button onClick={then(() => moveCell(cell.id, -1))}>Move up</button>
            <button onClick={then(() => moveCell(cell.id, 1))}>Move down</button>
            {(['prompt', 'python', 'text'] as const).filter((kind) => kind !== cell.kind).map((kind) => (
              <button key={kind} onClick={then(() => turnInto(cell.id, kind))}>Turn into {KINDS[kind]}</button>
            ))}
            <button onClick={then(() => removeCell(cell.id))}>Delete</button>
          </>
        );
      }}
    </Menu>
  );
}

/** One line under a cell: how it went, or why it needs to go again. */
function StateLine({ id, look, live, result, children }: { id: string; look: Look; live: Live | undefined; result: Result | undefined; children?: ReactNode }) {
  const doing = useStore((state) => state.doing);
  const python = useStore((state) => state.notebook.cells.find((cell) => cell.id === id)?.kind === 'python');
  let says: ReactNode = children;
  if (live?.state === 'queued') says = 'Waiting its turn';
  else if (live) says = live.done < live.total ? `${live.done} of ${live.total}` : doing || (python ? 'Running' : 'Checking them');
  else if (look.status === 'stale') {
    const why = look.changed.length ? <>{look.changed.map((name, i) => <span key={name}>{i > 0 && ' and '}<b className="code">{name}</b></span>)} changed since this ran</> : look.waiting ? 'Something above this changed' : result?.at ? 'Changed since it ran' : 'Hasn’t run here yet';
    says = <>{why}. <button className="link" onClick={() => void run([id])}>Run it</button></>;
  } else if (look.status === 'new' && !look.problem) says = null;
  if (!says) return null;
  return <p className="state" aria-live="polite" data-doing={Boolean(live)}>{live && <i className="dot" />}<span>{says}</span></p>;
}

function NameField({ id, name }: { id: string; name: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const typed = draft ?? name;
  const good = /^[\p{L}_][\p{L}\p{N}_]*$/u.test(typed);
  const done = () => {
    if (good && typed !== name) renamePrompt(id, typed);
    setDraft(null);
  };
  return (
    <input
      className="name-field"
      aria-label="What to call the answer"
      aria-invalid={!good}
      spellCheck={false}
      autoCapitalize="off"
      size={Math.max(typed.length, 2)}
      value={typed}
      onChange={(event) => setDraft(event.target.value.replace(/\s/g, '_'))}
      onBlur={done}
      onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), done())}
    />
  );
}

function Each({ cell, look }: { cell: PromptCell; look: Look }) {
  const lists = [...look.scope].filter(([, { value }]) => Array.isArray(value?.json)).map(([name]) => name);
  const { each } = cell;
  if (each && !lists.includes(each.list)) lists.unshift(each.list);
  if (!lists.length) return null;
  const pick = (list: string) => setCell<PromptCell>(cell.id, (now) => ({ ...now, each: list ? { list, item: now.each && now.each.list !== list ? oneOf(list) : (now.each?.item ?? oneOf(list)) } : null }));
  return (
    <span className="each">
      {each && (
        <>
          for each{' '}
          <input
            aria-label="What to call each one"
            spellCheck={false}
            autoCapitalize="off"
            size={Math.max(each.item.length, 2)}
            value={each.item}
            onChange={(event) => setCell<PromptCell>(cell.id, (now) => ({ ...now, each: { ...each, item: event.target.value.replace(/[^\p{L}\p{N}_]/gu, '') } }))}
          />{' '}
          in{' '}
        </>
      )}
      <span className="pick">
        <select aria-label="Ask once, or for each one of a list" value={each?.list ?? ''} onChange={(event) => pick(event.target.value)}>
          <option value="">{each ? 'just once' : 'asked once'}</option>
          {lists.map((list) => <option key={list} value={list}>{each ? list : `for each one of ${list}`}</option>)}
        </select>
        <Down />
      </span>
    </span>
  );
}

function Versions({ cell, asked }: { cell: PromptCell; asked: Asked[] }) {
  if (cell.versions.length < 2) return null;
  return (
    <div className="versions">
      <div role="tablist" aria-label={`Versions of ${cell.name}`}>
        {asked.map((one) => {
          const { id } = one.version;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={id === versionOf(cell).id}
              onClick={() => setCell<PromptCell>(cell.id, (now) => ({ ...now, chosen: id }))}
            >
              <b>{letter(cell, id)}</b> {scoreText(one) && <span>{scoreText(one)}</span>}
            </button>
          );
        })}
      </div>
      {cell.versions.length < 6 && <button className="versions-add" aria-label="Add a version" title="Add a version" onClick={() => addVersion(cell.id)}>+</button>}
    </div>
  );
}

/** `There’s no text, but there is a texts` is worth more than an error. */
function Problem({ cell, look }: { cell: PromptCell; look: Look }) {
  if (!look.problem) return null;
  const missing = /^Nothing above is called (.+)\.$/.exec(look.problem)?.[1];
  const list = missing && !cell.each && [...look.scope].find(([name, { value }]) => Array.isArray(value?.json) && oneOf(name) === missing)?.[0];
  return (
    <p className="problem">
      {look.problem}{' '}
      {list && <button className="link" onClick={() => setCell<PromptCell>(cell.id, (now) => ({ ...now, each: { item: missing, list } }))}>Go through {list} one {missing} at a time</button>}
    </p>
  );
}

function PromptView({ cell, look, live, result, colors }: Props<PromptCell>) {
  const notebook = useStore((state) => state.notebook);
  const wrong = useStore((state) => state.checks[cell.id]);
  const keys = useKeys(cell.id);
  const version = versionOf(cell);
  const [wants, setWants] = useState({ fields: false, check: false });
  const [compare, setCompare] = useState(false);
  const [showSent, setShowSent] = useState(false);
  const { answers, scores, results } = notebook;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the rest of the notebook doesn't matter here
  const asked = useMemo(() => askedOf(cell, look, notebook), [cell, look, answers, scores, results]);
  const mine = asked.find((one) => one.version.id === version.id)!;
  const fieldErrors = readFields(version.fields).errors;
  const hasFields = Boolean(version.fields) || wants.fields;
  const hasCheck = Boolean(cell.check) || wants.check;
  const several = cell.versions.length > 1;
  const comparing = compare && several;
  const old = oldAnswers(cell, mine, notebook);
  const showNow = Boolean(live?.state === 'running') || mine.answers.some(Boolean) || old.some(Boolean);

  // Scores follow the check as it's typed, once it stops changing.
  const { check } = cell;
  useEffect(() => {
    if (live || !check.trim() || !mine.answers.some(Boolean) || mine.scores.every((one) => one !== undefined)) return;
    const wait = setTimeout(() => void score(cell.id), 700);
    return () => clearTimeout(wait);
  }, [check, cell.id, mine, live]);

  const unasked = asked.some(({ questions, answers: got }) => questions.length > got.filter(Boolean).length);
  return (
    <>
      <div className="paper">
        <header>
          <NameField id={cell.id} name={cell.name} />
          <Each cell={cell} look={look} />
          <ModelPicker version={version} onPick={(change) => setVersion(cell.id, change)} />
          <RunButton id={cell.id} look={look} live={live} again="Ask again" />
          <CellMenu cell={cell}>
            {(close) => several && <button onClick={() => (close(), removeVersion(cell.id, version.id))}>Delete version {letter(cell, version.id)}</button>}
          </CellMenu>
        </header>
        <Versions cell={cell} asked={asked} />
        <Editor key={version.id} language="prompt" label={`Prompt for ${cell.name}`} placeholder="Ask for something. Type {{ to use a name from above." value={version.source} names={namesFor(look, colors, cell.each)} keys={keys} onChange={(source) => setSource(cell.id, source)} />
        {hasFields && (
          <label className="extra">
            <span>Answer with</span>
            <textarea
              rows={Math.max(1, version.fields.split('\n').length)}
              spellCheck={false}
              autoCapitalize="off"
              autoFocus={wants.fields && !version.fields}
              placeholder="mood: happy | upset"
              value={version.fields}
              onChange={(event) => setVersion(cell.id, { fields: event.target.value })}
              onBlur={() => setWants((now) => ({ ...now, fields: false }))}
            />
            {fieldErrors.length > 0 && <small className="extra-wrong">{fieldErrors[0].message}</small>}
          </label>
        )}
        {hasCheck && (
          <label className="extra">
            <span>Right when</span>
            <input
              spellCheck={false}
              autoCapitalize="off"
              autoFocus={wants.check && !cell.check}
              placeholder={cell.each ? `answer.mood == ${cell.each.item}.mood` : '"refund" in answer'}
              value={cell.check}
              onChange={(event) => setCell<PromptCell>(cell.id, (now) => ({ ...now, check: event.target.value }))}
              onBlur={() => setWants((now) => ({ ...now, check: false }))}
            />
            {wrong && <small className="extra-wrong">{wrong}</small>}
          </label>
        )}
        <Problem cell={cell} look={look} />
        <p className="extras">
          {!hasFields && <button className="link" onClick={() => setWants((now) => ({ ...now, fields: true }))}>Answer in fields</button>}
          {!hasCheck && <button className="link" onClick={() => setWants((now) => ({ ...now, check: true }))}>Check the answers</button>}
          {!several && <button className="link" onClick={() => addVersion(cell.id)}>Try another version</button>}
        </p>
      </div>
      {(showNow || result) && (
        <div className="out" data-old={!showNow && look.status === 'stale'}>
          {result?.failed && !live && look.status === 'failed' && <Outputs outputs={result.outputs} />}
          {showNow || comparing ? <Answers cell={cell} look={look} asked={asked} live={live} compare={comparing} old={old} /> : <OldAnswers cell={cell} notebook={notebook} />}
          {showSent && !cell.each && mine.questions[0] && <Sent question={mine.questions[0]} answer={mine.answers[0]} />}
        </div>
      )}
      <div className="under">
        <StateLine id={cell.id} look={look} live={live} result={result}>
          {look.status === 'fresh' && `${cell.each ? `${mine.questions.length} answer${mine.questions.length === 1 ? '' : 's'}` : 'Answered'} for ${money(mine.cost)}${scoreText(mine) ? `, ${scoreText(mine)} right` : ''}`}
        </StateLine>
        {!live && several && unasked && !look.waiting && !look.problem && <button className="link" onClick={() => void run([cell.id], { versions: true })}>Run every version</button>}
        {several && mine.questions.length > 0 && <button className="link" onClick={() => setCompare(!compare)}>{compare ? 'Just this version' : 'Side by side'}</button>}
        {!cell.each && mine.questions.length > 0 && <button className="link" onClick={() => setShowSent(!showSent)}>{showSent ? 'Hide what got sent' : 'See what gets sent'}</button>}
      </div>
    </>
  );
}

function PythonView({ cell, look, live, result, colors }: Props<PythonCell>) {
  const keys = useKeys(cell.id);
  const failed = result?.failed && look.status === 'failed';
  const line = failed ? (result.outputs.find((output) => output.kind === 'error')?.line ?? null) : null;
  const outputs = live?.state === 'running' ? live.outputs : (result?.outputs ?? []);
  const makes = makesNames(cell, look);
  const lost = failed && look.below.find((name) => result.outputs.some((output) => output.kind === 'error' && output.name === 'NameError' && output.message.includes(`'${name}'`)));
  return (
    <>
      <div className="paper">
        <header>
          <p className="makes">{makes.slice(0, 6).map((name) => <span key={name}>{name}</span>)}{makes.length > 6 && <small>and {makes.length - 6} more</small>}</p>
          <RunButton id={cell.id} look={look} live={live} again="Run again" />
          <CellMenu cell={cell} />
        </header>
        <Editor language="python" label={makes.length ? `Python that makes ${makes.join(', ')}` : 'Python'} placeholder="# Python. Anything named above is already here." value={cell.source} names={namesFor(look, colors)} keys={keys} badLine={line} onChange={(source) => setSource(cell.id, source)} />
      </div>
      {outputs.length > 0 && (
        <div className="out" data-old={!live && look.status === 'stale'}>
          <Outputs outputs={outputs} onFix={line ? () => focusCell(cell.id, true) : undefined} />
        </div>
      )}
      <div className="under">
        {lost && !live && <p className="state">{lost} comes from a cell further down. Move that one above this.</p>}
        <StateLine id={cell.id} look={look} live={live} result={result}>{look.status === 'fresh' && result && `Ran in ${seconds(result.ms)}`}</StateLine>
      </div>
    </>
  );
}

function TextView({ cell, look, colors }: Props<TextCell>) {
  const [editing, setEditing] = useState(!cell.source);
  const keys = useKeys(cell.id);
  const box = useRef<HTMLDivElement>(null);
  const done: Keys = { ...keys, onRun: (then) => (setEditing(false), then === 'next' ? go(cell.id, 1, true) : focusCell(cell.id)), onLeave: () => (setEditing(false), focusCell(cell.id)) };
  const start = () => {
    setEditing(true);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.cm-content')?.focus());
  };
  const filled = useMemo(() => {
    try {
      return fill(cell.source, (name) => look.scope.get(name)?.value);
    } catch {
      return cell.source;
    }
  }, [cell.source, look]);
  return (
    <div
      className="text"
      ref={box}
      data-edit="start"
      onDoubleClick={() => !editing && start()}
      onBlur={(event) => editing && cell.source.trim() && !event.currentTarget.contains(event.relatedTarget) && setEditing(false)}
    >
      <div className="text-tools">
        {!editing && <button className="link" data-start onClick={start}>Edit</button>}
        <CellMenu cell={cell} />
      </div>
      {editing ? <Editor language="text" label="Text" placeholder="Some words, in Markdown. {{name}} works here too." value={cell.source} names={namesFor(look, colors)} keys={done} onChange={(source) => setSource(cell.id, source)} /> : <div className="words"><Words>{filled}</Words></div>}
    </div>
  );
}

function CellView({ cell, look, live, result, colors }: Props<Cell>) {
  const selected = useStore((state) => state.selected === cell.id);
  const color = colors.get(cell.id);
  const props = { look, live, result, colors };

  /** Jupyter's keys, for when the cell is selected but nobody's typing in it. */
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || event.altKey) return;
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (event.shiftKey || event.metaKey || event.ctrlKey) {
      if (cell.kind !== 'text') void run([cell.id]);
      if (event.shiftKey) go(cell.id, 1, false);
    } else if (cell.kind === 'text') event.currentTarget.querySelector<HTMLElement>('[data-start]')?.click();
    else focusCell(cell.id, true);
  };

  return (
    <section
      id={`cell-${cell.id}`}
      className={`cell cell-${cell.kind}`}
      aria-label={cell.kind === 'text' ? 'Text' : `${cell.kind === 'prompt' ? 'Prompt' : 'Python'} ${makesNames(cell, look).join(', ')}`}
      tabIndex={-1}
      data-selected={selected}
      data-status={look.status}
      style={color === undefined ? undefined : ({ '--mine': `var(--wire-${color})`, '--on-mine': `var(--on-wire-${color})` } as CSSProperties)}
      onFocus={() => !selected && update({ selected: cell.id })}
      onKeyDown={onKeyDown}
    >
      {cell.kind === 'prompt' ? <PromptView cell={cell} {...props} /> : cell.kind === 'python' ? <PythonView cell={cell} {...props} /> : <TextView cell={cell} {...props} />}
    </section>
  );
}

/** Looks are made new on every keystroke, so this goes by what's in them. */
const sameLook = (a: Look, b: Look) =>
  a === b ||
  (a.status === b.status && a.fingerprint === b.fingerprint && a.problem === b.problem && String(a.below) === String(b.below) && a.waiting === b.waiting && String(a.changed) === String(b.changed) && String(a.makes) === String(b.makes) &&
    a.scope.size === b.scope.size && [...a.scope].every(([name, known]) => { const other = b.scope.get(name); return other && other.value?.hash === known.value?.hash && other.cell === known.cell && other.fresh === known.fresh; }));

export default memo(CellView, (a, b) => a.cell === b.cell && a.live === b.live && a.result === b.result && String([...a.colors]) === String([...b.colors]) && sameLook(a.look, b.look));
