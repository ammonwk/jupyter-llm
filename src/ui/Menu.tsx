import { type ReactNode, useEffect, useRef, useState } from 'react';

type Props = { label: ReactNode; name: string; className?: string; align?: 'left' | 'right'; children: (close: () => void) => ReactNode };

/** A button with something under it. Escape, Tab and clicking anywhere else all put it away. */
export default function Menu({ label, name, className = '', align = 'left', children }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => !box.current!.contains(event.target as Node) && setOpen(false);
    const key = (event: KeyboardEvent) => {
      const items = [...box.current!.querySelectorAll<HTMLElement>('.menu-box :is(button, a, input)')];
      const at = items.indexOf(document.activeElement as HTMLElement);
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        button.current!.focus();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        items.at((at + (event.key === 'ArrowDown' ? 1 : -1)) % items.length)?.focus();
      }
    };
    const element = box.current!;
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    element.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      element.removeEventListener('keydown', key);
    };
  }, [open]);

  return (
    <div className={`menu menu-${align} ${className}`} ref={box}>
      <button ref={button} className="menu-button" aria-expanded={open} aria-label={name} title={name} onClick={() => setOpen(!open)}>{label}</button>
      {open && <div className="menu-box">{children(() => setOpen(false))}</div>}
    </div>
  );
}
