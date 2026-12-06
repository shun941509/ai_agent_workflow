import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { isBuiltin } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { build } from 'esbuild';
import { zipSync } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const template = join(root, 'examples', 'opencode-workflow-map');
const examples = join(root, 'examples', 'local-flows');
const zipPath = join(root, 'public', 'opencode-workflow-map.zip');
const previewPath = join(root, 'public', 'examples', 'opencode-typescript-workflow.html');
const { values } = parseArgs({ options: { directory: { type: 'string' } } });
const run = promisify(execFile);

async function textFile(path) {
  return Buffer.from((await readFile(path, 'utf8')).replaceAll('\r\n', '\n'));
}

async function writeEntry(dir, name, contents) {
  const target = join(dir, name);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, contents, { flag: 'wx' });
}

async function publish(path, contents) {
  const temporary = join(dirname(path), '.workflow-map-' + randomUUID() + '.tmp');
  await mkdir(dirname(path), { recursive: true });
  try {
    await writeFile(temporary, contents, { flag: 'wx' });
    await rename(temporary, path);
  } finally { await rm(temporary, { force: true }); }
}

async function assemble(stage) {
  const bundled = await build({
    absWorkingDir: root, entryPoints: ['examples/opencode-workflow-map/src/cli.ts'], outfile: 'workflow-map.cjs',
    bundle: true, platform: 'node', target: 'node24', format: 'cjs', charset: 'utf8',
    minify: false, legalComments: 'inline', metafile: true, write: false,
  });
  for (const output of Object.values(bundled.metafile.outputs)) {
    for (const dep of output.imports) {
      if (!isBuiltin(dep.path)) throw new Error(`Standalone CLI still imports ${dep.path}`);
    }
  }
  const entries = new Map([['workflow-map.cjs', bundled.outputFiles[0].contents]]);
  for (const name of [
    'README.md', 'opencode.json', 'workflow-report-plugin.mjs', 'skill-action.mjs',
    '.opencode/commands/workflow-map.md', '.opencode/agents/workflow-reporter.md',
    '.opencode/skills/workflow-map/SKILL.md',
  ]) {
    entries.set(name, await textFile(join(template, name)));
  }
  for (const [name, source] of [['babel-parser', '@babel/parser'], ['yaml', 'yaml']]) {
    entries.set(`licenses/${name}.txt`, await textFile(join(root, 'node_modules', source, 'LICENSE')));
  }
  const samples = [
    { name: 'python', source: 'project', files: ['__main__.py', 'support.py', 'team.py'] },
    { name: 'typescript', source: 'typescript', files: ['support.ts', 'team.js', 'features.ts', 'guides.js'] },
  ];
  for (const sample of samples) for (const name of sample.files) {
    entries.set(`samples/${sample.name}/${name}`, await textFile(join(examples, sample.source, name)));
  }
  for (const [name, data] of entries) await writeEntry(stage, name, data);
  // Run the same standalone executable distributed in the ZIP. A missing flow in
  // a shipped example must fail the build instead of producing an empty preview.
  for (const sample of samples) {
    const name = `samples/${sample.name}.html`;
    const { stdout } = await run(process.execPath, ['workflow-map.cjs', `samples/${sample.name}`, '--output', name],
      { cwd: stage, windowsHide: true });
    if (!/^coverage=(?:complete|partial)$/m.test(stdout)) throw new Error(`No Agent flow in ${sample.name}`);
    entries.set(name, await readFile(join(stage, name)));
  }
  return entries;
}

const scratch = await mkdtemp(join(tmpdir(), 'opencode-map-package-'));
try {
  const entries = await assemble(scratch);
  if (values.directory) {
    const selected = resolve(values.directory);
    await mkdir(dirname(selected), { recursive: true });
    await mkdir(selected); // A fresh directory keeps user files and model settings intact.
    for (const [name, data] of entries) await writeEntry(selected, name, data);
    console.log(selected);
  }
  const sorted = Object.fromEntries([...entries.keys()].sort().map(name => [name, entries.get(name)]));
  // ZIP uses local DOS timestamps. Fix the local calendar date in every timezone.
  const archive = zipSync(sorted, { level: 9, mtime: new Date(2000, 0, 1) });
  await publish(previewPath, entries.get('samples/typescript.html'));
  await publish(zipPath, archive);
  console.log(zipPath);
} finally {
  if (dirname(scratch) === resolve(tmpdir()) && basename(scratch).startsWith('opencode-map-package-')) {
    await rm(scratch, { recursive: true, force: true });
  }
}
