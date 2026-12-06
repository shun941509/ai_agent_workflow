import assert from 'node:assert/strict';
import test from 'node:test';
import {parseJavaScript} from '../src/domain/local-flow/javascript';
import {parsePython} from '../src/domain/local-flow/python';
import type {FlowEvent} from '../src/domain/local-flow/types';

function runs(events: FlowEvent[]): unknown[] {
  return events.flatMap((event): unknown[] => {
    if (event.kind === 'branch') return [...runs(event.yes), ...runs(event.no)];
    if (event.agentRun) return [[event.line, event.agentRun]];
    return runs(event.possible ?? []);
  });
}

test('Python names the actual execution site after declarations and keeps both branch arms', () => {
  const result = parsePython({path:'app.py', text:[
    'from agents import Agent as Role, Runner as Execute',
    'from .team import reviewer as review',
    'writer = Role(name="Writer")',
    'if __name__ == "__main__":',
    '    draft = Execute.run_sync(starting_agent=writer, input="draft")',
    '    if needs_review(draft):',
    '        Execute.run_sync(',
    '            starting_agent=review, input=draft.final_output)',
    '    else: Execute.run_sync(pick(), input="x")',
  ].join('\r\n')});
  assert.equal(result.functions.length, 1);
  const [main] = result.functions;
  assert.equal(main.name, '<module>');
  assert.equal(main.line, 4);
  assert.deepEqual(runs(main.events), [[5,{ref:'writer'}], [7,{ref:'review'}], [9,{}]]);
  const gate = main.events.find(e => e.kind === 'branch');
  assert.ok(gate?.kind === 'branch' && gate.yes.some(e => e.kind === 'branch'));
});

test('Python distinguishes starting an async run from just creating its coroutine', () => {
  const {functions} = parsePython({path:'service.py', text:[
    'import agents as sdk',
    'from asyncio import run as start, gather, create_task',
    'async def handle(chosen):',
    '    unused = sdk.Runner.run(never_started, "x")',
    '    await sdk.Runner.run(chosen, "x")',
    '    await gather(sdk.Runner.run(related.one, "x"), sdk.Runner.run(two, "x"))',
    '    create_task(sdk.Runner.run(three, "x"))',
    'start(sdk.Runner.run(root, "x"))',
  ].join('\n')});
  assert.deepEqual(runs(functions[0].events), [[5,{}],[6,{ref:'related.one'}],[6,{ref:'two'}],[7,{ref:'three',detached:true}]]);
  assert.deepEqual(runs(functions[1].events), [[8,{ref:'root'}]]);
});

test('Python ignores unrelated or rebound runners and keeps agent parameters unresolved', () => {
  const {functions} = parsePython({path:'shadow.py', text:[
    'from agents import Runner as SDK',
    'from other_package import Runner',
    'from .team import writer',
    'def rebound():',
    '    if flag: SDK = mock()',
    '    SDK.run_sync(writer, "x")',
    'def unrelated(): Runner.run_sync(writer, "x")',
    'def injected(writer): return SDK.run_sync(writer, "x")',
  ].join('\n')});
  assert.deepEqual(functions.map(fn => runs(fn.events)), [[],[],[[8,{}]]]);
});

test('TS identifies SDK runner imports, ordered awaits, returned promises and detached starts', () => {
  const {functions} = parseJavaScript({path:'app.ts', text:[
    "import {run as execute, Runner as Engine} from '@openai/agents';",
    "import * as team from './team.js';",
    'const runner = new Engine();',
    'export async function handle(retry: boolean) {',
    '  const draft = await runner.run(team.writer, "start");',
    '  if (retry) return execute(team.review, draft.finalOutput);',
    '  void execute(team.log, draft.finalOutput);',
    '  return execute(makeAgent(), draft.finalOutput);',
    '}',
    'await execute(team.writer, "one");',
    'if (enabled) await runner.run(team.review, "two");',
  ].join('\r\n')});
  assert.deepEqual(functions.map(fn => [fn.name, fn.line]), [['handle',4],['<module>',10]]);
  assert.deepEqual(runs(functions[0].events), [[5,{ref:'team.writer'}],[6,{ref:'team.review'}],
    [7,{ref:'team.log',detached:true}],[8,{}]]);
  assert.deepEqual(runs(functions[1].events), [[10,{ref:'team.writer'}],[11,{ref:'team.review'}]]);
});

test('JS Runner instances must come from a known constructor and a stable binding', () => {
  const {functions} = parseJavaScript({path:'service.mjs', text:[
    "import * as sdk from '@openai/agents';",
    'export function route(agent) {',
    '  const engine = new sdk.Runner();',
    '  return engine.run(agent, "x");',
    '}',
    'export function injected(sdk) { const engine = new sdk.Runner(); return engine.run(writer, "x"); }',
    'export function rebound() { let engine = new sdk.Runner(); engine = other; return engine.run(writer, "x"); }',
    'export function named() { function sdk() {} return sdk.run(writer, "x"); }',
    'export const choose = () => flag ? sdk.run(writer, "x") : sdk.run(reviewer, "x");',
  ].join('\n')});
  assert.deepEqual(functions.map(fn => runs(fn.events)), [[[4,{}]],[],[],[],[[9,{ref:'writer'}],[9,{ref:'reviewer'}]]]);
});

function methodCalls(events: FlowEvent[]): unknown[] {
  return events.flatMap((e): unknown[] => {
    if (e.kind === 'branch') return [...methodCalls(e.yes), ...methodCalls(e.no)];
    if (e.kind === 'call' && e.agentMethod) return [[e.target,e.line]];
    return methodCalls(e.possible ?? []);
  });
}

test('Python instance calls resolve to named methods only for stable local or module objects', () => {
  const {functions} = parsePython({path:'app.py',text:[
    'from .roles import WriterAgent as Author',
    'from . import reviews',
    'writer = Author()',
    'class CheckAgent:',
    '    def check(self, value): return value',
    'def entry():',
    '    checker: CheckAgent = CheckAgent()',
    '    review = reviews.ReviewAgent(config())',
    '    draft = writer.run()',
    '    checker.check(draft)',
    '    return review.revise(draft)',
    'def injected(writer): return writer.run()',
    'def mutable():',
    '    reviewer = Author()',
    '    if disabled: reviewer = replacement()',
    '    return reviewer.run()',
    'def factory():',
    '    candidate = Author().with_settings()',
    '    return candidate.run()',
    'def unpacked():',
    '    obj = Author()',
    '    obj, note = pair()',
    '    return obj.run()',
  ].join('\n')});
  assert.deepEqual(methodCalls(functions.find(f=>f.name === 'entry')!.events),[
    ['Author.run',9],['CheckAgent.check',10],['reviews.ReviewAgent.revise',11],
  ]);
  for (const name of ['injected','mutable','factory','unpacked'])
    assert.deepEqual(methodCalls(functions.find(f=>f.name === name)!.events),[]);
});

test('JS instances resolve imported aliases, module and function objects, excluding unproven receivers', () => {
  const {functions} = parseJavaScript({path:'app.ts',text:[
    "import {WriterAgent as Author} from './roles.js';",
    "import * as teams from './review.js';",
    'export default class CheckAgent { check(text: string) { return text; } }',
    'const writer = new Author();',
    'export async function entry() {',
    '  const checker = new CheckAgent();',
    '  const review = new teams.ReviewAgent(config);',
    '  const draft = await writer.run();',
    '  await checker.check(draft);',
    '  return review.revise(draft);',
    '}',
    'function injected(writer) { return writer.run(); }',
    'function mutable() { let obj = new Author(); obj = mock; return obj.run(); }',
    'function opaque(Author) { const obj = new Author(); return obj.run(); }',
    'function loop(pool) { for (const writer of pool) writer.run(); }',
    'function recover() { try { work(); } catch(writer) { writer.run(); } }',
  ].join('\n')});
  assert.deepEqual(methodCalls(functions.find(f=>f.name === 'entry')!.events),[
    ['Author.run',8],['CheckAgent.check',9],['teams.ReviewAgent.revise',10],
  ]);
  assert.equal(functions.find(f=>f.name === 'CheckAgent.check')!.isDefault,true);
  for (const name of ['injected','mutable','opaque','loop','recover'])
    assert.deepEqual(methodCalls(functions.find(f=>f.name === name)!.events),[]);
});

test('Python distinguishes an unused helper coroutine from a background task and a completed call', () => {
  const {functions} = parsePython({path:'jobs.py',text:[
    'from asyncio import run, create_task, gather',
    'async def worker(q): return q',
    'async def handle(q):',
    '    worker(q)',
    '    create_task(worker(q))',
    '    await create_task(worker(q))',
    '    await gather(worker(q), worker(q))',
    '    return await worker(q)',
    'run(handle("go"))',
  ].join('\n')});
  assert.equal(functions[0].async,true);
  const events = functions[1].events;
  const calls = events.filter(e => e.kind === 'call' && e.target === 'worker');
  assert.deepEqual(calls.map(e => e.kind === 'call' && [e.line,!!e.unjoined,!!e.background]),[
    [4,true,false], [5,true,true], [6,false,false], [8,false,false],
  ]);
  const group = events.find(e => e.kind === 'dynamic');
  assert.ok(group?.kind === 'dynamic' && group.possible?.every(e => e.kind === 'call' && !e.unjoined));
  assert.ok(functions[2].events.some(e => e.kind === 'call' && e.target === 'handle' && !e.unjoined));
});

test('JS async helpers and Promise groups retain the wait semantics shown by caller source', () => {
  const {functions} = parseJavaScript({path:'jobs.ts',text:[
    "import {run} from '@openai/agents';",
    'const worker = async (q) => run(writer,q);',
    'async function handle(q) {',
    '  worker(q);',
    '  await worker(q);',
    '  await Promise.all([run(writer,q),worker(q)]);',
    '  await Promise.race([run(writer,q),run(review,q)]);',
    '  Promise.any([run(writer,q),run(review,q)]);',
    '  return worker(q);',
    '}',
  ].join('\n')});
  assert.deepEqual(functions.map(f => f.async),[true,true]);
  const events = functions[1].events;
  assert.deepEqual(events.flatMap(e => e.kind === 'call' && e.target === 'worker' ? [[e.line,!!e.unjoined]] : []),
    [[4,true],[5,false],[9,false]]);
  const groups = events.filter(e => e.kind === 'dynamic');
  assert.deepEqual(groups.map(e => e.kind === 'dynamic' && [e.label,!!e.background]),[
    ['Promise.all · 모든 작업의 성공을 기다림',false],['Promise.race · 가장 먼저 끝난 결과를 기다림',false],['Promise.any · 백그라운드 시작',true],
  ]);
  for (const group of groups) assert.ok(group.kind === 'dynamic'
    && group.possible?.length === 2 && group.possible.every(e => e.kind === 'call' && !e.unjoined && !e.agentRun?.detached));
});
