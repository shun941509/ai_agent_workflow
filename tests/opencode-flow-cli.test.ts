import assert from 'node:assert/strict';
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { generateWorkflowReport } from '../examples/opencode-workflow-map/src/cli';

const agentCode = 'from agents import Agent, Runner\nwriter=Agent(name="Writer")\ndef handle(q):\n    return Runner.run_sync(writer,q)';

async function setup(t: TestContext) {
  const workspace = await realpath(await mkdtemp(join(tmpdir(), 'studio-flow-cli-')));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const source = join(workspace, '프로젝트 with spaces');
  const template = join(workspace, 'template');
  await Promise.all([mkdir(source), mkdir(template)]);
  return { source, template };
}

test('CLI generates an offline HTML report outside the project and preserves source files', async t => {
  const { source, template } = await setup(t);
  const main = join(source, 'main.py');
  await writeFile(main, agentCode);
  const generation = await generateWorkflowReport([source], template);
  assert.deepEqual(generation, { coverage: 'complete', output: join(template, 'output', 'workflow.html') });
  const html = await readFile(generation.output, 'utf8');
  assert.match(html, /Writer/);
  assert.match(html, /main\.py/);
  assert.deepEqual(await readdir(source), ['main.py']);
  assert.equal(await readFile(main, 'utf8'), agentCode);
  const nested = join(source, 'new', 'report.html');
  await assert.rejects(generateWorkflowReport([source, '--output', nested], template), /프로젝트 폴더 밖/);
  await assert.rejects(lstat(join(source, 'new')), { code: 'ENOENT' });
});

test('unknown and partial flows produce offline reports even with a legacy model configuration', async t => {
  const { source, template } = await setup(t);
  const main = join(source, 'main.py');
  await writeFile(join(template, 'local-model.json'), JSON.stringify({ endpoint: 'http://localhost:11434', model: 'offline-model' }));
  const requests = t.mock.method(globalThis, 'fetch', async () => { throw new Error('unexpected network access'); });
  await writeFile(main, 'def handle(q):\n    return dispatch.queue(q)');
  const missing = await generateWorkflowReport([source], template);
  assert.equal(missing.coverage, 'none');
  assert.match(await readFile(missing.output, 'utf8'), /확인된 흐름이 없습니다/);

  await writeFile(main, agentCode + '\nother=Agent(name="Other")');
  const partial = await generateWorkflowReport([source], template);
  assert.equal(partial.coverage, 'partial');
  const html = await readFile(partial.output, 'utf8');
  assert.match(html, /Writer/);
  assert.match(html, /일부 실행 경로/);
  assert.doesNotMatch(html, /Ollama|AI 추정|--supplement/);
  await assert.rejects(generateWorkflowReport([source, '--supplement'], template), /폴더 경로/);
  assert.equal(requests.mock.callCount(), 0);
});

test('CLI skips linked inputs and refuses to write through a junction into the source', async t => {
  const { source, template } = await setup(t);
  const outside = join(template, 'outside');
  await mkdir(outside);
  await writeFile(join(outside, 'main.py'), agentCode);
  try { await symlink(outside, join(source, 'linked-code'), 'junction'); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EPERM') return t.skip('Junction creation is unavailable in this sandbox');
    throw error;
  }
  const result = await generateWorkflowReport([source], template);
  assert.match(await readFile(result.output, 'utf8'), /분석할 소스 파일이 없습니다/);
  assert.equal(result.coverage, 'none');
  await symlink(source, join(template, 'into-project'), 'junction');
  await assert.rejects(generateWorkflowReport([source, '--output', join(template, 'into-project', 'new', 'report.html')], template), /프로젝트 폴더 밖/);
  assert.deepEqual(await readdir(source), ['linked-code']);
});

