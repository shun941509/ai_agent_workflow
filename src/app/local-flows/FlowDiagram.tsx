import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Bot, CirclePlay, CornerDownLeft, GitBranch, Route, SquareFunction, Wrench } from 'lucide-react';
import type { Feature, FlowEdge, FlowNode } from '../../domain/local-flow/types';
import { box, geometry } from '../../domain/local-flow/diagram-layout';
import styles from './viewer.module.css';

const nodeKinds = {
  agent: { title: 'Agent', Icon: Bot },
  entry: { title: '시작', Icon: CirclePlay },
  input: { title: '입력', Icon: CirclePlay },
  output: { title: '출력', Icon: CornerDownLeft },
  model: { title: '모델 호출', Icon: Bot },
  tool: { title: '도구 호출', Icon: Wrench },
  dynamic: { title: '실행 시 결정', Icon: Route },
  branch: { title: '조건 분기', Icon: GitBranch },
  call: { title: '함수 호출', Icon: SquareFunction },
  return: { title: '반환', Icon: CornerDownLeft },
};

export function stepKind(node: FlowNode) {
  return nodeKinds[node.kind].title;
}

export function FlowDiagram({ feature, selected, selectedEdge, onSelect }: {
  feature: Feature; selected: string; selectedEdge?: FlowEdge; onSelect: (id: string, edge?: FlowEdge) => void;
}) {
  const marker = useId().replace(/:/g, '');
  const workflow = feature.kind === 'workflow';
  const [fit, setFit] = useState(workflow);
  const graph = useMemo(() => geometry(feature), [feature]);
  const viewport = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const pane = viewport.current, point = graph.positions.get(selected);
    if (fit || !pane || !point) return;
    if (point.x < pane.scrollLeft || point.x + box.width > pane.scrollLeft + pane.clientWidth)
      pane.scrollLeft = point.x - (pane.clientWidth - box.width) / 2;
    if (point.y < pane.scrollTop || point.y + box.height > pane.scrollTop + pane.clientHeight)
      pane.scrollTop = point.y - (pane.clientHeight - box.height) / 2;
  }, [selected, graph, fit]);
  const title = workflow ? '프로젝트 실행 흐름도' : feature.kind === 'agents' ? 'Agent 전달 흐름도' : '기능 흐름도';
  return <>
    {workflow && <button type="button" className={styles.fitToggle} aria-controls={marker}
      onClick={() => setFit(!fit)}>{fit ? '실제 크기로 보기' : '전체 배치 보기'}</button>}
    <figure ref={viewport} className={styles.canvas} aria-label={title} tabIndex={0}>
    <svg id={marker} className={fit ? styles.fitDrawing : styles.drawing} width={graph.width} height={graph.height}
      viewBox={`0 0 ${graph.width} ${graph.height}`} role="group" aria-label={`${feature.name} 단계와 연결`}>
      <defs>
        <marker id={marker + '-arrow'} refX="8" refY="4" orient="auto" markerWidth="8" markerHeight="8" viewBox="0 0 9 8">
          <path d="M1 1L7 4L1 7" className={styles.arrowHead} />
        </marker>
      </defs>
      {graph.edges.map(({ edge, route, label, labelX, labelY, anchor }, index) => {
        const hasEvidence = Boolean(feature.kind && edge.path && edge.line);
        const active = selectedEdge ? edge === selectedEdge : edge.from === selected;
        return <g key={index} aria-hidden="true" className={hasEvidence ? styles.inspectWire : undefined}
          onClick={hasEvidence ? () => onSelect(edge.from, edge) : undefined}>
          <path d={route} data-edge-from={edge.from} data-edge-to={edge.to} strokeDasharray={edge.optional ? '5 4' : undefined}
            className={active ? styles.activeWire : styles.wire} markerEnd={`url(#${marker}-arrow)`} />
          {label && <text x={labelX} y={labelY} className={styles.edgeLabel} textAnchor={anchor}>
            <title>{label}</title>{label.length > 16 ? label.slice(0, 15) + '…' : label}
          </text>}
          {hasEvidence && <path d={route} className={styles.edgeHit} data-edge-trigger="">
            <title>{(label ? label + ' · ' : '') + '연결 근거 보기'}</title>
          </path>}
        </g>;
      })}
      {feature.nodes.map(node => {
        const point = graph.positions.get(node.id)!;
        const kind = nodeKinds[node.kind];
        return <foreignObject key={node.id} x={point.x} y={point.y} width={box.width} height={box.height}>
          <button type="button" className={styles.step} data-step-id={node.id} data-kind={node.kind}
            aria-pressed={node.id === selected} aria-controls="flow-evidence" title={node.label}
            aria-label={`${kind.title} · ${node.label}`} onClick={() => onSelect(node.id)}>
            <small><kind.Icon size={14} aria-hidden="true"/>{kind.title}</small>
            <strong>{node.label}</strong>
          </button>
        </foreignObject>;
      })}
    </svg>
  </figure></>;
}
