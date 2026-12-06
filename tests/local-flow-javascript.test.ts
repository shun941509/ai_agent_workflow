import assert from 'node:assert/strict';
import test from 'node:test';
import {parseJavaScript} from '../src/domain/local-flow/javascript';

test('TS parses an imported SDK alias, a conditional tool dispatch and one-based evidence', () => {
  const source = [
    "import {generateText as generate} from 'ai';",
    "import {search as find} from './knowledge.js';",
    'export const answer = async (question: string) => {',
    '  const response = await generate({',
    '    prompt: question, tools: registry,',
    '  });',
    '  if (response.toolCalls.length) {',
    '    const name = await find(question);',
    '    return registry[name](question);',
    '  }',
    '  return response.text;',
    '};',
  ].join('\r\n');
  const parsed = parseJavaScript({path: 'src/answer.ts', text: source});
  assert.equal(parsed.imports.find, './knowledge.js#search');
  const [fn] = parsed.functions;
  assert.deepEqual([fn.name, fn.line], ['answer', 3]);
  assert.deepEqual(fn.events.map(step => [step.kind, step.line]), [['model', 4], ['branch', 7], ['return', 11]]);
  const guard = fn.events[1];
  assert.ok(guard.kind === 'branch');
  assert.match(guard.label, /AI가 선택/);
  assert.deepEqual(guard.yes.map(step => [step.kind, step.line]), [['call', 8], ['dynamic', 9], ['return', 9]]);
  assert.deepEqual(guard.no, []);
});

test('JS ignores inert source text and deferred callbacks, follows CommonJS named imports', () => {
  const source = [
    "const {streamText: run} = require('ai');",
    'exports.ask = async function (q) {',
    '  // client.chat.completions.create({});',
    "  const docs = 'client.chat.completions.create()';",
    '  const optionalCallback = () => client.chat.completions.create({});',
    '  return run({prompt: q});',
    '  client.chat.completions.create({});',
    '};',
  ].join('\n');
  const parsed = parseJavaScript({path: 'app.cjs', text: source});
  const ask = parsed.functions.find(fn => fn.name === 'ask')!;
  assert.deepEqual(ask.events.map(step => [step.kind, step.line]), [['model', 6], ['return', 6]]);
});

test('JSX handler uses static route literal and preserves expression order in branch arms', () => {
  const source = [
    "import * as ai from 'ai';",
    "app.post('/summary', async (req, res) => {",
    '  return req.body.long',
    '    ? res.send(await ai.generateText(req.body))',
    '    : res.send(<em>Short</em>);',
    '});',
  ].join('\n');
  const parsed = parseJavaScript({path: 'routes.jsx', text: source});
  const fn = parsed.functions.find(fn => fn.name === 'POST /summary')!;
  const guard = fn.events[0];
  assert.ok(guard.kind === 'branch');
  assert.deepEqual(guard.yes.map(step => [step.kind, step.line]), [['model', 4], ['call', 4]]);
  assert.deepEqual(guard.no.map(step => [step.kind, step.line]), [['call', 5]]);
  assert.equal(guard.line, 3);
});

test('model detection distinguishes a known SDK client from ordinary message APIs', () => {
  const source = [
    "import Anthropic from '@anthropic-ai/sdk';",
    'const client = new Anthropic();',
    'export default async function ask(params) {',
    "  await inbox.messages.create({subject:'hello'});",
    '  return client.messages.create(params);',
    '}',
  ].join('\n');
  const fn = parseJavaScript({path: 'ask.mjs', text: source}).functions.find(fn => fn.isDefault)!;
  assert.equal(fn.name, 'ask');
  assert.deepEqual(fn.events.map(step => [step.kind, step.line]), [['call', 4], ['model', 5], ['return', 5]]);
  assert.throws(() => parseJavaScript({path: 'broken.ts', text: 'export function {'}));
});

test('concurrent calls and exception handling retain source anchors without claiming a fixed order', () => {
  const source = [
    "import {generateText} from 'ai';",
    'export async function both() {',
    '  return await Promise.all([',
    '    generateText({prompt: "A"}),',
    '    generateText({prompt: "B"}),',
    '  ]);',
    '}',
    'export async function recover() {',
    '  try { return await generateText({prompt: "C"}); }',
    '  catch (error) { throw error; }',
    '  finally { await notify(); }',
    '}',
  ].join('\n');
  const [both, recover] = parseJavaScript({path: 'concurrent.js', text: source}).functions;
  const batch = both.events[0], guarded = recover.events[0];
  assert.ok(batch.kind === 'dynamic' && guarded.kind === 'dynamic');
  assert.deepEqual(batch.possible?.map(event => [event.kind, event.line]), [['model', 4], ['model', 5]]);
  assert.deepEqual(guarded.possible?.map(event => [event.kind, event.line]), [['model', 9], ['call', 11]]);
});

test('a function parameter and local binding can shadow an imported model function', () => {
  const source = [
    "import {generateText} from 'ai';",
    'export function injected(generateText) { return generateText(); }',
    'export function custom() { const generateText = () => 42; return generateText(); }',
  ].join('\n');
  const {functions} = parseJavaScript({path: 'custom.ts', text: source});
  assert.deepEqual(functions.flatMap(fn => fn.events.map(event => event.kind)), ['return', 'return']);
});

test('model calls nested under a Promise map or a continuation remain discoverable', () => {
  const source = [
    "import {generateText} from 'ai';",
    'export function batch(items) {',
    '  return Promise.all(items.map(item => generateText(item)));',
    '}',
    'export function resume(promise) {',
    '  return promise.then(item => generateText(item));',
    '}',
  ].join('\n');
  const parsed = parseJavaScript({path: 'jobs.js', text: source});
  for (const fn of parsed.functions) {
    const region = fn.events[0];
    assert.ok(region.kind === 'dynamic');
    assert.deepEqual(region.possible?.filter(candidate => candidate.kind === 'model').map(candidate => candidate.line),
      [fn.name === 'batch' ? 3 : 6]);
  }
});
