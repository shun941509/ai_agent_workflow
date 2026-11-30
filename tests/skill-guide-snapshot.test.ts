import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import config from '../next.config.ts';
import { listSkillGuides, readSkillGuide } from '../src/server/skill-guide-store';

test('local guides refresh immediately; deployed metadata and downloads change together on the next build', async t => {
  const previousDirectory = process.cwd();
  const previousEnvironment = process.env;
  const root = await mkdtemp(join(tmpdir(), 'studio-guide-build-'));
  t.after(async () => {
    process.chdir(previousDirectory);
    process.env = previousEnvironment;
    assert.equal(dirname(resolve(root)), resolve(tmpdir()));
    assert.ok(basename(root).startsWith('studio-guide-build-'));
    await rm(root, { recursive: true, force: true });
  });
  const source = join(root, 'docs', 'skill-books');
  const output = '.next-catalog-test';
  process.chdir(root);
  const useMode = (mode: 'production' | 'development') => {
    process.env = { ...previousEnvironment, NODE_ENV: mode, STUDIO_NEXT_DIR: output };
  };
  const snapshot = config.compiler?.runAfterProductionCompile;
  assert.ok(snapshot);
  const build = () => snapshot({ projectDir: root, distDir: join(root, output) });

  await mkdir(source, { recursive: true });
  const alpha = join(source, 'alpha.html');
  const sidecar = join(source, 'alpha.meta.json');
  const first = '<title>Alpha</title><p>1</p>';
  const second = '<title>Alpha 2</title><p>2</p>';
  await writeFile(alpha, first);
  await writeFile(sidecar, JSON.stringify({ name: 'Published Alpha', description: 'First edition' }));
  useMode('production');
  await build();
  const [published] = await listSkillGuides();
  assert.equal(published.name, 'Published Alpha');

  await writeFile(alpha, second);
  await unlink(sidecar);
  await writeFile(join(source, 'beta.html'), '<title>Beta</title>');
  assert.deepEqual(await listSkillGuides(), [published]);
  assert.deepEqual((await readSkillGuide(published.id))?.content, Buffer.from(first));
  useMode('development');
  const [local, beta] = await listSkillGuides();
  assert.deepEqual([local.name, beta.name], ['Alpha 2', 'Beta']);
  assert.equal(local.description, undefined);
  assert.deepEqual((await readSkillGuide(local.id))?.content, Buffer.from(second));

  useMode('production');
  assert.equal(await readSkillGuide(beta.id), undefined);
  await build();
  assert.deepEqual(await listSkillGuides(), [local, beta]);
  assert.deepEqual((await readSkillGuide(local.id))?.content, Buffer.from(second));
  await unlink(alpha);
  await build();
  assert.deepEqual(await listSkillGuides(), [beta]);
  assert.equal(await readSkillGuide(published.id), undefined);
});
