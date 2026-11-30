import { useId } from 'react';
import type { BlockDrawing } from './block-plate-types';
import styles from './BlockPlate.module.css';

type Point = readonly [number, number];
type DrawingPlan = { centers: readonly Point[]; lines: string[]; feedback?: string };
// Coordinates leave a clear channel for each arrow between the edges of its two nodes.
const sequence: DrawingPlan = {
  centers: [[105, 49], [335, 49], [335, 139], [105, 139]],
  lines: ['M187 49 H249', 'M335 74 V110', 'M253 139 H191'],
};
const branching: DrawingPlan = {
  centers: [[220, 35], [220, 106], [105, 184], [335, 184]],
  lines: ['M220 60 V77', 'M220 131 V144 H105 V155', 'M220 144 H335 V155'],
};
const plans: Record<BlockDrawing['kind'], DrawingPlan> = {
  linear: sequence,
  store: sequence,
  exchange: sequence,
  fork: branching,
  split: branching,
  merge: {
    centers: [[105, 35], [335, 35], [220, 113], [220, 184]],
    lines: ['M105 60 V73 H220 V84', 'M335 60 V73 H220', 'M220 138 V155'],
  },
  loop: {...sequence, feedback:'M417 139 H431 V49 H421'},
  team: {
    centers: [[220, 28], [105, 132], [335, 132], [220, 211], [220, 294]],
    lines: ['M220 53 V96 H105 V103', 'M220 96 H335 V103', 'M105 157 V173 H220 V182','M335 157 V173 H220','M220 236 V265'],
  },
};

function labelLines(label: string) {
  if ([...label].length <= 11) return [label];
  const middle = Math.ceil(label.length / 2);
  const breaks = [...label.matchAll(/\s/g)].map(match => match.index!);
  const cut = breaks.length ? breaks.reduce((a, b) => Math.abs(a-middle) < Math.abs(b-middle) ? a : b) : middle;
  return [label.slice(0, cut).trim(), label.slice(cut).trim()];
}

function describe({kind, members, nodes: [a, b, c, d]}: BlockDrawing) {
  if (kind === 'fork') return `${a} → ${b}. 결과에 따라 ${c} 또는 ${d}.`;
  if (kind === 'split') return `${a} → ${b}. 두 갈래로 ${c}, ${d}.`;
  if (kind === 'merge') return `${a} 및 ${b} → ${c} → ${d}.`;
  if (kind === 'loop') return `${a} → ${b} → ${c}. 필요한 만큼 반복한 뒤 ${d}.`;
  if (members) return `${a} → 팀 안에서 ${members.join(' 및 ')}이 조사 → ${c} → 팀 밖으로 ${d}.`;
  return [a,b,c,d].join(' → ');
}

export function BlockFlowDrawing({drawing}: {drawing: BlockDrawing}) {
  const marker = useId();
  const {kind, nodes, members} = drawing;
  const labels = members ? [nodes[0], ...members, nodes[2], nodes[3]] : nodes;
  const {centers, lines, feedback} = plans[kind];
  const height = kind === 'team' ? 324 : kind === 'fork' || kind === 'split' || kind === 'merge' ? 219 : 180;
  return <figure className={styles.flow}>
    <figcaption>{drawing.title}</figcaption>
    <svg viewBox={`0 0 440 ${height}`} role="img" aria-label={describe(drawing)}>
      <defs>
        <marker id={marker} viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="7" refY="4" orient="auto">
          <path d="M0 0 L8 4 L0 8 Z" className={styles.arrowHead} />
        </marker>
      </defs>
      {kind === 'team' && <g>
        <rect x="9" y="69" width="422" height="178" className={styles.teamBoundary} />
        <text x="23" y="88" className={styles.teamLabel}>팀 내부 · {nodes[1]}</text>
      </g>}
      <g className={styles.wires} markerEnd={`url(#${marker})`}>
        {lines.map((line, i) => <path key={line} d={line} markerEnd={(kind === 'merge' && i === 1) || (kind === 'team' && i === 3) ? 'none' : undefined} />)}
        {feedback && <path d={feedback} strokeDasharray="4 3" />}
      </g>
      {centers.map(([x, y], i) => {
        const linesOfText = labelLines(labels[i]);
        const highlight = kind === 'team' ? i === 1 || i === 2 : i === (kind === 'merge' ? 2 : 1);
        return <g key={i} transform={`translate(${x} ${y})`} className={styles.flowNode} data-key={highlight}>
          {kind === 'fork' && i === 1
            ? <path d="M-82 0 L-64 -24 H64 L82 0 L64 24 H-64 Z" />
            : kind === 'store' && i === 1
              ? <><path d="M-80 -16 C-80 -29 80 -29 80 -16 V16 C80 29 -80 29 -80 16 Z" /><path d="M-80 -16 C-80 -5 80 -5 80 -16" fill="none" /></>
              : <rect x="-80" y="-24" width="160" height="48" rx={kind === 'exchange' && (i === 1 || i === 2) ? 16 : 3} />}
          <text textAnchor="middle" dominantBaseline="central">
            {linesOfText.map((line, j) => <tspan key={j} x="0" y={(linesOfText.length === 1 ? 0 : j === 0 ? -9 : 9) + (kind === 'store' && i === 1 ? 3 : 0)}>{line}</tspan>)}
          </text>
        </g>;
      })}
    </svg>
  </figure>;
}
