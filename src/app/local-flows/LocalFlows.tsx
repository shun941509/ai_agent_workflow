'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { HStack, Layout, LayoutContent, LayoutPanel, VStack } from '@astryxdesign/core/Layout';
import { Heading, Text } from '@astryxdesign/core/Text';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { ArrowLeft, ArrowRight, Bot, FileCode2, FolderOpen, GitFork, ListTree, Workflow } from 'lucide-react';
import { readLocalFolder } from '../../domain/local-flow/files';
import type { Analysis, Feature, FlowEdge, FlowExample, FlowNode, SourceFile } from '../../domain/local-flow/types';
import type { WorkerResult } from './analysis.worker';
import { FlowDiagram, stepKind } from './FlowDiagram';
import LocalFlowGuide from './LocalFlowGuide';
import styles from './viewer.module.css';

type ProjectView = { title: string; files: SourceFile[]; result: Analysis };
type Selection = { feature: string; step: string; edge?: FlowEdge; incoming?: boolean };
const initialSelection: Selection = { feature: '', step: '' };

function firstStep(feature: Feature) {
  if (!feature.kind) return feature.nodes[0];
  const incoming = new Set(feature.edges.map(edge => edge.to));
  const next = new Map<string, string[]>();
  for (const edge of feature.edges) {
    if (!next.has(edge.from)) next.set(edge.from, []);
    next.get(edge.from)!.push(edge.to);
  }
  if (feature.kind === 'workflow') return feature.nodes.find(node => node.kind === 'entry')
    ?? feature.nodes.find(node => next.has(node.id) && !incoming.has(node.id))
    ?? feature.nodes[0];
  const byId = new Map(feature.nodes.map(node => [node.id, node]));
  // Follow an explicit entry or a connected starting step before considering an isolated role.
  const queue = feature.nodes.filter(node => node.kind === 'entry' || (next.has(node.id) && !incoming.has(node.id)));
  const seen = new Set(queue.map(node => node.id));
  for (const node of queue) {
    if (node.kind === 'agent') return node;
    for (const target of next.get(node.id) ?? []) {
      const child = byId.get(target);
      if (child && !seen.has(target)) { seen.add(target); queue.push(child); }
    }
  }
  return feature.nodes.find(node => node.kind === 'agent' && next.has(node.id))
    ?? feature.nodes.find(node => node.kind === 'agent') ?? feature.nodes[0];
}

function SourceExcerpt({ source, path, line, location = 'step' }: {
  source?: SourceFile; path: string; line: number; location?: 'step' | 'edge' | 'definition';
}) {
  const rows = source?.text.split(/\r\n|\n|\r/) ?? [];
  const start = Math.max(1, line - 3);
  const extension = path.split('.').at(-1)?.toLowerCase() ?? '';
  const languages: Record<string, string> = {
    py:'python', md:'markdown', json:'json', yml:'yaml', yaml:'yaml', toml:'plaintext',
  };
  const language = languages[extension] ?? (/^[cm]?tsx?$/.test(extension) ? 'typescript'
    : /^[cm]?jsx?$/.test(extension) ? 'javascript' : 'plaintext');
  return <VStack gap={2}>
    {location !== 'definition' && <code data-source-location={location === 'step' ? '' : undefined}
      data-edge-source-location={location === 'edge' ? '' : undefined} className={styles.location}>{path}:{line}</code>}
    {source && line > 0 && line <= rows.length ? <CodeBlock title={`원본 ${line}행`} width="100%"
      code={rows.slice(start - 1, line + 3).join('\n')} startLineNumber={start}
      highlightLines={[line]} hasLineNumbers hasLanguageLabel={false} hasCopyButton={false} language={language} isWrapped />
      : <Text as="p">이 위치의 원문을 읽을 수 없습니다.</Text>}
  </VStack>;
}

function Connections({ feature, edges, incoming = false, files, goTo, opened, toggle }: {
  feature: Feature; edges: FlowEdge[]; incoming?: boolean; files: SourceFile[]; goTo: (id: string) => void;
  opened?: FlowEdge; toggle: (edge: FlowEdge | undefined, incoming: boolean) => void;
}) {
  if (!edges.length) return null;
  const workflow = feature.kind === 'workflow';
  const title = workflow ? (incoming ? '이전 단계' : '다음 단계') : (incoming ? '받는 작업' : '보내는 작업');
  const sourceLabel = workflow ? '연결 근거' : '전달 근거';
  return <section aria-label={title} className={styles.handoffs}>
    <Text weight="semibold">{title}</Text>
    <ul className={styles.nextSteps}>{edges.map((edge, index) => {
      const neighbor = feature.nodes.find(item => item.id === (incoming ? edge.from : edge.to));
      if (!neighbor) return null;
      return <li key={index} data-handoff-from={edge.from} data-handoff-to={edge.to}>
        <button type="button" onClick={() => goTo(neighbor.id)} className={styles.jump}>
          {incoming ? <ArrowLeft size={14} aria-hidden="true"/> : <ArrowRight size={14} aria-hidden="true"/>}{neighbor.label}
        </button>
        {edge.label && <p className={styles.condition}>{edge.label}</p>}
        {edge.path && edge.line && <>
          <button type="button" data-edge-evidence="" className={styles.sourceToggle}
            aria-expanded={opened === edge} onClick={() => toggle(opened === edge ? undefined : edge, incoming)}>
            {sourceLabel} {opened === edge ? '접기' : '보기'}
          </button>
          {opened === edge && <SourceExcerpt source={files.find(file => file.path === edge.path)} path={edge.path} line={edge.line} location="edge"/>}
        </>}
      </li>;
    })}</ul>
  </section>;
}

function Evidence({ node, files, feature, goTo, choice, toggle }: {
  node: FlowNode; files: SourceFile[]; feature: Feature; goTo: (id: string) => void;
  choice: Selection; toggle: (edge: FlowEdge | undefined, incoming: boolean) => void;
}) {
  const next = feature.edges.filter(edge => edge.from === node.id);
  const previous = feature.kind ? feature.edges.filter(edge => edge.to === node.id) : [];
  const definition = node.definition;
  return <VStack gap={4} id="flow-evidence" tabIndex={-1} aria-label="선택한 단계의 근거" className={styles.evidence}>
    <HStack gap={2} vAlign="center"><FileCode2 size={18} aria-hidden="true"/><Heading level={3} accessibilityLevel={2}>근거 코드</Heading></HStack>
    <VStack gap={1}>
      <Text type="supporting" color="secondary">{stepKind(node)}</Text>
      <strong className={styles.nodeTitle}>{node.label}</strong>
      {node.description && <p className={styles.taskDescription}>{node.description}</p>}
    </VStack>
    <VStack gap={1}>
      {definition && <Text weight="semibold">호출 위치</Text>}
      <SourceExcerpt source={files.find(file => file.path === node.path)} path={node.path} line={node.line}/>
    </VStack>
    {definition && <details className={styles.definition}>
      <summary>정의 위치 <code data-definition-location="" className={styles.location}>{definition.path}:{definition.line}</code></summary>
      <SourceExcerpt source={files.find(file => file.path === definition.path)} {...definition} location="definition"/>
    </details>}
    {feature.kind ? <>
      <Connections feature={feature} edges={next} files={files} goTo={goTo} opened={choice.incoming ? undefined : choice.edge} toggle={toggle}/>
      <Connections feature={feature} edges={previous} incoming files={files} goTo={goTo} opened={choice.incoming ? choice.edge : undefined} toggle={toggle}/>
      {feature.kind === 'agents' && !next.length && !previous.length && <Text as="p" type="supporting" color="secondary">이 Agent와 작업을 주고받는 연결을 찾지 못했습니다.</Text>}
    </> : next.length > 0 && <VStack gap={1}>
      <Text weight="semibold">이어지는 단계</Text>
      <ul className={styles.nextSteps}>{next.map((edge, index) => {
        const target = feature.nodes.find(item => item.id === edge.to);
        return target && <li key={index}>
          <button type="button" onClick={() => goTo(target.id)} className={styles.jump}>
            <ArrowRight size={14} aria-hidden="true"/>
            {edge.label ? `${edge.label} · ${target.label}` : target.label}
          </button>
        </li>;
      })}</ul>
    </VStack>}
    <button className={styles.jump} type="button" onClick={() => goTo(node.id)}>
      <ArrowLeft size={14} aria-hidden="true"/>흐름도의 선택 단계로 돌아가기
    </button>
  </VStack>;
}

export default function LocalFlows({ examples, embedded = false }: { examples: FlowExample[]; embedded?: boolean }) {
  const PageRoot = embedded ? 'section' : 'main';
  const initialExample = useRef(examples[0]);
  const workspace = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const revision = useRef(0);
  const [view, setView] = useState<ProjectView | null>(null);
  const [choice, setChoice] = useState<Selection>(initialSelection);
  const [loading, setLoading] = useState('');
  const [error, setError] = useState('');
  const compactViewport = useMediaQuery('(max-width: 64rem)');
  const [compactWorkspace, setCompactWorkspace] = useState(false);
  const compact = embedded ? compactWorkspace : compactViewport;

  useEffect(() => {
    const area = workspace.current;
    if (!embedded || !area) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      // Keep the current panel layout while the Studio menu hides this page.
      if (width > 0) {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        setCompactWorkspace(width < 56 * rem);
      }
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, [embedded]);

  const open = useCallback(async (title: string, read: () => Promise<{ files: SourceFile[]; warnings: string[] }>, folder = false) => {
    const request = ++revision.current;
    worker.current?.terminate();
    worker.current = null;
    setLoading(title);
    setError('');
    setView(null);
    setChoice(initialSelection);
    try {
      const { files, warnings } = await read();
      if (request !== revision.current) return;
      if (!files.length) {
        setView({ title, files, result: { features: [], warnings } });
        setLoading('');
        return;
      }
      const display = (result:Analysis) => {
        if (request !== revision.current) return;
        setView({title, files, result:{...result, warnings:[...warnings, ...result.warnings]}});
        setLoading('');
      };
      const failed = (message:string) => {
        if (request !== revision.current) return;
        if (folder) display({features:[], warnings:[message]});
        else { setLoading(''); setError(message); }
      };
      let task:Worker;
      try { task = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type:'module' }); }
      catch { failed('정적 분석기를 시작할 수 없습니다.'); return; }
      worker.current = task;
      const finish = () => {
        task.terminate();
        if (worker.current === task) worker.current = null;
      };
      task.onmessage = ({ data }: MessageEvent<WorkerResult>) => {
        finish();
        if (request !== revision.current) return;
        if ('error' in data) failed(data.error);
        else display(data.result);
      };
      task.onerror = () => {
        finish();
        failed('정적 분석을 마치지 못했습니다.');
      };
      task.postMessage(files);
    } catch {
      if (request !== revision.current) return;
      worker.current?.terminate();
      worker.current = null;
      setLoading('');
      setError('프로젝트 파일을 읽지 못했습니다. 폴더에 접근할 수 있는지 확인한 뒤 다시 선택해 주세요.');
    }
  }, []);

  function showExample(example: FlowExample) {
    void open(example.label, async () => ({ files: example.files, warnings: [] }));
  }
  useEffect(() => {
    const first = initialExample.current;
    if (first) void open(first.label, async () => ({ files: first.files, warnings: [] }));
    return () => { revision.current++; worker.current?.terminate(); };
  }, [open]);

  function chooseFolder(event: ChangeEvent<HTMLInputElement>) {
    const entries = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    const title = entries[0]?.webkitRelativePath.split('/')[0] || '선택한 폴더';
    void open(title, () => readLocalFolder(entries), true);
  }

  const result = view?.result;
  const features = result?.features.filter(item => item.nodes.length > 0) ?? [];
  const workflows = features.filter(item => item.kind === 'workflow');
  const agentFlows = features.filter(item => item.kind === 'agents');
  const functions = features.filter(item => !item.kind);
  const feature = features.find(item => item.id === choice.feature) ?? workflows[0] ?? agentFlows[0] ?? functions[0];
  const selected = feature?.nodes.find(node => node.id === choice.step)
    ?? (feature && firstStep(feature));
  const selectStep = (step: string, edge?: FlowEdge, incoming = false) => {
    if (feature) setChoice({ feature: feature.id, step, edge, incoming });
  };
  const navLabel = '흐름도 목록';
  function featureList(items: Feature[], title: string, Icon: typeof Bot) {
    if (!items.length) return null;
    return <VStack gap={2}>
      <HStack gap={2} vAlign="center">
        <Icon size={18} aria-hidden="true"/>
        <Heading level={3} accessibilityLevel={2}>{title}</Heading>
      </HStack>
      <ul className={styles.features}>
        {items.map(item => <li key={item.id}>
          <button type="button" data-feature-id={item.id} data-feature-kind={item.kind ?? 'function'}
            aria-pressed={item.id === feature?.id} className={styles.featureButton}
            onClick={() => setChoice({ feature: item.id, step: '' })}>
            <strong>{item.name}</strong><code>{item.path}:{item.line}</code>
          </button>
        </li>)}
      </ul>
    </VStack>;
  }
  const secondary = <VStack gap={4}>
    {featureList(agentFlows, 'Agent 역할과 전달', Bot)}
    {featureList(functions, 'AI 기능 목록', ListTree)}
  </VStack>;
  const list = <VStack gap={4}>
    {featureList(workflows, '프로젝트 실행 흐름', Workflow)}
    {workflows.length > 0 && agentFlows.length + functions.length > 0 ? <details className={styles.secondaryFlows}>
      <summary>역할과 개별 기능 보기</summary>{secondary}
    </details> : secondary}
  </VStack>;
  const flow = feature && selected && <VStack gap={2}>
    <HStack gap={2} vAlign="center" wrap="wrap">
      <GitFork size={18} aria-hidden="true"/><Heading level={3} accessibilityLevel={2}>{feature.name}</Heading>
      <Text type="supporting" color="secondary">{feature.nodes.length}단계</Text>
      <a className={styles.evidenceLink} href="#flow-evidence">근거 코드로 이동</a>
    </HStack>
    <FlowDiagram key={feature.id} feature={feature} selected={selected.id} selectedEdge={choice.edge} onSelect={(id, edge) => {
      selectStep(id, edge);
      if (compact) requestAnimationFrame(() => document.getElementById('flow-evidence')?.focus());
    }}/>
  </VStack>;
  const evidence = view && feature && selected && <Evidence key={JSON.stringify([feature.id,selected.id])}
    feature={feature} node={selected} files={view.files} choice={choice} toggle={(edge, incoming) => selectStep(selected.id, edge, incoming)} goTo={id => {
    selectStep(id);
    document.querySelector<HTMLButtonElement>(`[data-step-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: false });
  }}/>;

  return <PageRoot className={styles.page} data-embedded={embedded || undefined} aria-labelledby="local-flows-title">
    {!embedded && <header className={styles.mast}>
      <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
        <HStack gap={2} vAlign="center"><Workflow size={21} aria-hidden="true"/><strong>Workflow Studio</strong></HStack>
        <a href="/" className={styles.back}><ArrowLeft size={15} aria-hidden="true"/> 작업실로 돌아가기</a>
      </HStack>
    </header>}
    <VStack as="section" gap={3} className={styles.project}>
      <Heading level={1} id="local-flows-title">외부 프로젝트 흐름도</Heading>
      <Text as="p">프로젝트 폴더를 열어 Agent의 호출 순서와 분기 조건을 확인하세요. 소스 분석은 이 PC에서 이루어집니다.</Text>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <input ref={input} type="file" multiple hidden {...{ webkitdirectory: '' }}
          aria-label="프로젝트 폴더 선택" onChange={chooseFolder}/>
        <Button label="프로젝트 폴더 선택" icon={<FolderOpen size={17}/>} variant="primary" onClick={() => input.current?.click()}/>
        <LocalFlowGuide/>
      </HStack>
      <HStack gap={2} vAlign="center" wrap="wrap">
        {examples.map(example => <Button key={example.id} label={example.label}
          onClick={() => showExample(example)} />)}
      </HStack>
    </VStack>
    <section ref={workspace} aria-label="프로젝트 분석" className={styles.workspace} aria-busy={Boolean(loading)}>
      {error && <p role="alert" className={styles.notice}>{error}</p>}
      <HStack gap={2} vAlign="center" wrap="wrap" role="status" className={styles.status}>
        {loading ? <Text>{loading} 분석 중…</Text> : view && <>
          <FolderOpen size={16} aria-hidden="true"/><strong>{view.title}</strong>
          <Text color="secondary" type="supporting">분석 파일 {view.files.length}개 · 프로젝트 실행 흐름 {workflows.length}개</Text>
        </>}
      </HStack>
      {result && result.warnings.length > 0 && <details className={styles.notice}>
        <summary>분석 안내 {result.warnings.length}건</summary>
        <ul>{result.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
      </details>}
      {view && !feature && <VStack className={styles.empty} gap={2} align="start">
        <Heading level={2}>{view.files.length ? '인식된 Agent 또는 AI 기능이 없습니다' : '분석할 소스 파일이 없습니다'}</Heading>
        <Text as="p">{view.files.length ? 'Agent 정의나 모델 호출이 있는 폴더를 선택하세요. 작성 방식에 따라 일부 흐름은 분석 범위 밖에 있을 수 있습니다.' : 'Studio에서 내보낸 Agent의 압축을 푼 폴더나 Agent 설정, Python, TypeScript, JavaScript 소스가 있는 폴더를 선택하세요.'}</Text>
      </VStack>}
      {feature && !workflows.length && <Text as="p" type="supporting" color="secondary" className={styles.scopeNote}>
        선택한 파일에서 Agent 실행의 시작점을 확인할 수 없어, 소스에서 찾은 {agentFlows.length ? '역할과 전달 관계' : 'AI 기능'}를 표시합니다.
      </Text>}
      {feature && (compact ? <VStack className={styles.compact} gap={4}>
        <nav aria-label={navLabel}>{list}</nav>{flow}<aside aria-label="근거 코드">{evidence}</aside>
      </VStack> : <Layout height="auto" padding={0} className={styles.panes}
        start={<LayoutPanel label={navLabel} role="navigation" width="clamp(12rem, 17cqi, 18rem)" padding={4} hasDivider>{list}</LayoutPanel>}
        content={<LayoutContent padding={4} isScrollable={false}>{flow}</LayoutContent>}
        end={<LayoutPanel label="근거 코드" role="complementary" width="clamp(19rem, 30cqi, 32rem)" padding={4} hasDivider>{evidence}</LayoutPanel>}
      />)}
    </section>
  </PageRoot>;
}
