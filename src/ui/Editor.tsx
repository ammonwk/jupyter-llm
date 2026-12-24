import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { bracketMatching, HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState, Facet, Prec, RangeSetBuilder, type Extension } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, hoverTooltip, keymap, placeholder as hint, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { useEffect, useRef } from 'react';
import { readPython } from '../engine/python.ts';
import { readRefs } from '../engine/refs.ts';

/** A name the cell can use: whose color it gets, and what to say about it while you're typing. */
export type Name = { name: string; color: number | null; about: string; peek: string; fields: string[] };

const names = Facet.define<Name[], Name[]>({ combine: (all) => all[0] ?? [] });

const chip = (color: number | null, bad: boolean) => Decoration.mark({ class: bad ? 'chip chip-bad' : `chip chip-${color ?? 'here'}` });

/** Colors every name from above like the cell it came from. */
const colorNames = (language: 'prompt' | 'python') =>
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = this.draw(view);
      }
      update(update: ViewUpdate) {
        if (update.docChanged || update.startState.facet(names) !== update.state.facet(names)) this.decorations = this.draw(update.view);
      }
      draw({ state }: EditorView) {
        const source = state.doc.toString();
        const known = new Map(state.facet(names).map((name) => [name.name, name]));
        const marks = new RangeSetBuilder<Decoration>();
        if (language === 'prompt') {
          for (const ref of readRefs(source)) marks.add(ref.from, ref.to, chip(known.get(ref.name)?.color ?? null, Boolean(ref.error) || !known.has(ref.name)));
        } else {
          const spots = [...readPython(source).reads].flatMap(([name, at]) => at.map((from) => ({ from, name }))).sort((a, b) => a.from - b.from);
          for (const { from, name } of spots) if (known.has(name)) marks.add(from, from + name.length, Decoration.mark({ class: `name name-${known.get(name)!.color}` }));
        }
        return marks.finish();
      }
    },
    { decorations: (plugin) => plugin.decorations },
  );

/** Point at a name to see what's in it. */
const peek = (language: 'prompt' | 'python') =>
  hoverTooltip(({ state }, at) => {
    const source = state.doc.toString();
    const spots =
      language === 'prompt'
        ? readRefs(source).map(({ from, to, name }) => ({ from, to, name }))
        : [...readPython(source).reads].flatMap(([name, places]) => places.map((from) => ({ from, to: from + name.length, name })));
    const spot = spots.find(({ from, to }) => at >= from && at <= to);
    const known = spot && state.facet(names).find(({ name }) => name === spot.name);
    if (!spot || !known) return null;
    return {
      pos: spot.from,
      end: spot.to,
      above: true,
      create: () => {
        const dom = document.createElement('div');
        dom.className = 'peek';
        dom.append(Object.assign(document.createElement('b'), { textContent: `${known.name}, ${known.about}` }));
        if (known.peek && known.peek !== known.about) dom.append(Object.assign(document.createElement('pre'), { textContent: known.peek }));
        return { dom };
      },
    };
  }, { hoverTime: 350 });

const offer = ({ name, about }: Name, after = ''): Completion => ({ label: name, detail: about, type: 'variable', apply: name + after });

/** After `{{` in a prompt it's names, and after a dot it's what that name has in it. */
function completePrompt(context: CompletionContext): CompletionResult | null {
  const typed = context.matchBefore(/\{\{\s*[\p{L}\p{N}_.]*/u);
  if (!typed) return null;
  const inside = typed.text.replace(/^\{\{\s*/, '');
  const known = context.state.facet(names);
  const closed = context.state.sliceDoc(context.pos, context.pos + 2) === '}}';
  const [name, field] = inside.split('.');
  if (field !== undefined) {
    const fields = known.find((one) => one.name === name)?.fields ?? [];
    return fields.length ? { from: context.pos - field.length, options: fields.map((label) => ({ label, type: 'property', apply: closed ? label : `${label}}}` })) } : null;
  }
  return { from: context.pos - inside.length, options: known.map((one) => offer(one, closed ? '' : '}}')) };
}

function completePython(context: CompletionContext): CompletionResult | null {
  const word = context.matchBefore(/[\p{L}_][\p{L}\p{N}_]*/u);
  if (!word || context.state.sliceDoc(word.from - 1, word.from) === '.') return null;
  return { from: word.from, options: context.state.facet(names).map((one) => offer(one)) };
}

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.controlKeyword, tags.definitionKeyword, tags.moduleKeyword], class: 'tok-word' },
  { tag: [tags.string, tags.special(tags.string)], class: 'tok-string' },
  { tag: [tags.number, tags.bool, tags.null], class: 'tok-number' },
  { tag: tags.comment, class: 'tok-comment' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.function(tags.definition(tags.variableName))], class: 'tok-call' },
]);

export type Keys = {
  onRun: (then: 'stay' | 'next') => void;
  /** Leave the editor but stay on the cell, like Jupyter's command mode. */
  onLeave: () => void;
  onMove: (by: -1 | 1) => void;
};

type Props = { value: string; language: 'prompt' | 'python' | 'text'; names: Name[]; label: string; placeholder?: string; keys: Keys; onChange: (value: string) => void; badLine?: number | null };

const badLine = (line: number | null) =>
  line === null
    ? []
    : EditorView.decorations.compute(['doc'], (state) => (line >= 1 && line <= state.doc.lines ? Decoration.set(Decoration.line({ class: 'bad-line' }).range(state.doc.line(line).from)) : Decoration.none));

export default function Editor({ value, language, names: known, label, placeholder = '', keys, onChange, badLine: bad = null }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const settings = useRef({ names: new Compartment(), bad: new Compartment() });
  /** Handlers change on every render and the editor doesn't, so it looks them up here. */
  const latest = useRef({ keys, onChange });
  useEffect(() => {
    latest.current = { keys, onChange };
  });

  useEffect(() => {
    const does = (work: (keys: Keys) => void) => () => (work(latest.current.keys), true);
    const leaveAt = (edge: 'first' | 'last') => (editor: EditorView) => {
      const { main } = editor.state.selection;
      const line = editor.state.doc.lineAt(main.head).number;
      if (!main.empty || line !== (edge === 'first' ? 1 : editor.state.doc.lines)) return false;
      // On a line that wraps, the caret might still have rows to go.
      const moved = editor.moveVertically(main, edge === 'last');
      if (moved.head !== main.head && editor.coordsAtPos(moved.head)?.top !== editor.coordsAtPos(main.head)?.top) return false;
      latest.current.keys.onMove(edge === 'first' ? -1 : 1);
      return true;
    };
    const extensions: Extension[] = [
      Prec.highest(
        keymap.of([
          { key: 'Shift-Enter', run: does((to) => to.onRun('next')) },
          { key: 'Mod-Enter', run: does((to) => to.onRun('stay')) },
        ]),
      ),
      keymap.of([
        ...completionKeymap,
        { key: 'Escape', run: does((to) => to.onLeave()) },
        { key: 'ArrowUp', run: leaveAt('first') },
        { key: 'ArrowDown', run: leaveAt('last') },
        ...closeBracketsKeymap,
        ...historyKeymap,
        ...defaultKeymap,
        ...(language === 'python' ? [indentWithTab] : []),
      ]),
      history(),
      hint(placeholder),
      EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: String(language !== 'python'), autocapitalize: language === 'python' ? 'off' : 'sentences', autocorrect: language === 'python' ? 'off' : 'on' }),
      EditorView.updateListener.of((update) => update.docChanged && latest.current.onChange(update.state.doc.toString())),
      settings.current.names.of([]),
      settings.current.bad.of([]),
      autocompletion({ override: language === 'python' ? [completePython] : [completePrompt], icons: false }),
      ...(language === 'python' ? [python(), syntaxHighlighting(colors), bracketMatching(), closeBrackets(), indentUnit.of('    '), colorNames('python'), peek('python')] : [EditorView.lineWrapping, colorNames('prompt'), peek('prompt')]),
    ];
    const editor = new EditorView({ parent: box.current!, state: EditorState.create({ doc: value, extensions }) });
    view.current = editor;
    return () => editor.destroy();
    // Everything that changes later has its own effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  useEffect(() => {
    const editor = view.current!;
    const now = editor.state.doc.toString();
    if (now !== value) editor.dispatch({ changes: { from: 0, to: now.length, insert: value } });
  }, [value]);

  // The list is new every time, but what's in it hardly ever is.
  const said = JSON.stringify(known);
  useEffect(() => {
    view.current!.dispatch({ effects: settings.current.names.reconfigure(names.of(JSON.parse(said) as Name[])) });
  }, [said, language]);
  useEffect(() => {
    view.current!.dispatch({ effects: settings.current.bad.reconfigure(badLine(bad)) });
  }, [bad, language]);

  return <div className={`editor editor-${language}`} ref={box} />;
}
