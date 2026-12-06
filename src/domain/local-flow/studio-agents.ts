import {catalog} from '../catalog';
import type {Feature, FlowEdge, FlowNode, SourceFile} from './types';

interface Row {text:string; line:number}
interface EntryLink {target:string;path:string;line:number}
interface Stage {
  key:string;
  file:SourceFile;
  title:string;
  type:string;
  blockId:string;
  line:number;
  rows:Row[];
  starts:EntryLink[];
  split:boolean;
  anchor?:string;
  scope:string;
  node:FlowNode;
  routes:FlowEdge[];
}

const typeNames = new Map(catalog.map(def => [def.name, def.type]));
const entries = new Set(['input.user_request','file.input','control.trigger']);
const terminals = new Set(['output.answer','control.terminate']);
const agents = new Set(['agent.task','ai.single_task','agent.team','agent.delegate','agent.handoff','agent.create_dynamic','agent.coordinate','agent.select_candidate']);
const conditions = new Set(['control.branch','ai.classify','control.parallel','control.join','control.loop','approval.action','quality.evidence']);
const maxNodes = 180;
const maxEdges = 800;
const physicalLines = (text:string) => text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
const dirname = (path:string) => path.slice(0,path.lastIndexOf('/') + 1);

function stageKind(type:string):FlowNode['kind'] {
  if (agents.has(type)) return 'agent';
  if (conditions.has(type)) return 'branch';
  if (entries.has(type)) return 'entry';
  if (terminals.has(type)) return 'return';
  return 'call';
}

// Only exporter headings followed by a catalog block signature start a stage.
function readStages(file:SourceFile, split:boolean, featureId:string):Stage[] {
  const stages:Stage[] = [];
  const lines = physicalLines(file.text);
  const heading = split ? '# ' : '### ';
  let active = split || lines[0].startsWith('# 공유 하위 Workflow · ');
  let current:Stage | undefined;
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i];
    if (!split && text === '## 연결 자료') break;
    if (text === '## 블록과 연결') active = true;
    if (!active) continue;
    if (text.startsWith(heading) && (!split || i === 0)) {
      let j = i + 1;
      while (j < lines.length && (!lines[j] || lines[j].startsWith('[이 단계의 실행 준비]('))) j++;
      const metadata = /^(.+?) · (.+)$/.exec(lines[j] ?? '');
      const type = metadata && typeNames.get(metadata[1]);
      if (type && metadata) {
        const key = JSON.stringify([featureId,file.path,i+1]);
        const title = text.slice(heading.length);
        const node = {id:key, kind:stageKind(type), label:title, path:file.path, line:i+1};
        const anchor = /^<a id="(step-\d+)"><\/a>$/.exec(lines[i-2] ?? '')?.[1];
        current = {key,file,title,type,blockId:metadata[2],line:i+1,rows:[],starts:[],split,anchor,scope:'',node,routes:[]};
        stages.push(current);
        i = j;
        continue;
      }
    }
    current?.rows.push({text,line:i+1});
  }
  return stages;
}

function setting(rows:Row[], name:string) {
  const prefix = '- ' + name + ' — ';
  return rows.find(row => row.text.startsWith(prefix))?.text.slice(prefix.length);
}

function entryLinks(rows:Row[], heading:string, path:string):EntryLink[] {
  const links:EntryLink[] = [];
  let active = false;
  for (const row of rows) {
    if (row.text.startsWith('#')) active = row.text === heading;
    if (!active) continue;
    const match = /^- \[.*\]\(([^()]+)\)$/.exec(row.text);
    if (!match) continue;
    const directory = dirname(path);
    const target = match[1].startsWith('../')
      ? dirname(directory.slice(0,-1)) + match[1].slice(3) : directory + match[1];
    links.push({target,path,line:row.line});
  }
  return links;
}

function anchorRole(stage:Stage, prefix:string, files:Map<string,SourceFile>, consumed:Set<string>, warnings:Set<string>) {
  const row = stage.rows.find(row => row.text.includes(' 호출할 역할은 ['));
  const assignment = row && /호출할 역할은 \[([^\]]+)\]\((?:\.\.\/)?agents\/([^/()]+\.md)\)입니다\. 작업 번호 `(step-\d+)`/.exec(row.text);
  if (!assignment) return;
  const [,id,name,key] = assignment;
  const role = files.get(prefix + 'agents/' + name);
  for (const path of ['.codex/agents/' + id + '.toml','.claude/agents/' + id + '.md','.opencode/agents/' + id + '.md']) {
    if (files.has(prefix + path)) consumed.add(prefix + path);
  }
  if (!role) {
    warnings.add(stage.file.path + ':' + row!.line + '에서 참조한 역할 파일을 찾을 수 없습니다 (' + name + ').');
    return;
  }
  consumed.add(role.path);
  const roleLines = physicalLines(role.text);
  stage.node.label = roleLines[0].replace(/^# /,'').trim() || stage.title;
  const assignmentPage = files.get(prefix + 'workflow/assignment-' + key + '.md');
  const source = assignmentPage ?? role;
  const lines = assignmentPage ? physicalLines(assignmentPage.text) : roleLines;
  const index = lines.findIndex(line => line.startsWith('## ' + key + ' · '));
  if (index >= 0) {
    consumed.add(source.path);
    stage.node.path = source.path;
    stage.node.line = index + 1;
    const rows:Row[] = [];
    for (let i=index+1; i<lines.length && !lines[i].startsWith('## '); i++) rows.push({text:lines[i],line:i+1});
    stage.starts = entryLinks(rows,'### 이 역할의 하위 설계',source.path);
  } else {
    stage.node.path = role.path;
    stage.node.line = 1;
  }
}

function compactRoutes(stages:Stage[], path:string, warnings:Set<string>):Pick<Feature,'nodes'|'edges'> {
  const byId = new Map(stages.map(stage => [stage.key,stage]));
  const incoming = new Map<string,number>();
  for (const stage of stages) for (const edge of stage.routes) incoming.set(edge.to,(incoming.get(edge.to) ?? 0)+1);
  const keep = new Set(stages.filter(stage => {
    const n = incoming.get(stage.key) ?? 0;
    if (stage.node.kind === 'agent' || stage.node.kind === 'branch' || stage.node.kind === 'entry') return true;
    if (n === 0 && stage.routes.length === 0) return stage.node.kind === 'return';
    return n !== 1 || stage.routes.length !== 1 || Boolean(stage.routes[0].label);
  }).map(stage => stage.key));
  // A closed loop of ordinary steps may have no entry, exit or named role.
  const checked = new Set<string>();
  for (const stage of stages) {
    const visited = new Set<string>();
    let next:Stage | undefined = stage;
    while (next && !keep.has(next.key) && !checked.has(next.key) && next.routes.length === 1) {
      if (visited.has(next.key)) { keep.add(next.key); break; }
      visited.add(next.key);
      next = byId.get(next.routes[0].to);
    }
    for (const key of visited) checked.add(key);
  }
  const visible = stages.filter(s => keep.has(s.key));
  const nodes = visible.slice(0,maxNodes).map(s => s.node);
  if (visible.length > maxNodes) warnings.add(path + '의 흐름도는 최대 ' + maxNodes + '단계까지 표시합니다.');
  const displayed = new Set(nodes.map(node => node.id));
  const edges:FlowEdge[] = [];
  for (const stage of stages) {
    if (!displayed.has(stage.key)) continue;
    for (const edge of stage.routes) {
      let to = edge.to;
      while (!keep.has(to)) {
        const next = byId.get(to)?.routes[0];
        if (!next) break;
        to = next.to;
      }
      if (!displayed.has(to)) continue;
      if (edges.length === maxEdges) {
        warnings.add(path + '의 흐름도는 최대 ' + maxEdges + '개 연결까지 표시합니다.');
        return {nodes,edges};
      }
      edges.push({...edge,to});
    }
  }
  return {nodes,edges};
}

function readExport(root:SourceFile, files:Map<string,SourceFile>, consumed:Set<string>, warnings:Set<string>):Feature {
  const prefix = dirname(root.path);
  const id = 'studio:' + root.path;
  const index = files.get(prefix + 'workflow/index.md');
  const split = !/^## 블록과 연결\r?$/m.test(root.text);
  const stages = split ? [] : readStages(root,false,id);
  consumed.add(root.path);
  if (split) {
    if (index) consumed.add(index.path);
    else warnings.add(root.path + '의 workflow/index.md를 찾을 수 없어 선택한 단계 파일만 표시합니다.');
    const paths = index
      ? [...new Set([...index.text.split('## 연결 자료')[0].matchAll(/^- .*\]\((step-\d+\.md)\)\s*$/gm)].map(match => prefix + 'workflow/' + match[1]))]
      : [...files.keys()].filter(path => path.startsWith(prefix + 'workflow/') && /^step-\d+\.md$/.test(path.slice((prefix+'workflow/').length)));
    for (const path of paths) {
      const file = files.get(path);
      if (!file) { warnings.add(path + ' 단계 파일을 찾을 수 없습니다.'); continue; }
      consumed.add(path);
      stages.push(...readStages(file,true,id));
    }
  }
  const editions = new Map<string,SourceFile>();
  for (const file of files.values()) {
    if (dirname(file.path) !== prefix + 'workflow/' || !/^# 공유 하위 Workflow · /.test(file.text)) continue;
    consumed.add(file.path);
    editions.set(file.path,file);
    if (!split) stages.push(...readStages(file,false,id));
  }
  const names = new Map<string,Stage[]>();
  const byFile = new Map<string,Stage>();
  for (const stage of stages) {
    if (stage.split) byFile.set(stage.file.path,stage);
    if (stage.anchor) byFile.set(stage.file.path + '#' + stage.anchor,stage);
    stage.starts = entryLinks(stage.rows,'## 하위 설계 시작',stage.file.path);
    anchorRole(stage,prefix,files,consumed,warnings);
    if (stage.starts.length || stage.rows.some(row => row.text.startsWith('이 블록의 하위 설계에 입력값과'))) {
      const existing = names.get(stage.title) ?? [];
      existing.push(stage);
      names.set(stage.title,existing);
    }
  }
  const children = new Map<Stage,Stage[]>();
  const siblings = new Map<string,Stage[]>();
  for (const stage of stages) {
    stage.scope = /^공유 하위 Workflow .+?판 \([\d.]+\) \/ /.exec(stage.title)?.[0] ?? '';
    let i = stage.title.lastIndexOf(' / ');
    while (i !== -1) {
      const parentTitle = stage.title.slice(0,i);
      const parents = names.get(parentTitle);
      if (parents?.length) {
        stage.scope = parentTitle + ' / ';
        if (parents.length === 1) {
          const list = children.get(parents[0]) ?? [];
          list.push(stage);
          children.set(parents[0],list);
        } else warnings.add(root.path + '에 이름이 같은 하위 설계가 있어 호출 관계 일부를 확인할 수 없습니다.');
        break;
      }
      if (i === 0) break;
      i = stage.title.lastIndexOf(' / ',i-1);
    }
    const lookup = JSON.stringify([stage.title,stage.blockId]);
    const candidates = siblings.get(lookup) ?? [];
    candidates.push(stage);
    siblings.set(lookup,candidates);
    if (stage.node.path === stage.file.path) stage.node.label = stage.title.slice(stage.scope.length);
    if (stage.type === 'control.branch') {
      const predicate = ['비교할 항목','비교 방식','비교 기준'].map(name => setting(stage.rows,name)).filter(Boolean).join(' ');
      if (predicate) stage.node.label += ' (' + predicate + ')';
    }
  }
  const incoming = new Set<string>();
  for (const stage of stages) {
    let routes = !stage.split;
    for (const row of stage.rows) {
      if (stage.split && row.text.startsWith('## ')) routes = row.text === '## 다음 연결';
      const match = routes && /^- (실행 경로|실패 경로) — (.+?) → (.+)$/.exec(row.text);
      if (!match) continue;
      let target:Stage | undefined;
      let note:string | undefined;
      if (stage.split) {
        const linked = /\]\((step-\d+\.md)\)(?: · (.*))?$/.exec(match[3]);
        if (linked) { target = byFile.get(prefix + 'workflow/' + linked[1]); note = linked[2]; }
      } else {
        const inline = /^(.+) \(([^,]+), [^)]+\)(?: · (.*))?$/.exec(match[3]);
        if (inline) {
          const found = siblings.get(JSON.stringify([stage.scope + inline[1],inline[2]]));
          if (found?.length === 1) target = found[0];
          note = inline[3];
        }
      }
      if (!target) { warnings.add(stage.file.path + ':' + row.line + '의 실행 경로 대상을 확인할 수 없습니다.'); continue; }
      const label = [match[2] !== '작업 후' ? match[2] : undefined,note].filter(Boolean).join(' · ') || undefined;
      stage.routes.push({from:stage.key,to:target.key,label,path:stage.file.path,line:row.line});
      incoming.add(target.key);
    }
  }
  // Children finish at their caller's continuation. Keep failed and cancelled terminals separate.
  // Resolve outer callers first, so a nested caller can inherit the outer return path.
  for (const owner of stages.filter(stage => stage.starts.length || children.has(stage)).sort((a,b) => a.scope.length - b.scope.length)) {
    const nested = children.get(owner) ?? [];
    const starts:FlowEdge[] = [];
    for (const ref of owner.starts) {
      const start = byFile.get(ref.target);
      if (start) starts.push({from:owner.key,to:start.key,label:'하위 설계 시작',path:ref.path,line:ref.line});
      else warnings.add(ref.path + ':' + ref.line + '의 하위 시작 단계를 찾을 수 없습니다.');
    }
    if (!owner.starts.length) {
      const evidence = owner.rows.find(row => row.text.startsWith('이 블록의 하위 설계에 입력값과'));
      if (evidence) for (const start of nested.filter(s => entries.has(s.type) && !incoming.has(s.key))) {
        starts.push({from:owner.key,to:start.key,label:'하위 설계 시작',path:owner.file.path,line:evidence.line});
      }
    }
    if (!starts.length) continue;
    const isFailure = (edge:FlowEdge) => edge.label?.startsWith('이 작업의 실패가 확정됐을 때만');
    const continuation = owner.routes.filter(edge => !isFailure(edge));
    owner.routes = [...owner.routes.filter(isFailure),...starts];
    for (const end of nested.filter(s => terminals.has(s.type))) {
      const ret = end.rows.find(row => /하위 작업을 마치면 결과를 |현재 항목의 종료값을 |이 대상의 결과를 |현재 호출 기록의 복귀 위치에 /.test(row.text));
      if (!ret) continue;
      for (const edge of continuation) end.routes.push({...edge,from:end.key});
      if (owner.type === 'control.loop') end.routes.push({from:end.key,to:owner.key,label:'남은 항목',path:end.file.path,line:ret.line});
    }
  }
  // A shared body has per-invocation return sites. Draw the continuation on the
  // caller; linking the shared terminal to all callers would invent cross-call paths.
  for (const stage of stages) {
    const row = stage.rows.find(r => r.text.startsWith('[공유 저장판의 시작 단계]('));
    if (!row) continue;
    const target = /\]\((?:workflow\/)?([^/()]+\.md)\)/.exec(row.text)?.[1];
    const edition = target && editions.get(prefix + 'workflow/' + target);
    if (!edition) { warnings.add(stage.file.path + ':' + row.line + '에서 공유 저장판을 찾을 수 없습니다.'); continue; }
    const startLinks:string[] = [];
    for (const line of physicalLines(edition.text)) {
      if (line.startsWith('### ')) break;
      const link = /^- \[.*\]\((#step-\d+|step-\d+\.md)\)$/.exec(line);
      if (link) startLinks.push(link[1]);
    }
    const starts = startLinks.map(link => byFile.get(link.startsWith('#') ? edition.path + link : dirname(edition.path) + link));
    if (!starts.length || starts.some(start => !start)) warnings.add(edition.path + '에서 공유 저장판의 시작 단계를 확인할 수 없습니다.');
    for (const edge of stage.routes) {
      if (!edge.label?.startsWith('이 작업의 실패가 확정됐을 때만')) edge.label = ['저장판 반환 후',edge.label].filter(Boolean).join(' · ');
    }
    for (const start of starts) if (start) stage.routes.push({from:stage.key,to:start.key,label:'저장판 호출',path:stage.file.path,line:row.line});
  }
  if (!stages.length) warnings.add(root.path + '에서 읽을 수 있는 실행 단계가 없습니다.');
  const title = physicalLines(root.text)[0].replace(/^#\s+/,'');
  return {id,kind:'agents',name:title,path:root.path,line:1,...compactRoutes(stages,root.path,warnings)};
}

export function readStudioAgents(input:SourceFile[]):{features:Feature[];warnings:string[];consumed:Set<string>} {
  const files = new Map(input.map(file => {
    const path = file.path.replaceAll('\\','/');
    return [path,{...file,path}] as const;
  }));
  const consumed = new Set<string>();
  const warnings = new Set<string>();
  const features:Feature[] = [];
  for (const root of files.values()) {
    if (!/(?:^|\/)AGENTS\.md$/.test(root.path) || !root.text.includes('사용자가 작업을 요청하면 시작 블록에 입력을 전달하세요.') ||
        !/(?:^## 블록과 연결\r?$|\]\(workflow\/index\.md\))/m.test(root.text)) continue;
    const feature = readExport(root,files,consumed,warnings);
    if (feature.nodes.length) features.push(feature);
    else warnings.add(root.path + '에서 확인할 수 있는 Agent와 실행 경로가 없습니다.');
  }
  return {features,warnings:[...warnings],consumed};
}
