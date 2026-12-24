import { Fragment, useState } from 'react';
import { readAnswer, readFields } from '../engine/fields.ts';
import { questionsFor, versionOf, type Look, type Question } from '../engine/graph.ts';
import { nameOf } from '../engine/models.ts';
import { checkOf, scoreKey, type Live } from '../engine/runner.ts';
import type { Answer, Json, Notebook, PromptCell, Version } from '../engine/types.ts';
import { No, Yes } from './icons.tsx';
import { isShort, Words } from './Outputs.tsx';
import { labelOf, letter, money, seconds, valueText } from './words.ts';

export type Asked = { version: Version; questions: Question[]; answers: (Answer | undefined)[]; scores: (number | undefined)[]; cost: number };

function tryTo<T>(work: () => T): T | null {
  try {
    return work();
  } catch {
    return null;
  }
}

/** Every version of a prompt with whatever it's been answered, on what's here right now. */
export function askedOf(cell: PromptCell, look: Look, notebook: Notebook): Asked[] {
  const scores = cell.check.trim() ? (notebook.scores[checkOf(cell, look.scope).key] ?? {}) : {};
  return cell.versions.map((version) => {
    const questions = tryTo(() => questionsFor(cell, version, look.scope)) ?? [];
    const answers = questions.map(({ key }) => notebook.answers[key]);
    return { version, questions, answers, scores: questions.map((question) => scores[scoreKey(question)]), cost: answers.reduce((sum, answer) => sum + (answer?.cost ?? 0), 0) };
  });
}

export function scoreText({ scores, questions }: Asked): string | null {
  const known = scores.filter((score) => score !== undefined);
  if (!known.length || known.length < questions.length) return null;
  const sum = known.reduce((total, score) => total + score, 0);
  return known.every((score) => score === 0 || score === 1) ? `${sum} of ${known.length}` : `${(sum / known.length).toFixed(2)} on average`;
}

function Score({ score }: { score: number | undefined }) {
  if (score === undefined) return null;
  if (score !== 0 && score !== 1) return <span className="score">{score.toFixed(2)}</span>;
  return <span className={score ? 'score right' : 'score wrong'} role="img" aria-label={score ? 'Right' : 'Wrong'}>{score ? <Yes /> : <No />}</span>;
}

const isRow = (value: Json | null): value is { [key: string]: Json } => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** `mechanic, not urgent`: an answer in fields, when there's only room for a few words. */
function inBrief(value: Json | null) {
  if (!isRow(value)) return value === null ? '' : valueText(value);
  return Object.entries(value).map(([name, item]) => (typeof item === 'boolean' ? (item ? name : `not ${name}`) : valueText(item))).join(', ');
}

function Sent({ question, answer }: { question: Question; answer: Answer | undefined }) {
  return (
    <div className="sent">
      <p className="sent-title">What got sent to {nameOf(question.model)}</p>
      <pre>{question.content}</pre>
      {question.schema && <p>It has to answer with {Object.keys(question.schema.properties as object).join(' and ')}.</p>}
      {answer && <p>Took {seconds(answer.ms)} and cost {money(answer.cost)}.</p>}
    </div>
  );
}

type Props = { cell: PromptCell; look: Look; asked: Asked[]; live: Live | undefined; compare: boolean; old: (Answer | undefined)[] };

/** What each question got last time, to keep its place until there's a new answer. */
export function oldAnswers(cell: PromptCell, asked: Asked, { results, answers }: Notebook): (Answer | undefined)[] {
  const last = results[cell.id]?.asked ?? [];
  return last.length === asked.questions.length ? last.map((key) => answers[key]) : [];
}

export default function Answers({ cell, look, asked, live, compare, old }: Props) {
  const [opened, setOpened] = useState<string | null>(null);
  const mine = asked.find(({ version }) => version.id === versionOf(cell).id)!;
  const { version, questions, answers, scores } = mine;
  const { fields } = readFields(version.fields);
  const read = (answer: Answer | undefined, by = version) => (answer ? tryTo(() => readAnswer(answer.text, by.fields)) : null);
  const toggle = (key: string) => setOpened(opened === key ? null : key);

  if (compare) {
    return (
      <div className="grid compare" tabIndex={0} role="region" aria-label={`Answers for every version of ${cell.name}`}>
        <table>
          <thead>
            <tr>
              {cell.each && <th>{cell.each.item}</th>}
              {asked.map((one) => (
                <th key={one.version.id}>
                  <b>{letter(cell, one.version.id)}</b> {nameOf(one.version.model)}
                  <small>{[scoreText(one), one.cost > 0 && money(one.cost)].filter(Boolean).join(' for ')}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {questions.map((question, i) => (
              <tr key={i}>
                {cell.each && <th scope="row">{labelOf(question.item)}</th>}
                {asked.map((one) => (
                  <td key={one.version.id} className={one.scores[i] === 0 ? 'is-wrong' : ''}>
                    <Score score={one.scores[i]} /> {one.answers[i] ? inBrief(read(one.answers[i], one.version)) : <span className="blank">{live?.texts[one.questions[i]?.key] ? '…' : 'not asked yet'}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (!cell.each) {
    const [question] = questions;
    if (!question) return null;
    const text = live?.texts[question.key];
    const value = text === undefined || !live ? read(answers[0] ?? old[0]) : null;
    return (
      <div className="single" data-old={!text && !answers[0]}>
        <Score score={scores[0]} />
        {isRow(value) ? (
          <dl>{Object.entries(value).map(([name, item]) => <Fragment key={name}><dt>{name}</dt><dd>{valueText(item)}</dd></Fragment>)}</dl>
        ) : (
          <div className="words" aria-live="polite"><Words>{text ?? (value === null ? '' : String(value))}</Words></div>
        )}
      </div>
    );
  }

  const checked = Boolean(cell.check.trim());
  const columns = fields.length ? fields.map(({ name }) => name) : [cell.name];
  const values = answers.map((answer, i) => read(answer ?? old[i]));
  const kinds = columns.map((name) => (isShort(values.map((value) => (isRow(value) ? (value[name] ?? null) : value))) ? 'short' : ''));
  const wide = !isShort(questions.map(({ item }) => labelOf(item)));
  return (
    <div className={`grid ${fields.length ? (wide ? 'grid-wide' : '') : 'grid-prose'}`} tabIndex={0} role="region" aria-label={`Answers for ${cell.name}`}>
      <table>
        <thead>
          <tr>
            <th>{cell.each.item}</th>
            {columns.map((name, j) => <th key={name} className={kinds[j]}>{name}</th>)}
            {checked && <th><span className="visually-hidden">Right or wrong</span></th>}
          </tr>
        </thead>
        <tbody>
          {questions.map((question, i) => {
            const value = values[i];
            const text = live?.texts[question.key];
            const coming = live?.state === 'running' && !answers[i];
            const tone = answers[i] ? (scores[i] === 0 ? 'is-wrong' : '') : 'is-old';
            return (
              <Fragment key={i}>
                <tr className={tone}>
                  <th scope="row">
                    <button aria-expanded={opened === question.key} title="See what got sent" onClick={() => toggle(question.key)}>{labelOf(question.item)}</button>
                  </th>
                  {value === null || (text && !fields.length && !answers[i]) ? (
                    <td colSpan={columns.length} className="blank">{fields.length || !text ? (coming ? (text ? 'Answering…' : 'Asking…') : 'not asked yet') : text}</td>
                  ) : isRow(value) ? (
                    columns.map((name, j) => <td key={name} className={kinds[j]}>{valueText(value[name] ?? null)}</td>)
                  ) : (
                    <td><div className="words"><Words>{String(value)}</Words></div></td>
                  )}
                  {checked && <td className="grid-score"><Score score={scores[i]} /></td>}
                </tr>
                {opened === question.key && <tr className="grid-sent"><td colSpan={columns.length + 1 + Number(checked)}><Sent question={question} answer={answers[i]} /></td></tr>}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {!questions.length && look.status === 'fresh' && <p className="blank">{cell.each.list} is empty, so there was nothing to ask.</p>}
    </div>
  );
}

/** For when what it asks now doesn't line up with what it asked last time. */
export function OldAnswers({ cell, notebook }: { cell: PromptCell; notebook: Notebook }) {
  const value = notebook.results[cell.id]?.makes[cell.name]?.json;
  if (value === undefined) return null;
  const rows = Array.isArray(value) ? value : [value];
  return <ul className="old">{rows.slice(0, 30).map((row, i) => <li key={i}>{inBrief(row)}</li>)}</ul>;
}

export { Sent };
