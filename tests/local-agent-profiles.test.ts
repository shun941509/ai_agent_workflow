import assert from 'node:assert/strict';
import test from 'node:test';
import { readLocalFolder } from '../src/domain/local-flow/files';
import { loadFlowExamples } from '../src/domain/local-flow/examples';
import { readAgentProfiles } from '../src/domain/local-flow/profiles';

test('explicit profile handoffs retain both possible destinations, return path and exact definition/declaration lines', async () => {
  const example = (await loadFlowExamples()).find(item => item.id === 'agents')!;
  const {features, warnings} = readAgentProfiles(example.files);
  assert.deepEqual(warnings, []);
  assert.equal(features.length, 1);
  const [flow] = features;
  const name = (id:string) => flow.nodes.find(node => node.id === id)!.label;
  assert.deepEqual(flow.edges.map(e => [name(e.from), name(e.to), e.label, e.line]), [
    ['작성 Agent','검토 Agent','사용자 선택 · 초안 검토 요청',6],
    ['검토 Agent','작성 Agent','사용자 선택 · 수정 요청',6],
    ['검토 Agent','게시 Agent','사용자 선택 · 승인 후 게시 준비',9],
  ]);
  for (const node of flow.nodes) {
    const file = example.files.find(item => item.path === node.path)!;
    assert.equal(file.text.split(/\r?\n/)[node.line - 1], 'name: ' + node.label);
  }
  for (const edge of flow.edges) assert.match(example.files.find(f => f.path === edge.path)!.text.split(/\r?\n/)[edge.line! - 1], /agent: /);
});

test('role catalogs alone give no order; scope keeps nested projects and duplicate names separate', () => {
  const {features, warnings} = readAgentProfiles([
    {path:'.codex/agents/planner.toml', text:'name = "planner"\ndeveloper_instructions = """\nname = "inside"\n"""'},
    {path:'.claude/agents/review.md', text:'---\nname: review\n---\nUse the planner when needed.'},
    {path:'a/config/agents.yaml', text:'writer:\n  role: 공지 담당\n  goal: 공지 작성\nreviewer:\n  role: 검토 담당\n  goal: 의견 정리'},
    {path:'other/.github/agents/review.agent.md', text:'---\nname: Review\n---'},
    {path:'.github/agents/plan.agent.md', text:'---\nname: Plan\nhandoffs:\n  - {label: Review, agent: review, prompt: go}\n---'},
  ]);
  assert.equal(features.length, 5);
  assert.ok(features.every(f => !f.edges.length));
  assert.ok(warnings.some(w => w.includes('plan.agent.md:4')));
});

test('folder selection reads agent documents ahead of source and excludes unrelated hidden files', async () => {
  const paths = ['src/run.py', 'AGENTS.md','workflow/step-001.md','agents/writer.md','.github/agents/writer.agent.md',
    '.claude/agents/review.md', '.codex/agents/reviewer.toml', '.opencode/agent/work.md','config/agents.yaml',
    '.env','.git/AGENTS.md','node_modules/foo/AGENTS.md','.claude/settings.json','.github/workflows/deploy.yml',
    '.secrets/.github/agents/user.agent.md', '.codex/agents/.secret.toml'];
  const input = paths.map(path => {
    const file = new File(['test'], path.split('/').at(-1)!);
    Object.defineProperty(file, 'webkitRelativePath', {value:'project/' + path});
    return file;
  });
  const {files} = await readLocalFolder(input);
  assert.deepEqual(files.map(item => item.path).sort(), paths.slice(0, 9).sort());
  assert.equal(files.at(-1)?.path, 'src/run.py');
});
