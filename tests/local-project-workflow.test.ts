import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeProject } from '../src/domain/local-flow/analyze';
import { loadFlowExamples } from '../src/domain/local-flow/examples';

test('the actual request handler controls when the second agent runs and which answer returns', async () => {
  for (const example of (await loadFlowExamples()).filter(e => e.id === 'project' || e.id === 'typescript')) {
    const {features, warnings} = analyzeProject(example.files);
    assert.deepEqual(warnings, []);
    const [flow] = features;
    assert.equal(flow.kind, 'workflow');
    const [writer, reviewer] = flow.nodes.filter(n => n.kind === 'agent');
    const condition = flow.nodes.find(n => n.kind === 'branch')!;
    assert.match(condition.label, /환불/);
    const edge = (from:string, to:string) => flow.edges.find(e => e.from === from && e.to === to);
    if (example.id === 'project') {
      const [entry, input, call] = flow.nodes;
      assert.deepEqual([entry.kind, input.kind, call.kind], ['entry', 'input', 'call']);
      assert.ok(edge(entry.id, input.id) && edge(input.id, call.id) && edge(call.id, writer.id));
      assert.equal(flow.nodes.at(-1)?.kind, 'output');
      assert.ok(flow.nodes.filter(n => n.kind === 'return').every(n => edge(n.id, flow.nodes.at(-1)!.id)));
    } else assert.ok(edge(flow.nodes[0].id, writer.id));
    assert.ok(edge(writer.id, condition.id));
    assert.equal(edge(condition.id, reviewer.id)?.label, '참');
    assert.equal(edge(condition.id, reviewer.id)?.line, condition.line);
    const no = flow.edges.find(e => e.from === condition.id && e.label === '거짓')!;
    assert.equal(flow.nodes.find(n => n.id === no.to)?.kind, 'return');
    assert.equal(edge(writer.id, reviewer.id), undefined);
    assert.equal(edge(reviewer.id, no.to), undefined);
    const line = (path:string, n:number) => example.files.find(f => f.path === path)!.text.split(/\r?\n/)[n-1];
    for (const node of [writer, reviewer]) {
      assert.match(line(node.path, node.line), /(?:Runner\.)?run\(/);
      assert.match(line(node.definition!.path, node.definition!.line), /Agent\(/);
      assert.ok(node.description);
    }
    if (example.id === 'project') {
      const tool = flow.nodes.find(n => n.kind === 'tool')!;
      const link = edge(writer.id, tool.id)!;
      assert.equal(link.label, '사용 가능한 도구');
      assert.match(line(link.path!, link.line!), /tools=\[lookup_policy\]/);
      assert.equal(edge(tool.id, condition.id), undefined);
    }
  }
});

test('explicit handoff candidates are scoped to their own runner invocation, including cycles', () => {
  const {features} = analyzeProject([{path:'app.py', text:[
    'from agents import Agent, Runner',
    'b = Agent(name="B")', 'a = Agent(name="A", handoffs=[b])', 'b.handoffs = [a]',
    'def meet(question):',
    '    first = Runner.run_sync(a, question)',
    '    second = Runner.run_sync(a, first.final_output)',
    '    return second.final_output',
  ].join('\n')}]);
  const [flow] = features;
  assert.equal(flow.kind, 'workflow');
  const [a1, a2] = flow.nodes.filter(n => n.label === 'A');
  const [b1, b2] = flow.nodes.filter(n => n.label === 'B');
  const out = (from:string, to:string) => flow.edges.find(e => e.from === from && e.to === to);
  assert.equal(out(a1.id, b1.id)?.line, 3);
  assert.equal(out(b2.id, a2.id)?.line, 4);
  assert.equal(out(a1.id, b2.id), undefined);
  assert.equal(out(b1.id, flow.nodes.at(-1)!.id), undefined);
  assert.equal(out(b1.id, a2.id)?.label, '실행 결과');
});

test('role files alone have no executable workflow, and a detached launch does not gate the next call', () => {
  assert.ok(analyzeProject([{path:'roles.py',text:'from agents import Agent\na=Agent(name="A")'}]).features.every(f => f.kind !== 'workflow'));
  const {features} = analyzeProject([{path:'main.ts', text:[
    "import { Agent, run } from '@openai/agents';",
    "const a = new Agent({name:'A'}); const b = new Agent({name:'B'});",
    'export async function handle(q:string) {', '  void run(a, q);', '  return await run(b, q);', '}',
  ].join('\n')}]);
  const [flow] = features;
  assert.equal(flow.kind, 'workflow');
  const [a, b] = flow.nodes.filter(n => n.kind === 'agent');
  assert.equal(flow.edges.some(e => e.from === a.id && e.to === b.id), false);
  assert.match(flow.edges.find(e => e.to === a.id)!.label!, /기다리지 않고/);
});

test('custom Agent classes in separate files run in the order established by their caller', () => {
  for (const files of [[
    {path:'agents_impl.py', text:[
      'import openai', 'class DraftAgent:', '    def run(self, q):',
      '        return openai.responses.create(model="test", input=q)',
      'class ReviewAgent:', '    def check(self, q):',
      '        return openai.responses.create(model="test", input=q)',
    ].join('\n')},
    {path:'entry.py', text:[
      'from agents_impl import ReviewAgent, DraftAgent', 'review = ReviewAgent()', 'draft = DraftAgent()',
      'def answer(q):', '    a = draft.run(q)', '    return review.check(a)',
    ].join('\n')},
  ], [
    {path:'roles.ts', text:[
      "import {generateText} from 'ai';",
      'export class DraftAgent { run(q:string) { return generateText({prompt:q}); } }',
      'export default class ReviewAgent { check(q:string) { return generateText({prompt:q}); } }',
    ].join('\n')},
    {path:'entry.ts', text:[
      "import Review, {DraftAgent} from './roles.js';", 'const review = new Review();', 'const draft = new DraftAgent();',
      'export async function answer(q:string) {', '  const a = await draft.run(q);',
      '  return await review.check(a.text);', '}',
    ].join('\n')},
  ]]) {
    const [flow] = analyzeProject(files).features;
    assert.equal(flow.kind, 'workflow');
    assert.equal(flow.name, 'answer');
    assert.deepEqual(flow.nodes.filter(n => n.kind === 'agent').map(n => [n.label,n.line,n.definition?.path]), [
      ['DraftAgent.run',5,files[0].path], ['ReviewAgent.check',6,files[0].path],
    ]);
    assert.equal(flow.nodes.filter(n => n.kind === 'model').length, 2);
  }
});

test('a coroutine object does not run its Agent; a JS async helper can start without delaying the caller', () => {
  const python = analyzeProject([{path:'work.py', text:[
    'from agents import Agent, Runner', 'a = Agent(name="A")', 'b = Agent(name="B")',
    'async def worker(q):', '    return await Runner.run(a,q)',
    'async def main(q):', '    worker(q)', '    return await Runner.run(b,q)',
  ].join('\n')}]);
  const main = python.features.find(f => f.name === 'main')!;
  assert.deepEqual(main.nodes.filter(n => n.kind === 'agent').map(n => n.label), ['B']);
  const js = analyzeProject([{path:'work.ts', text:[
    "import { Agent, run } from '@openai/agents';", "const a = new Agent({name:'A'}); const b = new Agent({name:'B'});",
    'async function worker(q) {return await run(a, q)}',
    'async function main(q) {worker(q); return await run(b, q)}',
  ].join('\n')}]).features.find(f => f.name === 'main')!;
  const b = js.nodes.find(n => n.label === 'B')!;
  assert.deepEqual(js.edges.filter(e => e.to === b.id).map(e => e.from), [js.nodes[0].id]);
  assert.ok(js.edges.some(e => e.label?.includes('기다리지 않고')));
});
