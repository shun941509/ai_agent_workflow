import assert from 'node:assert/strict';
import test from 'node:test';
import {readCodeAgents} from '../src/domain/local-flow/code-agents';
import type {Feature} from '../src/domain/local-flow/types';

function links(graph:Feature) {
  const names=new Map(graph.nodes.map(node => [node.id,node.label]));
  return graph.edges.map(edge => [names.get(edge.from),names.get(edge.to),edge.label,edge.path,edge.line]);
}

test('Python binds real SDK imports, multiline handoffs, enablement and original evidence', () => {
  const {features,warnings}=readCodeAgents([
    {path:'pkg/start.py',text:[
      'from agents import Agent as Role, handoff as give',
      'from .reviewer import checker as reviewer',
      '# skipped = Role(name="ghost")',
      'text = """fake = Role(name=\'ghost\')"""',
      'writer = Role(',
      '    name="Writer",',
      '    handoffs=[',
      '        give(agent=reviewer, is_enabled=requires_review),',
      '        give(agent=reviewer, is_enabled=False),',
      '    ],',
      ')',
      'writer.handoffs.append(writer)',
    ].join('\n')},
    {path:'pkg/reviewer.py',text:'import agents as sdk\nchecker = sdk.Agent(name="Checker")'},
    {path:'other/reviewer.py',text:'from agents import Agent\nchecker = Agent(name="Checker")'},
  ]);
  assert.deepEqual(warnings,[]);
  assert.equal(features.length,2);
  const graph=features.find(f=>f.edges.length)!;
  assert.equal(graph.kind,'agents');
  assert.deepEqual(graph.nodes.map(n=>[n.label,n.kind,n.path,n.line]),[
    ['Writer','agent','pkg/start.py',5],['Checker','agent','pkg/reviewer.py',2],
  ]);
  assert.deepEqual(links(graph),[
    ['Writer','Checker','AI가 선택 · requires_review','pkg/start.py',8],
    ['Writer','Writer','AI가 선택','pkg/start.py',12],
  ]);
});

test('ES modules follow named aliases to the actual export and preserve a post-declaration cycle', () => {
  const {features,warnings}=readCodeAgents([
    {path:'src/agents.ts',text:[
      'import * as sdk from "@openai/agents";',
      'import { reviewer as audit } from "./reviewer.js";',
      'const writer = new sdk.Agent({',
      '  name: "Writer", handoffs: [',
      '    sdk.handoff(audit, { isEnabled: allowAudit }),',
      '  ],',
      '});',
      'audit.handoffs = [writer];',
    ].join('\n')},
    {path:'src/reviewer.ts',text:'import { Agent as Role } from "@openai/agents";\nexport const reviewer = new Role({name:"Reviewer"});'},
    {path:'src/fake.js',text:'import { Agent } from "another-agents-lib"; const imitation = new Agent({name:"Imitation"});'},
  ]);
  assert.deepEqual(warnings,[]);
  assert.equal(features.length,1);
  assert.deepEqual(links(features[0]),[
    ['Writer','Reviewer','AI가 선택 · allowAudit','src/agents.ts',5],
    ['Reviewer','Writer','AI가 선택','src/agents.ts',8],
  ]);
  assert.equal(features[0].nodes.find(n=>n.label==='Reviewer')?.line,2);
});

test('Python LangGraph records explicit routes, condition results, cycles and isolated steps', () => {
  const path='flow.py';
  const report=readCodeAgents([{path,text:[
    'from langgraph.graph import StateGraph as Builder, START, END',
    'flow = Builder(State)',
    'flow.add_node("write", write_content)',
    'flow.add_node("audit", audit_content)',
    'flow.add_node("idle", idle)',
    'flow.add_edge(START, "write")',
    'flow.add_edge("write", "audit")',
    'flow.add_conditional_edges("audit", decide, {',
    '  "revise": "write",',
    '  "finish": END,',
    '})',
  ].join('\n')}]);
  assert.deepEqual(report.warnings,[]);
  assert.deepEqual(links(report.features[0]),[
    ['시작','write',undefined,path,6],['write','audit',undefined,path,7],
    ['audit','write','decide → revise',path,9],['audit','종료','decide → finish',path,10],
  ]);
  assert.equal(report.features[0].nodes.find(n=>n.label==='idle')?.line,5);
});

test('JavaScript fluent graph preserves dynamic routes and keeps independent graphs separate', () => {
  const path='graphs.js';
  const {features,warnings}=readCodeAgents([{path,text:[
    'import { StateGraph as Flow, START } from "@langchain/langgraph";',
    'const first = new Flow(schema)',
    '  .addNode("a", stepA)',
    '  .addNode("b", stepB)',
    '  .addEdge(START, "a")',
    '  .addConditionalEdges("a", route, { proceed: "b" })',
    '  .addConditionalEdges("b", pickAtRuntime);',
    'const second = new Flow(schema).addNode("a", differentStep);',
  ].join('\n')}]);
  assert.deepEqual(warnings,[]);
  assert.equal(features.length,2);
  assert.deepEqual(links(features[0]),[
    ['시작','a',undefined,path,5],
    ['a','b','route → proceed',path,6],
    ['b','실행 시 결정 · pickAtRuntime','pickAtRuntime',path,7],
  ]);
  assert.deepEqual(features[1].edges,[]);
});

test('runtime handoffs and local homonyms do not create speculative edges', () => {
  const {features,warnings}=readCodeAgents([
    {path:'a.py',text:'from agents import Agent\na = Agent(name="A", handoffs=choose())\nb = Agent(name="B", handoffs=[unknown])'},
    {path:'b.py',text:'from agents import Agent\nunknown = Agent(name="B")'},
  ]);
  assert.equal(features.length,2);
  assert.ok(features.every(graph=>!graph.edges.length));
  assert.equal(warnings.length,2);
});

test('Python skips shadowed SDK imports and ambiguous reassigned agent bindings', () => {
  const {features,warnings}=readCodeAgents([
    {path:'shadow.py',text:'from agents import Agent\nclass Agent:\n    pass\nx = Agent(name="Fake")'},
    {path:'rebind.py',text:'from agents import Agent\na = Agent(name="A")\nb = Agent(handoffs=[a])\na = something_else()'},
  ]);
  assert.equal(features.length,1);
  assert.deepEqual(features[0].nodes.map(node=>node.label),['b']);
  assert.deepEqual(features[0].edges,[]);
  assert.ok(warnings.some(message=>message.includes('다시 할당')));
});

test('Python named graph arguments preserve the condition result on the original line', () => {
  const path='graph.py';
  const {features}=readCodeAgents([{path,text:[
    'from langgraph.graph import StateGraph, END',
    'graph = StateGraph(State)',
    'graph.add_node(node="read", action=step)',
    'graph.add_conditional_edges(source="read", path=check, path_map={',
    '   True: END,',
    '   False: "read"})',
  ].join('\n')}]);
  assert.deepEqual(links(features[0]),[
    ['read','종료','check → True',path,5],['read','read','check → False',path,6],
  ]);
});

test('long fluent JS graphs retain their first 180 nodes and never emit dangling edges', () => {
  const source=['import {StateGraph} from "@langchain/langgraph";','const flow = new StateGraph(schema)'];
  for (let i=0; i<225; i++) {
    source.push('  .addNode("step'+i+'", run)');
    if (i) source.push('  .addEdge("step'+(i-1)+'", "step'+i+'")');
  }
  const {features,warnings}=readCodeAgents([{path:'many.js',text:source.join('\n')}]);
  assert.equal(features.length,1);
  assert.equal(features[0].nodes.length,180);
  assert.equal(features[0].edges.length,179);
  const ids=new Set(features[0].nodes.map(n=>n.id));
  assert.ok(features[0].edges.every(edge=>ids.has(edge.from) && ids.has(edge.to)));
  assert.ok(warnings.some(message=>message.includes('180')));
});

test('LangGraph fan-in requires all listed predecessors and anchors each incoming edge', () => {
  const path='join.py';
  const {features,warnings}=readCodeAgents([{path,text:[
    'from langgraph.graph import StateGraph',
    'flow = StateGraph(State)',
    'flow.add_node("draft", draft)',
    'flow.add_node("review", review)',
    'flow.add_node("publish", publish)',
    'flow.add_edge([',
    '  "draft",',
    '  "review",',
    '], "publish")',
    'flow.add_edge(["draft", unknown], "publish")',
  ].join('\n')}]);
  assert.deepEqual(links(features[0]),[
    ['draft','publish','draft, review 모두 완료',path,7],
    ['review','publish','draft, review 모두 완료',path,8],
  ]);
  assert.equal(warnings.length,1);
  assert.match(warnings[0],/join\.py:10/);
});

test('Python and TypeScript retain guard call text and prioritize connected entry agents', () => {
  for (const [path,source,condition] of [
    ['rules.py',[
      'from agents import Agent, handoff',
      'idle = Agent(name="Idle")',
      'r = Agent(name="Review")',
      'main = Agent(name="Main", handoffs=[',
      '    handoff(r, is_enabled=enabled_for(\'review\'))',
      '])',
    ],"enabled_for('review')"],
    ['rules.ts',[
      'import { Agent, handoff } from "@openai/agents";',
      'const idle = new Agent({name:"Idle"});',
      'const r = new Agent({name:"Review"});',
      'const main = new Agent({name:"Main", handoffs:[',
      '  handoff(r, {isEnabled: enabledFor("review")})',
      ']});',
    ],'enabledFor("review")'],
  ] as const) {
    const {features,warnings}=readCodeAgents([{path,text:source.join('\r\n')}]);
    assert.deepEqual(warnings,[]);
    assert.equal(features[0].name,'Agent 전달 · Main');
    assert.equal(features[0].nodes[0].label,'Main');
    assert.deepEqual(links(features[0]),[['Main','Review','AI가 선택 · '+condition,path,5]]);
  }
});
