import { type RefObject, useEffect, useState } from 'react';
import type { Look } from '../engine/graph.ts';
import type { Live } from '../engine/runner.ts';

type Box = { top: number; bottom: number; left: number; head: number };
type Wire = { from: string; to: string };
type Line = Wire & { color: number; lane: number; y1: number; y2: number };

const R = 9;

/** Shortest lines closest to the cells, and never two in the same lane at the same height. */
function lanes(wires: Wire[], boxes: Map<string, Box>, colors: Map<string, number>): Line[] {
  const entries = new Map<string, number>();
  const placed = wires
    .filter(({ from, to }) => boxes.has(from) && boxes.has(to))
    .map((wire) => {
      const nth = entries.get(wire.to) ?? 0;
      entries.set(wire.to, nth + 1);
      return { ...wire, color: colors.get(wire.from) ?? 0, y1: boxes.get(wire.from)!.bottom - 20, y2: boxes.get(wire.to)!.head + nth * 14 };
    });
  const trunks = [...new Set(placed.map(({ from }) => from))].map((from) => {
    const mine = placed.filter((wire) => wire.from === from);
    return { from, top: mine[0].y1, bottom: Math.max(...mine.map(({ y2 }) => y2)) };
  });
  const taken: { lane: number; top: number; bottom: number }[] = [];
  const laneOf = new Map<string, number>();
  for (const { from, top, bottom } of trunks.sort((a, b) => a.bottom - a.top - (b.bottom - b.top))) {
    let lane = 0;
    while (taken.some((other) => other.lane === lane && other.top < bottom + 14 && top < other.bottom + 14)) lane++;
    taken.push({ lane, top, bottom });
    laneOf.set(from, lane);
  }
  return placed.map((wire) => ({ ...wire, lane: laneOf.get(wire.from)! }));
}

/** Which cell uses what, drawn down the side like a transit map. */
export default function Wires({ page, looks, live, colors, selected }: { page: RefObject<HTMLDivElement | null>; looks: Map<string, Look>; live: Record<string, Live>; colors: Map<string, number>; selected: string | null }) {
  const [boxes, setBoxes] = useState(new Map<string, Box>());
  const [height, setHeight] = useState(0);
  const ids = [...looks.keys()].join();

  useEffect(() => {
    const element = page.current!;
    const measure = () => {
      const { top, left } = element.getBoundingClientRect();
      const found = new Map<string, Box>();
      for (const cell of element.querySelectorAll<HTMLElement>('.cell')) {
        const paper = cell.querySelector('.paper') ?? cell.querySelector('.text');
        const head = cell.querySelector('.paper > header') ?? paper;
        if (!paper || !head) continue;
        const [box, first] = [paper.getBoundingClientRect(), head.getBoundingClientRect()];
        found.set(cell.id.slice(5), { top: box.top - top, bottom: box.bottom - top, left: box.left - left, head: first.top - top + Math.min(first.height / 2, 30) });
      }
      setHeight(element.offsetHeight);
      setBoxes(found);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.querySelectorAll('.cell, .paper').forEach((cell) => observer.observe(cell));
    return () => observer.disconnect();
  }, [page, ids]);

  const wires = [...looks].flatMap(([to, { uses }]) => [...new Set(uses.values())].map((from) => ({ from, to })));
  const lines = lanes(wires, boxes, colors);
  const left = [...boxes.values()][0]?.left ?? 0;
  const gap = Math.min(13, (left - 8) / (Math.max(0, ...lines.map(({ lane }) => lane)) + 1));
  return (
    <svg className="wires" aria-hidden="true" width={Math.max(left, 0)} height={height}>
      {lines.map(({ from, to, color, lane, y1, y2 }) => {
        const x = left - gap * (lane + 1) - 3;
        const r = Math.min(R, left - x - 5, (y2 - y1) / 2);
        const on = !selected || selected === from || selected === to;
        return (
          <g key={`${from}-${to}`} className="wire" data-on={on} data-stale={looks.get(to)!.status !== 'fresh'} data-flowing={live[to]?.state === 'running'} style={{ color: `var(--wire-${color})` }}>
            <path d={`M${left} ${y1}H${x + r}Q${x} ${y1} ${x} ${y1 + r}V${y2 - r}Q${x} ${y2} ${x + r} ${y2}H${left - 5}`} />
            <path className="wire-end" d={`M${left - 9} ${y2 - 6}L${left} ${y2}L${left - 9} ${y2 + 6}Z`} />
          </g>
        );
      })}
    </svg>
  );
}
