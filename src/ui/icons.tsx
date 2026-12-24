const icon = (path: string, name: string) =>
  function Icon() {
    return <svg className={`icon icon-${name}`} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d={path} /></svg>;
  };

export const Play = icon('M3.5 1.8v12.4L14 8z', 'solid');
export const Stop = icon('M3 3h10v10H3z', 'solid');
export const Again = icon('M13.2 6.2A5.6 5.6 0 1 0 13.6 8.800M13.800 2.400v4h-4', 'line');
export const Dots = icon('M3 6.500a1.500 1.500 0 1 0 0 3a1.500 1.500 0 1 0 0-3zM8 6.500a1.500 1.500 0 1 0 0 3a1.500 1.500 0 1 0 0-3zM13 6.500a1.500 1.500 0 1 0 0 3a1.500 1.500 0 1 0 0-3z', 'solid');
export const Down = icon('M3 5.500l5 5 5-5', 'line');
export const Yes = icon('M2.500 8.500l3.700 3.800L13.500 4', 'line');
export const No = icon('M3.500 3.500l9 9M12.500 3.500l-9 9', 'line');

/** Two panels, a body and a dish, cut out of the same paper as everything else. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
      <g transform="rotate(45 20 20)">
        <path className="mark-panel" d="M1 14.500h11v11H1zM28 14.500h11v11H28z" />
        <path className="mark-arm" d="M12 18.500h16v3H12z" />
        <circle className="mark-body" cx="20" cy="20" r="6.800" />
        <path className="mark-dish" d="M13.200 8.600a6.800 6.800 0 0 1 13.600 0z" />
        <path className="mark-arm" d="M19 2.200h2v11h-2z" />
      </g>
    </svg>
  );
}

export function Sky() {
  return (
    <svg className="sky" viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">
      <g className="rays">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d={i % 2 ? 'M17.8 8.4 20 4.2l2.2 4.2z' : 'M17.2 8.4 20 .8l2.8 7.6z'} transform={`rotate(${i * 30} 20 20)`} />
        ))}
      </g>
      <circle className="sun" cx="20" cy="20" r="9.4" />
      <circle className="bite" cx="25" cy="15.6" r="8.8" />
    </svg>
  );
}
