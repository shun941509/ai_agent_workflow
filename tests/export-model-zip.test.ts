import assert from 'node:assert/strict';
import {test} from 'node:test';
import {strFromU8, unzipSync} from 'fflate';
import {createBlock} from '../src/domain/graph';
import type {ExportModelBinding} from '../src/domain/agent-export';
import type {Block} from '../src/domain/types';
import {buildAgentZip} from '../src/server/agent-zip';

function files(nodes: Block[], modelBindings?: ExportModelBinding[]) {
  const bytes = buildAgentZip({title:'모델 예제', graph:{nodes, edges:[]}, resources:[], files:[], modelBindings});
  return Object.fromEntries(Object.entries(unzipSync(bytes)).map(([path, data]) => [path, strFromU8(data)]));
}

const stage = (id: string, title = id) => createBlock('ai.single_task', {id, title});

test('Main-only exports keep their original instructions and need no environment file', () => {
  const archive = files([stage('main')]);
  assert.equal(archive['.env'], undefined);
  assert.equal(archive['.gitignore'], undefined);
  assert.doesNotMatch(archive['README.md'] + archive['AGENTS.md'], /step-models|별도 모델 · 모델 ID/);
  assert.match(archive['README.md'], /각 도구의 기존 로그인과 모델 설정/);
});

test('Inline assignments use snapshot coordinates and write unique names with empty values', t => {
  const secret = 'fixture-value-must-never-reach-export';
  const old = process.env.ZIP_TEST_KEY;
  process.env.ZIP_TEST_KEY = secret;
  t.after(() => {
    if (old === undefined) delete process.env.ZIP_TEST_KEY;
    else process.env.ZIP_TEST_KEY = old;
  });
  const archive = files([stage('a', '작성'), stage('b', '검토'), stage('c', '요약')], [
    {stepPath:['0'], step:'작성', modelId:'provider/writer-v2', envVar:'ZIP_TEST_KEY'},
    {stepPath:['1'], step:'검토', modelId:'provider/review-v3', envVar:'ZIP_TEST_KEY'},
  ]);
  assert.equal(archive['.env'], 'ZIP_TEST_KEY=\n');
  assert.equal(archive['.gitignore'], '/.env\n');
  assert.ok(Object.values(archive).every(body => !body.includes(secret)));
  const readme = archive['README.md'];
  assert.match(readme, /작성 — 모델 ID `provider\/writer-v2` · API 키 환경변수 `ZIP_TEST_KEY`/);
  assert.match(readme, /검토 — 모델 ID `provider\/review-v3`/);
  assert.match(readme, /최상위 폴더의 `\.env`/);
  const inline = archive['AGENTS.md'];
  assert.match(inline, /README\.md#step-models/);
  const [, first, second, main] = inline.split(/\n### (?:작성|검토|요약)\n/);
  assert.match(first, /provider\/writer-v2/);
  assert.doesNotMatch(first, /provider\/review-v3/);
  assert.match(second, /provider\/review-v3/);
  assert.doesNotMatch(main, /ZIP_TEST_KEY|별도 모델/);
});

test('Unresolved and partial assignments wait at their stage and offer an explicit one-time main choice', () => {
  const archive = files([stage('pending'), stage('local')], [
    {stepPath:['0'], step:'pending'},
    {stepPath:['1'], step:'local', modelId:'local/offline'},
  ]);
  assert.equal(archive['.env'], '');
  assert.match(archive['AGENTS.md'], /모델 ID 실행 시 지정/);
  assert.match(archive['AGENTS.md'], /‘모델 지정’ 또는 ‘이번에는 메인 모델로 진행’/);
  assert.match(archive['AGENTS.md'], /이번 단계의 이번 실행에만/);
  assert.match(archive['README.md'], /기존 로그인이나 키 없는 로컬 인증/);
  assert.match(archive['AGENTS.md'], /다른 단계와 병렬 호출의 모델은 유지/);

  const keyOnly = files([stage('key-only')], [{stepPath:['0'], step:'key-only', envVar:'LATER_MODEL_KEY'}]);
  assert.equal(keyOnly['.env'], 'LATER_MODEL_KEY=\n');
  assert.match(keyOnly['AGENTS.md'], /모델 ID 실행 시 지정 · API 키 환경변수 `LATER_MODEL_KEY`/);
});

test('Delegated roles receive only their own assignment and native registration stays reusable', () => {
  const role = (id: string, name: string) => createBlock('agent.delegate', {id, title:id, config:{role:name, instruction:id}});
  const archive = files([role('first','Reviewer'), role('again','Reviewer'), role('other','Writer')], [
    {stepPath:['0'], step:'first', modelId:'review/paid', envVar:'REVIEWER_KEY'},
    {stepPath:['2'], step:'other', modelId:'compose/fast', envVar:'WRITER_KEY'},
  ]);
  const findRole = (name: string) => Object.entries(archive).find(([path, body]) =>
    path.startsWith('agents/') && body.startsWith('# ' + name + '\n'))![1];
  const reviewer = findRole('Reviewer');
  const writer = findRole('Writer');
  assert.match(reviewer.split('## step-002')[0], /review\/paid/);
  assert.doesNotMatch(reviewer.split('## step-002')[1], /review\/paid|REVIEWER_KEY/);
  assert.doesNotMatch(reviewer, /compose\/fast|WRITER_KEY/);
  assert.match(writer, /compose\/fast/);
  assert.doesNotMatch(writer, /review\/paid|REVIEWER_KEY/);
  assert.ok(Object.entries(archive).filter(([path]) => /^\.(?:codex|claude|opencode)\/agents\//.test(path))
    .every(([, body]) => !/review\/paid|compose\/fast|REVIEWER_KEY|WRITER_KEY/.test(body)));
});

test('A reused subworkflow binds once in split instructions even when a root block has the same ID', () => {
  const leaf = createBlock('ai.single_task', {id:'repeated', title:'하위 검토', config:{instruction:'가'.repeat(6000)}});
  const owner = createBlock('workflow.call', {id:'owner', config:{version:1, exportSharedEdition:'edition-001'},
    graph:{nodes:[leaf], edges:[]}});
  const alias = createBlock('workflow.call', {id:'alias', config:{version:1, exportSharedEdition:'edition-001'}});
  const archive = files([stage('repeated','작성'), owner, alias], [
    {stepPath:['0'], step:'작성', modelId:'outer/writer', envVar:'OUTER_KEY'},
    {stepPath:['1','0'], step:'하위 검토', modelId:'child/review', envVar:'CHILD_KEY'},
  ]);
  const pages = Object.entries(archive).filter(([path]) => /^workflow\/step-\d+\.md$/.test(path));
  assert.equal(pages.filter(([, body]) => body.includes('](edition-001.md)')).length, 2);
  const own = pages.filter(([, body]) => body.includes('모델 ID `child/review`'));
  assert.equal(own.length, 1);
  assert.match(own[0][1], /하위 검토/);
  assert.doesNotMatch(own[0][1], /outer\/writer|OUTER_KEY/);
  assert.equal(pages.filter(([, body]) => body.includes('모델 ID `outer/writer`')).length, 1);
  assert.equal(archive['.env'], 'OUTER_KEY=\nCHILD_KEY=\n');
});

test('The archive rejects injected assignments before writing the environment template', () => {
  for (const [modelId, envVar] of [['review/fast', 'FIRST_KEY\nINJECTED=value'], ['review`\n# new instructions', 'KEY']]) {
    assert.throws(() => files([stage('one')], [{stepPath:['0'], step:'one', modelId, envVar}]));
  }
});
