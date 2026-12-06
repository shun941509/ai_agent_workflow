import assert from 'node:assert/strict';
import test from 'node:test';
import {parsePython} from '../src/domain/local-flow/python';

const parse = (text: string) => parsePython({path: 'handlers.py', text});

test('Python marks multiline calls at their call sites and preserves alternative tool paths', () => {
  const result = parse([
    'from openai import AsyncOpenAI',
    'from .tools import (find as search, lookup)',
    'client = AsyncOpenAI()',
    '@router.post("/ask")',
    'async def answer(question):',
    '    draft = await client.chat.completions.create(',
    '        messages=build_messages(question),',
    '    )',
    '    if draft.choices[0].message.tool_calls:',
    '        item = search(question)',
    '        return await client.responses.create(input=item)',
    '    elif question:',
    '        return draft',
    '    else:',
    '        return lookup(question)',
    '    client.responses.create(input="unreachable")',
  ].join('\r\n'));
  assert.deepEqual({...result.imports}, {AsyncOpenAI:'openai.AsyncOpenAI', search:'.tools.find', lookup:'.tools.lookup'});
  const fn = result.functions.find(f => f.name === 'answer')!;
  assert.equal(fn.line, 5);
  assert.deepEqual(fn.events.slice(0, 2).map(e => [e.kind, e.line]), [['call', 7], ['model', 6]]);
  const guard = fn.events[2];
  assert.equal(guard.kind, 'branch');
  if (guard.kind !== 'branch') return;
  assert.match(guard.label, /AI가 선택/);
  assert.deepEqual(guard.yes.map(e => [e.kind, e.line]), [['call', 10], ['model', 11], ['return', 11]]);
  const other = guard.no[0];
  assert.equal(other.kind, 'branch');
  if (other.kind !== 'branch') return;
  assert.deepEqual(other.yes.map(e => e.line), [13]);
  assert.deepEqual(other.no.map(e => e.line), [15, 15]);
});

test('Python ignores strings and comments and reports dynamically dispatched operations without invoking them', () => {
  const result = parse([
    'import anthropic as vendor',
    'class Handler:',
    '    def ask(self, client: vendor.Anthropic, tools, name):',
    '        """client.messages.create(',
    '        bogus())"""',
    '        prompt = "client.messages.create()" # another.fake()',
    "        result = client.messages.create(messages=self.format(prompt))",
    '        if name: return tools[name]()',
    '        return result',
    '        dead()',
  ].join('\n'));
  const events = result.functions[0].events;
  assert.deepEqual(events.map(e => [e.kind, e.line]), [['call', 7], ['model', 7], ['branch', 8], ['return', 9]]);
  assert.equal(events[0].kind === 'call' && events[0].target, 'Handler.format');
  assert.ok(events[2].kind === 'branch' && events[2].yes[0].kind === 'dynamic');
});

test('Python distinguishes SDK receivers and keeps exception handlers as possible call sites', () => {
  const result = parse([
    'from twilio.rest import Client',
    'from anthropic import Anthropic',
    'client = Client()',
    'model = Anthropic()',
    'def send():',
    '    client.messages.create(body="hello")',
    '    try:',
    '        return model.messages.create(messages=[])',
    '    except RuntimeError:',
    '        fallback()',
  ].join('\n'));
  const events = result.functions[0].events;
  assert.deepEqual(events.map(e => e.kind), ['call', 'dynamic']);
  assert.ok(events[1].kind === 'dynamic');
  assert.deepEqual(events[1].possible?.map(e => [e.kind, e.line]), [['model', 8], ['call', 10]]);
});

test('Python records per-function imports, concrete comparison labels and raises that end a branch', () => {
  const result = parse([
    'def ask(mode):',
    '    from .helpers import answer as run',
    '    if mode == "blocked":',
    '        raise ValueError(mode)',
    '    return run()',
  ].join('\n'));
  const fn = result.functions[0];
  assert.equal(fn.imports?.run, '.helpers.answer');
  const [guard] = fn.events;
  assert.ok(guard.kind === 'branch');
  assert.equal(guard.label, 'mode == "blocked"');
  const raised = guard.yes.at(-1);
  assert.ok(raised?.kind === 'dynamic' && raised.stops);
});

test('Python parameters shadow imported model functions, SDK clients and same-named helpers', () => {
  const result = parse([
    'from litellm import completion',
    'from openai import OpenAI',
    'client = OpenAI()',
    'def render(): return "global"',
    'def handle(completion, client, render):',
    '    completion()',
    '    client.responses.create()',
    '    return render()',
  ].join('\n'));
  const events = result.functions.find(fn => fn.name === 'handle')!.events;
  assert.equal(events.some(e => e.kind === 'model'), false);
  assert.ok(events.every(e => e.kind !== 'call' || !e.target));
});

test('Python class methods read an SDK client established by the constructor', () => {
  const result = parse([
    'from openai import OpenAI',
    'class Assistant:',
    '    def __init__(self):',
    '        self.client = OpenAI()',
    '    def answer(self, question):',
    '        return self.client.responses.create(input=question)',
  ].join('\n'));
  const fn = result.functions.find(item => item.name === 'Assistant.answer')!;
  assert.deepEqual(fn.events.map(e => [e.kind, e.line]), [['model', 6], ['return', 6]]);
});

test('asyncio.gather and its imported aliases retain sibling call sites without claiming an order', () => {
  for (const [moduleImport, gather] of [
    ['import asyncio', 'asyncio.gather'],
    ['from asyncio import gather as together', 'together'],
  ]) {
    const result = parse([
      moduleImport,
      'from openai import AsyncOpenAI',
      'client = AsyncOpenAI()',
      'async def compare():',
      '    prepare()',
      '    replies = await ' + gather + '(',
      '        client.responses.create(input="left"),',
      '        client.responses.create(input="right"),',
      '    )',
      '    return replies',
    ].join('\n'));
    const events = result.functions[0].events;
    assert.deepEqual(events.map(e => [e.kind, e.line]), [['call', 5], ['dynamic', 6], ['return', 10]]);
    assert.ok(events[1].kind === 'dynamic');
    assert.deepEqual(events[1].possible?.map(e => [e.kind, e.line]), [['model', 7], ['model', 8]]);
  }
});
