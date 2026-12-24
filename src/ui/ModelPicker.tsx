import { useEffect, useRef, useState } from 'react';
import { FREE, listModels, nameOf, remember, type Model } from '../engine/models.ts';
import type { Version } from '../engine/types.ts';
import { useStore } from '../state/store.ts';
import { Down } from './icons.tsx';
import Menu from './Menu.tsx';

const dollars = (price: number) => (price === 0 ? 'free' : `$${price < 0.1 ? price.toFixed(2) : Number(price.toFixed(2))}`);

function Choices({ version, onPick, close }: { version: Version; onPick: (change: Partial<Version>) => void; close: () => void }) {
  const connection = useStore((state) => state.connection);
  const [models, setModels] = useState(FREE);
  const [trouble, setTrouble] = useState(false);
  const [search, setSearch] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current!.focus();
    listModels().then((all) => {
      remember(all);
      setModels([...FREE, ...all.filter(({ id }) => !FREE.some((free) => free.id === id))]);
    }, () => setTrouble(true));
  }, []);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = models.filter(({ id, name, maker }) => words.every((word) => `${id} ${name} ${maker}`.toLowerCase().includes(word))).slice(0, 40);
  const mine = models.find(({ id }) => id === version.model);
  const pick = (model: Model) => {
    onPick({ model: model.id, think: model.thinking === 'never' ? false : version.think });
    close();
  };

  return (
    <>
      <input ref={field} type="search" placeholder={`Search ${models.length > FREE.length ? `${models.length} models` : 'models'}`} aria-label="Search models" value={search} onChange={(event) => setSearch(event.target.value)} />
      <ul className="models">
        {found.map((model) => (
          <li key={model.id}>
            <button aria-current={model.id === version.model} onClick={() => pick(model)}>
              <span>{model.name} <small>{model.maker}</small></span>
              <small>{connection.kind === 'free' && FREE.some(({ id }) => id === model.id) ? 'free here' : `${dollars(model.input)} in, ${dollars(model.output)} out`}</small>
            </button>
          </li>
        ))}
        {!found.length && (
          <li>{connection.kind === 'own' && search ? <button onClick={() => (onPick({ model: search.trim() }), close())}>Use “{search.trim()}”</button> : <p>Nothing called that.</p>}</li>
        )}
      </ul>
      <p className="menu-note">{trouble ? 'Couldn’t get the rest of the list.' : 'Prices are for a million tokens, which is about 750,000 words.'}</p>
      <label className="tick">
        <input
          type="checkbox"
          checked={version.think || mine?.thinking === 'always'}
          disabled={mine?.thinking === 'never' || mine?.thinking === 'always'}
          onChange={(event) => onPick({ think: event.target.checked })}
        />
        {mine?.thinking === 'always' ? 'This one always thinks first' : mine?.thinking === 'never' ? 'This one can’t think first' : 'Let it think first'}
      </label>
    </>
  );
}

export default function ModelPicker({ version, onPick }: { version: Version; onPick: (change: Partial<Version>) => void }) {
  return (
    <Menu className="model" align="right" name="Change the model" label={<><span>{nameOf(version.model)}{version.think && ', thinking'}</span><Down /></>}>
      {(close) => <Choices version={version} onPick={onPick} close={close} />}
    </Menu>
  );
}
