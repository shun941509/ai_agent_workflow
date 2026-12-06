import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {strFromU8,unzipSync} from 'fflate';
import {connectBlocks,createBlock} from '../src/domain/graph';
import {readStudioAgents} from '../src/domain/local-flow/studio-agents';
import type {Feature,SourceFile} from '../src/domain/local-flow/types';
import type {Graph} from '../src/domain/types';
import {buildAgentZip} from '../src/server/agent-zip';

function extract(zip:Uint8Array, prefix=''):SourceFile[] {
  return Object.entries(unzipSync(zip)).map(([name,bytes]) => ({path:prefix + name,text:strFromU8(bytes)}));
}

function branchFiles(split:boolean) {
  // Deliberately store the agents in a different order from the actual connections.
  const graph:Graph = {nodes:[
    createBlock('agent.delegate',{id:'human',title:'사람에게 문의',config:{role:'상담 담당'}}),
    createBlock('agent.delegate',{id:'triage',title:'요청 분류',config:{role:'접수 담당'}}),
    createBlock('control.branch',{id:'route',title:'긴급 확인',config:{path:'priority',operator:'equals',expected:'urgent'}}),
    createBlock('ai.single_task',{id:'bot',title:'자동 응답'}),
    createBlock('ai.single_task',{id:'isolated',title:'독립 작업',config:{instruction:split ? '가'.repeat(7000) : '검토'}}),
  ],edges:[]};
  graph.edges.push(...connectBlocks(graph,'triage','route',[{kind:'flow',out:'next',input:'in'}]));
  graph.edges.push(...connectBlocks(graph,'route','human',[{kind:'flow',out:'yes',input:'in'}]));
  graph.edges.push(...connectBlocks(graph,'route','bot',[{kind:'flow',out:'no',input:'in'}]));
  graph.edges.push(...connectBlocks(graph,'bot','triage',[{kind:'flow',out:'next',input:'in'}]));
  graph.edges.push(...connectBlocks(graph,'bot','isolated',[{kind:'data',out:'value',input:'input'}]));
  return extract(buildAgentZip({title:'접수',graph,resources:[],files:[]}),'apps/helpdesk/');
}

function connections(feature:Feature) {
  const label = new Map(feature.nodes.map(node => [node.id,node.label]));
  return feature.edges.map(edge => [label.get(edge.from),label.get(edge.to),edge.label]);
}

for (const split of [false,true]) test('Studio ' + (split?'분할':'단일') + ' 내보내기의 명시된 담당자·분기·순환과 실제 근거 줄을 가져온다',() => {
  const files = branchFiles(split);
  assert.equal(files.some(f => f.path.endsWith('/workflow/index.md')),split);
  const unrelated = {path:'apps/helpdesk/agents/other.md',text:'# 별도 Agent'};
  const result = readStudioAgents([unrelated,...files.reverse()]);
  assert.deepEqual(result.warnings,[]);
  assert.equal(result.features.length,1);
  const [feature] = result.features;
  assert.equal(feature.kind,'agents');
  assert.equal(feature.name,'접수');
  const branch = feature.nodes.find(node => node.kind === 'branch')!;
  assert.match(branch.label,/priority.*같음.*urgent/);
  assert.deepEqual(new Set(feature.nodes.filter(node => node.kind === 'agent').map(node => node.label)),
    new Set(['접수 담당','상담 담당','자동 응답','독립 작업']));
  assert.deepEqual(new Set(connections(feature).map(route => route.join('|'))),new Set([
    ['접수 담당',branch.label,''].join('|'),[branch.label,'상담 담당','맞음'].join('|'),
    [branch.label,'자동 응답','그 밖의 경우'].join('|'),['자동 응답','접수 담당',''].join('|'),
  ]));
  const line = (path:string,n:number) => files.find(file => file.path === path)!.text.split('\n')[n-1];
  const role = feature.nodes.find(node => node.label === '상담 담당')!;
  assert.match(role.path,/apps\/helpdesk\/agents\/wf-/);
  assert.match(line(role.path,role.line),/^## step-\d+ · 사람에게 문의/);
  const bot = feature.nodes.find(node => node.label === '자동 응답')!;
  assert.match(line(bot.path,bot.line),/^#{1,3} 자동 응답/);
  for (const edge of feature.edges) assert.match(line(edge.path!,edge.line!),/^- 실행 경로 — /);
  assert.equal(result.consumed.has(unrelated.path),false);
  assert.ok(files.filter(file => /\.(codex|claude|opencode)\/agents\//.test(file.path)).every(file => result.consumed.has(file.path)));
});

for (const name of ['parallel-team','step-workflow']) test('기존 ' + name + ' ZIP에서 팀의 병렬 인계와 합류를 보존한다',() => {
  const files = extract(readFileSync(new URL('../artifacts/agent-zip-audit/' + name + '.zip',import.meta.url)));
  const {features,warnings} = readStudioAgents(files);
  assert.deepEqual(warnings,[]);
  const [feature] = features;
  const agents = feature.nodes.filter(node => node.kind === 'agent' && node.path.startsWith('agents/'));
  assert.equal(agents.length,2);
  const srcA = feature.edges.find(edge => edge.to === agents[0].id);
  const srcB = feature.edges.find(edge => edge.to === agents[1].id);
  const outA = feature.edges.find(edge => edge.from === agents[0].id);
  const outB = feature.edges.find(edge => edge.from === agents[1].id);
  assert.ok(srcA && srcB && outA && outB);
  assert.equal(srcA.from,srcB.from);
  assert.equal(outA.to,outB.to);
  assert.ok(feature.edges.some(edge => edge.label === '하위 설계 시작'));
});

test('같은 이름의 외부 AGENTS.md와 역할을 Studio 프로젝트로 오인하지 않는다',() => {
  assert.deepEqual(readStudioAgents([{path:'AGENTS.md',text:'# Agent\n## 블록과 연결\n### 설계'},
    {path:'agents/a.md',text:'# A'}]),{features:[],warnings:[],consumed:new Set()});
});

test('단계 파일이 빠진 경우 확인 가능한 Agent는 유지하고 끊긴 경로를 알린다',() => {
  const files = branchFiles(true).filter(file => !file.path.endsWith('step-002.md'));
  const {features,warnings} = readStudioAgents(files);
  assert.ok(features[0].nodes.some(node => node.label === '자동 응답'));
  assert.ok(warnings.some(warning => warning.includes('step-002.md')));
  assert.ok(features[0].edges.every(edge => features[0].nodes.some(node => node.id === edge.to)));
});

test('역할 내부 설계의 호출과 복귀가 바깥 담당자의 다음 인계에 연결된다',() => {
  const nested:Graph = {nodes:[
    createBlock('input.user_request',{id:'begin'}),
    createBlock('ai.single_task',{id:'internal',title:'견적 계산'}),
    createBlock('output.answer',{id:'finish'}),
  ],edges:[]};
  nested.edges.push(...connectBlocks(nested,'begin','internal'),...connectBlocks(nested,'internal','finish'));
  const graph:Graph = {nodes:[
    createBlock('agent.delegate',{id:'parent',config:{role:'접수 담당'},graph:nested}),
    createBlock('agent.delegate',{id:'follow',config:{role:'비용 검토'}}),
  ],edges:[]};
  graph.edges.push(...connectBlocks(graph,'parent','follow'));
  const files = extract(buildAgentZip({title:'견적',graph,resources:[],files:[]}));
  const result = readStudioAgents(files);
  assert.deepEqual(result.warnings,[]);
  const [feature] = result.features;
  const entry = feature.edges.find(edge => edge.label === '하위 설계 시작');
  assert.ok(entry && entry.path?.startsWith('agents/'));
  assert.match(files.find(file => file.path === entry.path)!.text.split('\n')[entry.line!-1],/^- \[.*\]\(\.\.\//);
  const edges = connections(feature);
  assert.ok(edges.some(([from,to]) => from === '견적 계산' && to === '비용 검토'));
  assert.ok(!edges.some(([from,to]) => from === '접수 담당' && to === '비용 검토'));
});

test('실행 단계가 없는 Studio 폴더는 빈 흐름도 대신 경고를 돌려준다',() => {
  const files = extract(buildAgentZip({title:'빈 폴더',graph:{nodes:[],edges:[]},resources:[],files:[]}));
  const result = readStudioAgents(files);
  assert.equal(result.features.length,0);
  assert.ok(result.warnings.length);
});
