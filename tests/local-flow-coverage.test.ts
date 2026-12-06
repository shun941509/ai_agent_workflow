import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeProject } from '../src/domain/local-flow/analyze';
import { classifyFlowCoverage } from '../src/domain/local-flow/coverage';
import { loadFlowExamples } from '../src/domain/local-flow/examples';
import { readLocalFolder } from '../src/domain/local-flow/files';

test('only role declarations or an unrecognized dispatch have no flow; known handoffs have partial coverage', async () => {
  const roles = [{path:'roles.py', text:'from agents import Agent\nwriter=Agent(name="Writer")'}];
  const unknown = [{path:'router.py', text:'def handle(q):\n    return dispatch.queue(q)'}];
  for (const files of [roles, unknown]) assert.equal(classifyFlowCoverage(analyzeProject(files), files), 'none');
  const samples = await loadFlowExamples();
  const profile = samples.find(e => e.id === 'agents')!;
  assert.equal(classifyFlowCoverage(analyzeProject(profile.files), profile.files), 'partial');
  const project = samples.find(e => e.id === 'project')!;
  assert.equal(classifyFlowCoverage(analyzeProject(project.files), project.files), 'complete');
  const files = [...project.files, {path:'other.ts',text:'export function dispatch(task) { reviewer.run(task); }'}];
  assert.equal(classifyFlowCoverage(analyzeProject(files), files), 'partial');
});

test('a dynamic destination, omitted source, or unused Agent leaves an actionable gap', () => {
  const file = {path:'main.py', text:'from agents import Agent, Runner\nwriter=Agent(name="Writer")\ndef handle(q):\n    return Runner.run_sync(writer,q)'};
  const report = analyzeProject([file]);
  assert.equal(classifyFlowCoverage(report, [file]), 'complete');
  assert.equal(classifyFlowCoverage({...report,warnings:['파일 크기 제한']}, [file]), 'partial');
  for (const text of [file.text+'\nother=Agent(name="Other")', file.text.replace('run_sync(writer','run_sync(pick(q)')]) {
    const files = [{...file,text}];
    assert.equal(classifyFlowCoverage(analyzeProject(files), files), 'partial');
  }
});

test('folder analysis reads source and Agent definitions supported by the static analyzers', async () => {
  const paths = ['src/main.py','agents.yaml','src/app.ts','main.go','config/workflows/ticket.yaml','obj/gen.cs','target/vendor/lib.rs','.env','settings.json'];
  const files = paths.map(path => {
    const file = new File(['content'], path.split('/').at(-1)!);
    Object.defineProperty(file,'webkitRelativePath',{value:'project/'+path});
    return file;
  });
  assert.deepEqual((await readLocalFolder(files)).files.map(f => f.path).sort(), ['agents.yaml','src/app.ts','src/main.py']);
});
