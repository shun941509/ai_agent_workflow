import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';

const projects = [
  ['website-brief-studio', 'website-brief', 'generated-website.zip'],
  ['web-project-maker', 'web-project', 'generated-web-app.zip'],
  ['web-development-starter', 'development-ledger', 'development-task-ledger.zip'],
  ['work-guide-site-maker', 'work-guide-site', 'work-guide-site.zip'],
  ['web-dashboard-site-maker', 'web-dashboard-site', 'dashboard-site.zip'],
  ['agent-answer-check', 'agent-answer-check', 'agent-answer-check.zip'],
  ['customer-inquiry-review', 'customer-inquiry-review', 'customer-inquiry-review.zip'],
  ['order-csv-check', 'order-csv-check', 'order-csv-check.zip'],
  ['image-lossless-optimize', 'image-lossless-optimize', 'optimized-images.zip'],
  ['guideline-flashcards', 'guideline-flashcards', 'guideline-flashcards-results.zip'],
  ['supply-impact', 'supply-impact', 'supply-impact-results.zip'],
  ['receipt-reconcile', 'receipt-reconcile', 'receipt-reconcile-results.zip'],
  ['report-snapshot', 'report-snapshot', ''],
  ['flow-poster', 'flow-poster', 'flow-poster-result.zip'],
] as const;

test('each downloadable maker registers its bundled Skill and matching OpenCode command', () => {
  for (const [project, skill, result] of projects) {
    const entries = unzipSync(readFileSync(new URL('../public/' + project + '.zip', import.meta.url)));
    function text(name: string) {
      const file = entries[project + '/' + name];
      assert.ok(file, project + ' is missing ' + name);
      return strFromU8(file);
    }
    const config = JSON.parse(text('opencode.json'));
    assert.equal(config.default_agent, 'project-builder');
    assert.equal(new URL(config.provider['workflow-local'].options.baseURL).hostname, '127.0.0.1');
    assert.ok(text(config.plugin[0].replace(/^\.\//, '')).includes('createSkillAction'));
    assert.ok(text('skill-action.mjs').includes('tool.execute.after'));
    assert.ok(text('generate_for_agent.py').includes('output='));
    const agent = text('.opencode/agents/project-builder.md');
    assert.ok(agent.includes(skill + ': allow'));
    assert.ok(text('.opencode/commands/' + skill + '.md').includes('agent: project-builder'));
    const instructions = text('.opencode/skills/' + skill + '/SKILL.md');
    assert.ok(instructions.includes('name: ' + skill));
    assert.ok(instructions.includes('output/' + result));
    if (['agent-answer-check', 'customer-inquiry-review', 'order-csv-check', 'image-lossless-optimize', 'guideline-flashcards', 'supply-impact', 'receipt-reconcile', 'report-snapshot'].includes(skill)) {
      assert.equal(config.mcp, undefined);
      assert.equal(config.skills, undefined);
      assert.doesNotMatch(instructions, /https?:\/\/|[A-Za-z]:[/\\]/u);
    }
    if (skill === 'guideline-flashcards') {
      assert.match(instructions, /Anki/);
      assert.match(instructions, /cards\.tsv/);
      assert.match(instructions, /evidence\.tsv/);
      const readme = text('README.md');
      assert.match(readme, /^# 업무 지침을 Anki 복습 카드로 만들기$/m);
      assert.match(readme, /## 왜 Anki를 사용하나요\?/);
      assert.match(readme, /## Anki에 가져와 복습하기/);
      assert.match(text('sample-guidelines.md'), /검수가 완료되고 장비 담당자가 승인한 뒤 재대여할 수 있습니다\./);
    }
    if (skill === 'supply-impact') {
      assert.match(instructions, /^# NetworkX 방식으로 부품 공급 중단 영향 찾기$/m);
      assert.match(instructions, /impact-products\.csv/);
      assert.match(instructions, /impact-paths\.csv/);
      const readme = text('README.md');
      assert.match(readme, /^# NetworkX 방식으로 부품 공급 중단 영향 찾기$/m);
      assert.match(readme, /## NetworkX가 무엇인가요\?/);
      assert.match(readme, /## 왜 부품 공급 영향 분석에 참고했나요\?/);
      assert.match(text('sample-parts.csv'), /CELL-01,배터리 셀,PACK-01,배터리 팩,조립품/);
    }
    if (skill === 'receipt-reconcile') {
      assert.match(instructions, /^# DuckDB 방식으로 발주·입고를 맞춰 미입고 수량 찾기$/m);
      assert.match(instructions, /reconciliation\.csv/);
      assert.match(instructions, /receipt-evidence\.csv/);
      const readme = text('README.md');
      assert.match(readme, /^# DuckDB 방식으로 발주·입고를 맞춰 미입고 수량 찾기$/m);
      assert.match(readme, /## DuckDB가 무엇인가요\?/);
      assert.match(readme, /## 두 CSV를 어떻게 연결하나요\?/);
      assert.match(readme, /입고 6개 \+ 2개 = 8개/);
      assert.match(text('sample-orders.csv'), /PO-1001,01,GLOVE-M,10/);
      assert.match(text('sample-receipts.csv'), /RC-1002,PO-1001,01,2/);
    }
    if (skill === 'report-snapshot') {
      assert.match(instructions, /^# DVC 방식으로 주간 보고서에 쓴 데이터 판본 보관하고 집계 재현하기$/m);
      assert.match(instructions, /output\/snapshot-/);
      assert.match(instructions, /output\/replay-/);
      assert.match(instructions, /comparison\.csv/);
      const readme = text('README.md');
      assert.match(readme, /^# DVC 방식으로 주간 보고서에 쓴 데이터 판본 보관하고 집계 재현하기$/m);
      assert.match(readme, /## DVC가 무엇인가요\?/);
      assert.match(readme, /데이터 판본\*\*은 특정 시점에 저장해 둔 데이터의 사본/);
      assert.match(readme, /## 왜 주간 보고서에 DVC 방식을 참고했나요\?/);
      assert.match(readme, /251개로 바뀌어도 이전 판본에서 240개가 나오는 과정/);
      assert.match(readme, /\| 서울 \| 100 \+ 51 = 151개 \| 100 \+ 40 = 140개 \|/);
      assert.match(readme, /\| 전체 합계 \| \*\*251개\*\* \| \*\*240개\*\* \|/);
      assert.match(readme, /### 왜 파일 해시를 확인하나요\?/);
      assert.match(readme, /이전 ZIP 속 CSV의 수량 `40`을 `51`로 바꾸면 SHA-256 해시가 달라집니다/);
      assert.match(readme, /세 파일의 해시와 재계산한 결과표 전체가 모두 일치할 때만 재현 성공/);
      assert.match(text('sample-week.csv'), /2026-12-02,서울,40/);
      assert.equal(JSON.parse(text('sample-rules.json')).version, 1);
    }
    if (skill === 'flow-poster') {
      assert.match(instructions, /references\/algorithmic-art\/SKILL\.md/);
      assert.match(text('.opencode/skills/flow-poster/references/algorithmic-art/SKILL.md'), /^name: algorithmic-art$/m);
      assert.match(text('.opencode/skills/flow-poster/references/algorithmic-art/LICENSE.txt'), /Apache License/);
      const demo = text('poster.html');
      assert.doesNotMatch(demo, /<script\s+src=/u);
      assert.match(demo, /p5\.js v1\.11\.10/);
      assert.equal(demo, readFileSync(new URL('../public/examples/flow-poster.html', import.meta.url), 'utf8'));
    }
    assert.deepEqual(JSON.parse(text('project-skill.json')), { name: skill, output: 'output/' + result });
  }
});

test('part-defect-eval bundles distinct OpenCode roles and hash-pinned Windows wheels', () => {
  const project = 'part-defect-eval';
  const entries = unzipSync(readFileSync(new URL('../public/' + project + '.zip', import.meta.url)));
  function text(name: string) {
    const file = entries[project + '/' + name];
    assert.ok(file, project + ' is missing ' + name);
    return strFromU8(file);
  }
  const config = JSON.parse(text('opencode.json'));
  assert.equal(config.default_agent, 'defect-coordinator');
  assert.equal(config.mcp, undefined);
  assert.equal(config.skills, undefined);
  assert.equal(new URL(config.provider['workflow-local'].options.baseURL).hostname, '127.0.0.1');
  assert.match(text('.opencode/commands/' + project + '.md'), /^agent:\s*defect-coordinator\s*$/m);
  assert.match(text('.opencode/agents/defect-coordinator.md'), /^mode:\s*primary\s*$/m);
  for (const role of ['defect-trainer', 'defect-evaluator']) {
    assert.match(text('.opencode/agents/' + role + '.md'), /^mode:\s*subagent\s*$/m);
  }
  assert.match(text('.opencode/skills/' + project + '/SKILL.md'), /^name:\s*part-defect-eval\s*$/m);
  const loads = ['sample-train.csv', 'sample-evaluation.csv'].map(name =>
    text(name).trim().split(/\r?\n/u).slice(1).map(row => row.split(',')));
  assert.deepEqual(loads.map(rows => rows.length), [80, 20]);
  const trainLots = new Set(loads[0].map(row => row[1]));
  assert.ok(loads[1].every(row => !trainLots.has(row[1])));

  const locked = Array.from(text('requirements.lock').matchAll(/--hash=sha256:([a-f0-9]{64})/gu), match => match[1]);
  const wheels = Object.entries(entries).filter(([path]) => path.startsWith(project + '/wheels/') && path.endsWith('.whl'));
  assert.ok(wheels.some(([path]) => /scikit_learn-.*-cp313-cp313-win_amd64\.whl$/u.test(path)));
  const hashes = wheels.map(([, bytes]) => createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(hashes.sort(), locked.sort());
});

test('delivery-time-shap bundles its explanation and verification Agents with hash-pinned wheels', () => {
  const project = 'delivery-time-shap';
  const entries = unzipSync(readFileSync(new URL('../public/' + project + '.zip', import.meta.url)));
  function text(name: string) {
    const file = entries[project + '/' + name];
    assert.ok(file, project + ' is missing ' + name);
    return strFromU8(file);
  }
  const config = JSON.parse(text('opencode.json'));
  assert.equal(config.default_agent, 'delivery-coordinator');
  assert.equal(config.mcp, undefined);
  assert.equal(config.skills, undefined);
  assert.equal(new URL(config.provider['workflow-local'].options.baseURL).hostname, '127.0.0.1');
  assert.match(text('.opencode/commands/' + project + '.md'), /^agent:\s*delivery-coordinator\s*$/m);
  assert.match(text('.opencode/agents/delivery-coordinator.md'), /^mode:\s*primary\s*$/m);
  for (const role of ['delivery-explainer', 'delivery-verifier']) {
    assert.match(text('.opencode/agents/' + role + '.md'), /^mode:\s*subagent\s*$/m);
  }
  const skill = text('.opencode/skills/' + project + '/SKILL.md');
  assert.match(skill, /^name:\s*delivery-time-shap\s*$/m);
  assert.doesNotMatch(skill, /https?:\/\/|[A-Za-z]:[/\\]/u);
  const orders = ['sample-train-deliveries.csv', 'sample-evaluation-deliveries.csv'].map(name =>
    text(name).trim().split(/\r?\n/u).slice(1).map(row => row.split(',')[0]));
  assert.deepEqual(orders.map(rows => rows.length), [40, 4]);
  assert.equal(new Set(orders.flat()).size, 44);

  const locked = Array.from(text('requirements.lock').matchAll(/--hash=sha256:([a-f0-9]{64})/gu), match => match[1]);
  const wheels = Object.entries(entries).filter(([path]) => path.startsWith(project + '/wheels/') && path.endsWith('.whl'));
  assert.ok(wheels.some(([path]) => /shap-.*-cp312-abi3-win_amd64\.whl$/u.test(path)));
  const hashes = wheels.map(([, bytes]) => createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(hashes.sort(), locked.sort());
});

test('only an authorized maker command requests the native Skill tool', async () => {
  const { createSkillAction } = await import(pathToFileURL(resolve('examples/opencode-workflow-map/skill-action.mjs')).href);
  const skillDirectory = resolve('example-skill');
  const hooks = await createSkillAction({
    id: 'maker',
    command: 'web-project',
    agent: 'project-builder',
    skill: 'web-project',
    skillDirectory,
    parseInput: (input: string) => input,
    generate: async () => ({ status: 'saved', output: 'result.zip' }),
    resultKey: 'projectResult',
    title: '프로젝트 ZIP',
    summarize: () => 'output=result.zip',
    requireSkill: true,
  }).server();
  let denyNamedChoice = false;
  const requests: { headers: Headers; body: string }[] = [];
  const config = { provider: { 'workflow-local': { options: {
    fetch: async (_url: string, init: RequestInit) => {
      const body = String(init.body);
      requests.push({ headers: new Headers(init.headers), body });
      if (denyNamedChoice && JSON.parse(body).tool_choice) {
        return new Response('Unsupported tool_choice', { status: 400 });
      }
      return new Response(body);
    },
  } } } };
  await hooks.config(config);
  const options = config.provider['workflow-local'].options;
  const prompt = { parts: [{type: 'file', url: 'file:///private.json'}] };
  const sessionID = 'selected-session';
  const input = { sessionID, agent: 'project-builder', model: { providerID: 'workflow-local' } };
  const body = JSON.stringify({tools: [{type: 'function', function: {
    name: 'skill', parameters: { properties: { name: { type: 'string' } } },
  }}]});
  async function toolChoice(session: string) {
    const output = { headers: {} };
    await hooks['chat.headers']({ ...input, sessionID: session }, output);
    const response = await options.fetch('http://127.0.0.1/v1/chat/completions', { ...output, body });
    return (await response.json()).tool_choice;
  }
  assert.equal(await toolChoice(sessionID), undefined);
  await hooks['command.execute.before']({ sessionID, command: 'web-project', arguments: 'private.json' }, prompt);
  await hooks['chat.message'](input, prompt);
  assert.doesNotMatch(JSON.stringify(prompt), /private\.json/);
  assert.equal(await toolChoice('other-session'), undefined);
  assert.deepEqual(await toolChoice(sessionID), { type: 'function', function: { name: 'skill' } });
  assert.doesNotMatch(JSON.stringify([...requests.at(-1)!.headers]), /x-studio-requested-skill/);
  assert.deepEqual(JSON.parse(requests.at(-1)!.body).tools[0].function.parameters.properties.name.enum, ['web-project']);
  denyNamedChoice = true;
  const attempts = requests.length;
  assert.equal(await toolChoice(sessionID), undefined);
  assert.equal(requests.length, attempts + 2);
  const args = { name: 'web-project' };
  const call = { sessionID, callID: 'call', tool: 'skill', args };
  await hooks['tool.execute.before'](call, { args });
  await hooks['tool.execute.after'](call, { metadata: { name: args.name, dir: skillDirectory }, output: '' });
  assert.equal(await toolChoice(sessionID), undefined);
});
