import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@astryxdesign/core/Link';
import type { Block, Edge, Graph } from '../../domain/types';
import { BlockIcon } from './Icons';
import { Modal } from './Modal';
import { color, extent, groupedWireGeometry, nodeLayout, ROUTE_H } from './geometry';
import {
  branchPredicate, connectionKindLabels, edgePortLabels, groupEdges, nodeSummary,
  shortBranchLabel, specFor, titleById,
} from './graph';
import styles from './WorkflowDiagramDialog.module.css';

function DraftDiagram({graph, selected, onSelect}: {
  graph: Graph; selected: Block; onSelect: (id: string) => void;
}) {
  const id = useId();
  const viewport = useRef<HTMLElement>(null);
  const [fit, setFit] = useState(true);
  const {groups, wires, frame} = useMemo(() => {
    const groups = groupEdges(graph);
    const wires = groupedWireGeometry(groups, new Map(graph.nodes.map(node => [node.id, node])));
    const bounds = extent(graph.nodes);
    let left = bounds.x, right = bounds.x + bounds.w, top = bounds.y, bottom = bounds.y + bounds.h;
    for (const wire of wires.values()) {
      for (const path of wire.centerlines) for (const point of path) {
        left = Math.min(left, point.x); right = Math.max(right, point.x);
        top = Math.min(top, point.y); bottom = Math.max(bottom, point.y);
      }
      if (wire.labelAnchor) {
        right = Math.max(right, wire.label.x + 90);
        left = Math.min(left, wire.label.x - 90);
        top = Math.min(top, wire.label.y - 12); bottom = Math.max(bottom, wire.label.y);
      }
    }
    const inset = 24;
    return {groups, wires, frame:{x:left-inset, y:top-inset, w:right-left+inset*2, h:bottom-top+inset*2}};
  }, [graph]);
  useLayoutEffect(() => {
    const viewer = viewport.current;
    if (fit || !viewer) return;
    const {width, height} = nodeLayout(selected);
    const x = selected.x - frame.x, y = selected.y - frame.y;
    if (x < viewer.scrollLeft || x + width > viewer.scrollLeft + viewer.clientWidth)
      viewer.scrollLeft = x - (viewer.clientWidth - width) / 2;
    if (y < viewer.scrollTop || y + height > viewer.scrollTop + viewer.clientHeight)
      viewer.scrollTop = y - (viewer.clientHeight - height) / 2;
  }, [selected, fit, frame]);

  return <section className={styles.diagram} aria-label="블록 흐름도">
    <header className={styles.tools}>
      <label>블록 선택 <select value={selected.id} onChange={e => onSelect(e.currentTarget.value)}>
        {graph.nodes.map(node => <option key={node.id} value={node.id}>{titleById(graph, node.id)}</option>)}
      </select></label>
      <button type="button" className="ws-btn" onClick={() => setFit(!fit)}>{fit ? '실제 크기로 보기' : '전체 배치 보기'}</button>
    </header>
    <figure className={styles.viewport} ref={viewport} tabIndex={0} aria-label="Workflow 블록과 연결">
      <svg className={fit ? styles.fit : styles.actual} role="group" aria-label="블록 배치"
        width={frame.w} height={frame.h} viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`}>
        <defs>{Object.entries(color).map(([kind, stroke]) => <marker key={kind} id={id + kind} viewBox="0 0 10 10"
          refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path fill={stroke} d="M0 0L10 5L0 10z"/>
        </marker>)}</defs>
        {groups.map(group => {
          const wire = wires.get(group.id);
          if (!wire) return null;
          return <g key={group.id} aria-hidden="true" stroke={color[group.kind]} strokeWidth="2" fill="none"
            strokeDasharray={group.kind === 'data' ? '7 4' : group.kind === 'reference' ? '2 4' : undefined}>
            {wire.stems.map((stem, index) => <path key={index} d={stem}/>)}
            <path d={wire.d} markerEnd={`url(#${id + group.kind})`}/>
            {group.branchLabel && <text x={wire.label.x} y={wire.label.y} className={styles.wireLabel}>
              <title>{group.branchLabel}</title>{shortBranchLabel(group.branchLabel)}
            </text>}
          </g>;
        })}
        {graph.nodes.map(node => {
          const layout = nodeLayout(node);
          const name = titleById(graph, node.id);
          return <foreignObject key={node.id} x={node.x} y={node.y} width={layout.width} height={layout.height}>
            <button type="button" className={styles.node} title={name} aria-label={name} aria-pressed={node.id === selected.id}
              data-diagram-node={node.id} onClick={() => onSelect(node.id)}>
              <strong className={styles.nodeName} style={{height: layout.bodyHeight}}><BlockIcon type={node.type}/><b>{name}</b></strong>
              {layout.routes.map(route => <small key={route.id} className={styles.route} style={{height: ROUTE_H}}>{route.label}</small>)}
            </button>
          </foreignObject>;
        })}
      </svg>
    </figure>
    <ul aria-label="연결선 종류" className={styles.key}>
      {(['flow','data','reference'] as const).map(kind => <li key={kind} data-kind={kind}>{connectionKindLabels[kind]}</li>)}
    </ul>
  </section>;
}

function Connections({graph, nodeId, incoming, onSelect}: {
  graph: Graph; nodeId: string; incoming?: boolean; onSelect: (id: string) => void;
}) {
  const edges = graph.edges.filter(edge => (incoming ? edge.to : edge.from) === nodeId);
  function label(edge: Edge) {
    const {output, input} = edgePortLabels(graph, edge);
    return [connectionKindLabels[edge.kind], `${output} → ${input}`, edge.label].filter(Boolean).join(' · ');
  }
  return <section className={styles.connections}>
    <h4>{incoming ? '들어오는 연결' : '나가는 연결'}</h4>
    {edges.length ? <ul>{edges.map(edge => {
      const other = incoming ? edge.from : edge.to;
      return <li key={edge.id} data-edge-id={edge.id}>
        <button type="button" className={styles.neighbor} onClick={() => onSelect(other)}
          disabled={!graph.nodes.some(node => node.id === other)}>{titleById(graph, other)}</button>
        <small>{label(edge)}</small>
      </li>;
    })}</ul> : <p>없음</p>}
  </section>;
}

export function WorkflowDiagramDialog({title, graph, initialPath = [], initialNodeId, onClose}: {
  title: string; graph: Graph; initialPath?: string[]; initialNodeId?: string; onClose: () => void;
}) {
  const [path, setPath] = useState(initialPath);
  const [selectedId, setSelectedId] = useState(initialNodeId);
  const crumbs = [title];
  let current = graph;
  for (const id of path) {
    const parent = current.nodes.find(node => node.id === id);
    if (!parent?.graph) break;
    crumbs.push(titleById(current, id));
    current = parent.graph;
  }
  const level = crumbs.length - 1;
  const selected = current.nodes.find(node => node.id === selectedId)
    ?? current.nodes.find(node => node.type === 'input.user_request') ?? current.nodes[0];
  const location = useRef<HTMLElement>(null);
  const navigate = (next: string[], focusId?: string) => {
    setPath(next);
    setSelectedId(focusId);
    location.current?.focus();
  };
  return <Modal title="Workflow 흐름도" size="settings" onClose={onClose}
    footer={<Link href="/local-flows" isExternalLink newTabLabel="(새 탭)" hasUnderline>외부 프로젝트 흐름도</Link>}>
    <section className={styles.shell}>
      <nav aria-label="흐름도 위치" ref={location} tabIndex={-1} className={styles.path}>
        <ol>{crumbs.map((name, depth) => <li key={depth}>
          {depth === level ? <strong aria-current="location">{name}</strong>
            : <button type="button" className={styles.neighbor} onClick={() => navigate(path.slice(0, depth), path[depth])}>{name}</button>}
        </li>)}</ol>
      </nav>
      {selected ? <section className={styles.body}>
        <DraftDiagram key={JSON.stringify(path)} graph={current} selected={selected} onSelect={setSelectedId}/>
        <section className={styles.inspector} aria-label="선택한 블록">
          <small>{specFor(selected.type)?.name ?? selected.type}</small>
          <h3>{titleById(current, selected.id)}</h3>
          <p className={styles.summary}>{selected.type === 'control.branch' ? branchPredicate(selected) : nodeSummary(selected)}</p>
          {selected.graph && <button type="button" className="ws-btn" onClick={() => navigate([...path.slice(0,level), selected.id])}>내부 흐름도 열기</button>}
          <Connections graph={current} nodeId={selected.id} incoming onSelect={setSelectedId}/>
          <Connections graph={current} nodeId={selected.id} onSelect={setSelectedId}/>
        </section>
      </section> : <p className={styles.empty}>이 Workflow에는 블록이 없습니다.</p>}
    </section>
  </Modal>;
}
