import Markdown from 'react-markdown';
import gfm from 'remark-gfm';
import type { Json, Output, Table } from '../engine/types.ts';
import { valueText } from './words.ts';

/** Links in somebody else's notebook open somewhere else, and pictures only load if they're already in it. */
export function Words({ children }: { children: string }) {
  return (
    <Markdown
      remarkPlugins={[gfm]}
      components={{
        a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
        img: ({ src, alt }) => (typeof src === 'string' && src.startsWith('data:') ? <img src={src} alt={alt} /> : <a href={String(src)} target="_blank" rel="noreferrer">{alt || 'Picture'}</a>),
      }}
    >
      {children}
    </Markdown>
  );
}

/** Columns of a word or two shouldn't wrap just because the one next to them is long. */
export const isShort = (values: Json[]) => values.every((value) => valueText(value).length <= 22);
const isNumber = (value: Json) => typeof value === 'number';

export function Grid({ columns, rows, total }: Table) {
  const numeric = columns.map((_, i) => rows.length > 0 && rows.every((row) => isNumber(row[i]) || row[i] === null));
  const kinds = columns.map((_, i) => (numeric[i] ? 'number' : isShort(rows.map((row) => row[i])) ? 'short' : ''));
  return (
    <div className="grid" tabIndex={0} role="region" aria-label={`Table of ${columns.join(', ')}`}>
      <table>
        <thead><tr>{columns.map((column, i) => <th key={i} className={kinds[i]}>{column}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}>{row.map((value, j) => <td key={j} className={kinds[j]}>{valueText(value)}</td>)}</tr>)}</tbody>
      </table>
      {total > rows.length && <p className="grid-more">{total - rows.length} more rows</p>}
    </div>
  );
}

export default function Outputs({ outputs, onFix }: { outputs: Output[]; onFix?: () => void }) {
  return outputs.map((output, i) => {
    switch (output.kind) {
      case 'print':
        return <pre key={i} className="print">{output.text.replace(/\n$/, '')}</pre>;
      case 'value':
        return <pre key={i} className="value">{output.text}</pre>;
      case 'markdown':
        return <div key={i} className="words"><Words>{output.text}</Words></div>;
      case 'table':
        return <Grid key={i} {...output.table} />;
      case 'image':
        return <img key={i} className="picture" src={`data:${output.type};base64,${output.data}`} alt="Chart" />;
      case 'error':
        return (
          <div key={i} className="error" role="alert">
            <p>
              {output.name && <b>{output.name}</b>} <span>{output.message}</span>
            </p>
            {output.line !== null && onFix && <button className="link" onClick={onFix}>Line {output.line}</button>}
          </div>
        );
    }
  });
}
