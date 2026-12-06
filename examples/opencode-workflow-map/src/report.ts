import { createHash } from 'node:crypto';
import { box, geometry } from '../../../src/domain/local-flow/diagram-layout';
import type { Analysis, Feature, FlowNode, SourceFile } from '../../../src/domain/local-flow/types';
import { interaction } from './report-interaction';
import { style } from './report-style';

const kindNames: Record<FlowNode['kind'], string> = {
  agent: 'Agent', entry: '시작', input: '입력', output: '출력', model: '모델 호출',
  tool: '도구 호출', dynamic: '실행 시 결정', branch: '조건 분기', call: '함수 호출', return: '반환',
};

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function featureTitle(feature: Feature) {
  const prefix = feature.kind === 'workflow' ? '프로젝트 실행' : feature.kind === 'agents' ? 'Agent 전달' : '기능';
  return feature.name.startsWith(prefix + ' · ') ? feature.name : `${prefix} · ${feature.name}`;
}

function renderGraph(feature: Feature, featureIndex: number) {
  const diagram = geometry(feature);
  const edgeIndices = new Map(feature.edges.map((edge, index) => [edge, index]));
  const names = new Map(feature.nodes.map(node => [node.id, node.label]));
  const marker = `arrow-${featureIndex}`;
  const arrows = diagram.edges.map(({ edge, route, label, labelX, labelY, anchor }) => {
    const condition = label || (edge.optional ? '조건부' : '');
    const full = [names.get(edge.from), '→', names.get(edge.to), condition].filter(Boolean).join(' ');
    const short = Array.from(condition);
    const caption = short.length > 16 ? short.slice(0, 15).join('') + '…' : condition;
    return `<g data-edge="${edgeIndices.get(edge)}" class="edge${edge.optional ? ' optional' : ''}" role="button" tabindex="0" aria-pressed="false" aria-label="${escapeHtml(full)}">
      <title>${escapeHtml(full)}</title><path class="hit" d="${route}"/><path class="wire" d="${route}" marker-end="url(#${marker})"/>
      ${condition ? `<text x="${labelX}" y="${labelY}" text-anchor="${anchor}">${escapeHtml(caption)}</text>` : ''}
    </g>`;
  }).join('');
  const nodes = feature.nodes.map((node, index) => {
    const pos = diagram.positions.get(node.id)!;
    const type = kindNames[node.kind];
    return `<foreignObject x="${pos.x}" y="${pos.y}" width="${box.width}" height="${box.height}"><button xmlns="http://www.w3.org/1999/xhtml" type="button" data-node="${index}" class="node ${node.kind}" aria-pressed="false" title="${escapeHtml(node.label)}"><small>${type}</small><strong>${escapeHtml(node.label)}</strong></button></foreignObject>`;
  }).join('');
  return `<template id="graph-${featureIndex}"><svg xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${escapeHtml(featureTitle(feature))}" width="${diagram.width}" height="${diagram.height}" viewBox="0 0 ${diagram.width} ${diagram.height}"><defs><marker id="${marker}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L8 4 L0 8 z"/></marker></defs>${arrows}${nodes}</svg></template>`;
}

interface Excerpt {
  path: string;
  line: number;
  start: number;
  lines: string[];
}

export function renderReport(projectName: string, files: SourceFile[], analysis: Analysis): string {
  const byPath = new Map(files.map(file => [file.path, file.text]));
  const split = new Map<string, string[]>();
  const anchors = new Map<string, Map<number, number>>();
  const excerpts: Excerpt[] = [];
  function evidence(path?: string, line?: number) {
    if (!path || line === undefined || !Number.isInteger(line) || line < 1) return null;
    const known = anchors.get(path) ?? new Map<number, number>();
    const cached = known.get(line);
    if (cached !== undefined) return cached;
    let lines = split.get(path);
    if (!lines) {
      lines = byPath.get(path)?.split(/\r\n|\n|\r/) ?? [];
      split.set(path, lines);
    }
    const start = Math.max(1, line - 2);
    const context = line <= lines.length ? lines.slice(start - 1, line + 2) : [];
    const index = excerpts.push({ path, line, start, lines: context.map(code =>
      code.length > 480 ? code.slice(0, 479) + '…' : code) }) - 1;
    known.set(line, index);
    anchors.set(path, known);
    return index;
  }
  const features = analysis.features.map(feature => {
    const nodes = feature.nodes.map(node => ({
      kind: kindNames[node.kind], label: node.label, description: node.description,
      source: evidence(node.path, node.line), definition: evidence(node.definition?.path, node.definition?.line),
    }));
    const nodeIndices = new Map(feature.nodes.map((node, index) => [node.id, index]));
    const edges = feature.edges.map(edge => ({
      from: nodeIndices.get(edge.from), to: nodeIndices.get(edge.to), label: edge.label, optional: edge.optional,
      source: evidence(edge.path, edge.line),
    }));
    const destinations = new Set(feature.edges.map(edge => edge.to));
    const sources = new Set(feature.edges.map(edge => edge.from));
    const entry = feature.nodes.find(node => node.kind === 'input' || node.kind === 'entry') ??
      feature.nodes.find(node => sources.has(node.id) && !destinations.has(node.id)) ??
      feature.nodes.find(node => sources.has(node.id)) ?? feature.nodes[0];
    return { name: feature.name, nodes, edges, entry: entry ? nodeIndices.get(entry.id) : null };
  });
  const data = JSON.stringify({ features, excerpts }).replace(/[<>&\u2028\u2029]/g, char =>
    '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
  const hash = createHash('sha256').update(interaction).digest('base64');
  const choices = analysis.features.map((feature, i) =>
    `<option value="${i}">${escapeHtml(featureTitle(feature))}</option>`).join('');
  const warningPanel = analysis.warnings.length ? `<details class="warnings"><summary>분석 참고 사항 (${analysis.warnings.length})</summary><ul>${analysis.warnings.map(warning => `<li>${escapeHtml(warning)}</li>`).join('')}</ul></details>` : '';
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(projectName)} · 외부 프로젝트 흐름도</title><style>${style}</style></head>
<body class="report"><header class="mast"><b>Workflow Studio</b><p>외부 프로젝트 흐름도</p></header>
<main><header class="project"><h1>${escapeHtml(projectName)}</h1><p>분석한 흐름 ${features.length}개</p></header>
${features.length ? `<section class="picker"><label for="feature-select">흐름 선택</label><select id="feature-select">${choices}</select></section>
<section class="workspace" aria-label="흐름도와 근거 코드"><section class="diagram-panel" aria-labelledby="graph-title"><header class="panel-title"><h2 id="graph-title">실행 흐름도</h2><nav aria-label="흐름도 도구"><a href="#inspector">근거 코드로 이동</a><button id="scale" type="button" aria-pressed="false">전체 보기</button></nav></header><figure id="diagram" tabindex="0" aria-label="흐름도 탐색"></figure><p class="hint">단계나 연결선을 선택하면 해당 근거 코드가 열립니다. 점선은 조건부 연결입니다.</p></section>
<aside id="inspector" tabindex="-1" aria-label="선택한 항목의 근거"></aside></section>` :
  '<section class="empty"><h2>확인된 흐름이 없습니다</h2><p>Agent 정의나 호출 코드가 들어 있는 프로젝트 폴더를 지정해 다시 분석해 주세요.</p></section>'}
${warningPanel}<noscript><p>흐름도와 근거 코드를 탐색하려면 브라우저에서 JavaScript 실행을 허용해 주세요.</p></noscript></main>
${analysis.features.map(renderGraph).join('')}<script type="application/json" id="report-data">${data}</script><script>${interaction}</script></body></html>`;
}
