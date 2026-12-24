import { useEffect, useRef, useState } from 'react';
import { signIn } from '../state/connect.ts';
import { connect, update, useStore } from '../state/store.ts';
import { No } from './icons.tsx';

export default function Connect() {
  const why = useStore((state) => state.connecting);
  const connection = useStore((state) => state.connection);
  const dialog = useRef<HTMLDialogElement>(null);
  const [remember, setRemember] = useState(false);
  const [url, setUrl] = useState(connection.kind === 'own' ? connection.url : 'http://localhost:11434/v1');
  const [key, setKey] = useState('');
  const open = why !== null;
  useEffect(() => {
    if (open && !dialog.current!.open) dialog.current!.showModal();
    if (!open) dialog.current!.close();
  }, [open]);
  const close = () => update({ connecting: null });

  return (
    <dialog ref={dialog} className="connect" aria-labelledby="connect-title" onClose={close} onClick={(event) => event.target === dialog.current && close()}>
      <div>
        <button className="connect-close" aria-label="Close" onClick={close}><No /></button>
        <h2 id="connect-title">Who’s answering?</h2>
        {why && <p className="connect-why">{why}</p>}

        <section>
          <h3>OpenRouter</h3>
          <p>One account for hundreds of models. You pay them for what you use, and you set the limit on the next screen. Your prompts and your key go straight there from this page.</p>
          <label className="tick"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> Stay connected after I close this tab</label>
          <button className="big" onClick={() => void signIn(remember)}>{connection.kind === 'openrouter' ? 'Connect again' : 'Connect OpenRouter'}</button>
        </section>

        <section>
          <h3>Your own</h3>
          <p>Anything that works like OpenAI’s API, like Ollama on this computer. For Ollama, start it with <code>OLLAMA_ORIGINS={location.origin}</code> so it lets this page in.</p>
          <div className="connect-own">
            <label>Address <input value={url} spellCheck={false} onChange={(event) => setUrl(event.target.value)} /></label>
            <label>Key, if it needs one <input type="password" autoComplete="off" value={key} onChange={(event) => setKey(event.target.value)} /></label>
          </div>
          <button onClick={() => connect({ kind: 'own', url, key }, remember)} disabled={!/^https?:\/\/\S+$/.test(url)}>Use this</button>
        </section>

        <section>
          <h3>Free ones</h3>
          <p>Four small models, a few hundred answers a day, on me.</p>
          <button disabled={connection.kind === 'free'} onClick={() => connect({ kind: 'free' }, false)}>{connection.kind === 'free' ? 'Using these now' : 'Go back to these'}</button>
        </section>
      </div>
    </dialog>
  );
}
