import assert from 'node:assert/strict';
import test from 'node:test';
import {readCodeAgents} from '../src/domain/local-flow/code-agents';

test('Python runner scope binds the explicit agent, registered tool and handoff across files', () => {
  const result=readCodeAgents([
    {path:'service/entry.py',text:'from .team import intake as start'},
    {path:'service/team.py',text:[
      'from agents import Agent, handoff',
      'from .lookup import search as query',
      'tool_alias = query',
      'finish = Agent(name="마무리")',
      'intake = Agent(',
      '    name="접수",',
      '    instructions="""먼저 요청을 확인하고',
      '필요할 때 검색하세요.""" ,',
      '    tools=[',
      '        tool_alias,',
      '    ],',
      '    handoffs=[handoff(finish)],',
      ')',
    ].join('\n')},
    {path:'service/lookup.py',text:[
      'from agents import function_tool as register',
      '@register(name_override="기록 검색")',
      'async def search(query: str):',
      '    return query',
    ].join('\n')},
    {path:'other/team.py',text:'from agents import Agent\nintake=Agent(name="다른 프로젝트")'},
  ]);
  assert.deepEqual(result.warnings,[]);
  const start=result.resolveAgent('service/entry.py',{start:'.team.intake'},'start')!;
  assert.deepEqual([start.label,start.path,start.line,start.description],['접수','service/team.py',5,'먼저 요청을 확인하고\n필요할 때 검색하세요.']);
  const [tool]=result.agentTools.get(start.id)!;
  assert.deepEqual([tool.kind,tool.label,tool.path,tool.line],['tool','기록 검색','service/lookup.py',3]);
  assert.deepEqual(result.agentToolLinks.get(start.id),[{from:start.id,to:tool.id,label:'AI가 선택',path:'service/team.py',line:10}]);
  const [handoff]=result.agentRoutes.get(start.id)!;
  assert.equal(result.agentNodes.get(handoff.to)?.label,'마무리');
  assert.equal(result.resolveAgent('service/entry.py',{},'intake'),undefined);
  assert.equal(result.resolveAgent('service/team.py',{intake:'other.team.intake'},'intake')?.label,'다른 프로젝트');
});

test('TypeScript reuses scoped ES bindings, snapshots tool assignments and preserves registration anchors', () => {
  const result=readCodeAgents([
    {path:'app/start.ts',text:"import { run } from '@openai/agents'; import * as team from './team.js';"},
    {path:'app/team.ts',text:[
      "import {Agent, tool as register} from '@openai/agents';",
      "import {lookup as externalTool} from './external.js';",
      "const inline = register({name:'검토하기', execute: () => true});",
      "const actual = new Agent({name:'준비', instructions:'작업의 입력을 준비한다', tools: [externalTool]});",
      'actual.tools = [inline];',
      'actual.tools.push(externalTool);',
      'export const starter = actual;',
    ].join('\n')},
    {path:'app/external.ts',text:"import * as sdk from '@openai/agents';\nexport const lookup = sdk.tool({name:'조회', execute: () => 1});"},
    {path:'extra/team.ts',text:"import {Agent} from '@openai/agents'; export const starter=new Agent({name:'다른 Agent'});"},
  ]);
  assert.deepEqual(result.warnings,[]);
  const agent=result.resolveAgent('app/start.ts',{team:'./team.js#*'},'team.starter')!;
  assert.deepEqual([agent.label,agent.path,agent.line,agent.description],['준비','app/team.ts',4,'작업의 입력을 준비한다']);
  assert.deepEqual(result.agentTools.get(agent.id)?.map(t=>[t.label,t.path,t.line]),[
    ['검토하기','app/team.ts',3],['조회','app/external.ts',2],
  ]);
  assert.deepEqual(result.agentToolLinks.get(agent.id)?.map(edge=>edge.line),[5,6]);
  assert.equal(result.resolveAgent('app/start.ts',{team:'./missing.js#*'},'team.starter'),undefined);
});

test('same names outside the SDK and aliases with uncertain definitions cannot create tool or Agent steps', () => {
  const result=readCodeAgents([{path:'roles.py',text:[
    'from agents import Agent',
    'from unrelated import function_tool',
    '@function_tool',
    'def fake(): return "not an SDK tool"',
    'role=Agent(name="사용자 질문", instructions=make_prompt(), tools=[fake])',
    'uncertain=role',
    'uncertain=other',
    'cycle_a=cycle_b',
    'cycle_b=cycle_a',
  ].join('\n')}]);
  const agent=result.resolveAgent('roles.py',{},'role')!;
  assert.equal(agent.description,undefined);
  assert.deepEqual(result.agentTools.get(agent.id),[]);
  assert.equal(result.resolveAgent('roles.py',{},'uncertain'),undefined);
  assert.equal(result.resolveAgent('roles.py',{},'cycle_a'),undefined);
});
