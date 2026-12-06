import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeProject } from '../src/domain/local-flow/analyze';
import { loadFlowExamples } from '../src/domain/local-flow/examples';
import { readLocalFolder } from '../src/domain/local-flow/files';

test('the sample projects expose separate features, actual file/line anchors and distinct exit paths', async () => {
  for (const example of (await loadFlowExamples()).filter(item => item.id === 'python' || item.id === 'typescript')) {
    const report = analyzeProject(example.files);
    const {warnings} = report;
    const features = report.features.filter(feature => !feature.kind);
    assert.deepEqual(warnings, []);
    assert.equal(features.length, 2);
    const question = features.find(feature => feature.name.toLowerCase().startsWith('answer'))!;
    const summary = features.find(feature => feature.name.toLowerCase().startsWith('summar'))!;
    assert.deepEqual(summary.nodes.map(node => node.kind), ['entry', 'model', 'return']);
    const branch = question.nodes.find(node => node.kind === 'branch')!;
    const branches = question.edges.filter(edge => edge.from === branch.id);
    assert.deepEqual(branches.map(edge => edge.label).sort(), ['거짓', '참'].sort());
    const direct = question.nodes.find(node => node.id === branches.find(edge => edge.label === '거짓')?.to);
    assert.equal(direct?.kind, example.id === 'python' ? 'return' : 'model');
    for (const node of question.nodes) {
      const file = example.files.find(file => file.path === node.path)!;
      const sourceLine = file.text.split(/\r?\n/)[node.line - 1];
      assert.ok(sourceLine?.trim(), JSON.stringify(node));
      if (node.kind === 'model') assert.match(sourceLine, /client\.chat\.completions\.create|generateText\(/);
      if (node.kind === 'branch' && node === branch) assert.match(sourceLine, /if\b/);
    }
    assert.ok(question.nodes.some(node => node.path.startsWith('guides.')));
  }
});

test('an imported wrapper leads to the correct same-named implementation and caller resumes after returns', () => {
  const model = "import {generateText} from 'ai'; export default async function run(){ return generateText({}); }";
  const {features} = analyzeProject([
    {path:'src/main.ts', text:"import run from './a/model.js';\nexport async function question(){\n  const result = await run();\n  return result;\n}"},
    {path:'src/a/model.ts', text:model},
    {path:'src/b/model.ts', text:model},
  ]);
  assert.equal(features.length, 2);
  const question = features.find(item => item.name === 'question')!;
  assert.deepEqual(question.nodes.map(n => n.path), ['src/main.ts', 'src/main.ts', 'src/a/model.ts', 'src/a/model.ts', 'src/main.ts']);
  assert.equal(question.nodes.at(-1)?.line, 4);
});

test('Python package-relative imports resolve only the referenced source', () => {
  const {features} = analyzeProject([
    {path:'pkg/api.py', text:'from .model import summarize as run\n\ndef brief(q):\n    return run(q)'},
    {path:'pkg/model.py', text:'import openai\ndef summarize(q):\n    return openai.responses.create(input=q, model="test")'},
  ]);
  assert.deepEqual(features.map(f => f.name), ['brief']);
  assert.ok(features[0].nodes.some(node => node.path === 'pkg/model.py' && node.kind === 'model' && node.line === 3));
});

test('a syntax error skips only its own file', () => {
  const {warnings, features} = analyzeProject([
    {path:'broken.ts', text:'const == {('},
    {path:'healthy.js', text:"import { generateText } from 'ai'; export const ask = () => generateText({});"},
  ]);
  assert.ok(warnings.some(text => text.includes('broken.ts')));
  assert.deepEqual(features.map(feature => feature.name), ['ask']);
});

test('folder selection reads only supported personal source and reports partial results', async () => {
  function localFile(path: string, contents = 'source') {
    const file = new File([contents], path.split('/').at(-1)!);
    Object.defineProperty(file, 'webkitRelativePath', {value:'selected/' + path});
    return file;
  }
  const inputs = ['src/chat.ts', 'lib/ask.py', 'node_modules/ai/index.js', '.git/hooks/example.py',
    '.venv/site-packages/m.py', '.env', 'types.d.ts', 'dist/index.js', 'chart.min.js'].map(path => localFile(path));
  inputs.push(localFile('big.ts', 'x'.repeat(512 * 1024 + 1)));
  const result = await readLocalFolder(inputs);
  assert.deepEqual(result.files.map(file => file.path), ['lib/ask.py', 'src/chat.ts']);
  assert.equal(result.warnings.length, 1);
});
