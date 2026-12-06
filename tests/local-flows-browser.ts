import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { chromium, expect, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { createBlock } from '../src/domain/graph';
import { buildAgentZip } from '../src/server/agent-zip';
import { registerBrowserAccount } from './browser-account';

const baseURL = process.env.STUDIO_TEST_URL || 'http://127.0.0.1:3100';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined)});
const directory = await mkdtemp(join(tmpdir(), 'studio-local-flow-'));
const probe = 'local-only-' + crypto.randomUUID();
const source = join(directory, 'private.js');
const unrelated = join(directory, 'notes.txt');
const exported: string[] = [];

async function verifyWorkspaceMenu(page:Page) {
  const nav = page.getByRole('navigation', {name:'작업 화면', exact:true});
  const menu = (name:string) => nav.getByRole('button', {name, exact:true});
  const flows = menu('외부 프로젝트 흐름도');
  const shortcut = page.getByRole('link', {name:'외부 프로젝트 흐름도', exact:true});
  const status = page.getByRole('region', {name:'프로젝트 분석'}).getByRole('status').filter({hasText:'분석 파일'});
  const sourcePanel = page.locator('#flow-evidence');
  const reviewer = page.locator('[data-step-id][data-kind="agent"]').filter({hasText:'검토 담당'});
  const workspaceUrl = /\/\?view=local-flows$/;
  const leaks:string[] = [];
  page.on('request', req => {
    if (req.url().includes(probe) || req.postData()?.includes(probe)) leaks.push(req.method());
  });
  const create = await page.request.post('/api/studio', {data:{action:'project.create', data:{title:'메뉴 복귀 시험', graph:{
    nodes:[createBlock('input.user_request',{id:'start',title:'요청 받기'})], edges:[],
  }}}});
  assert.equal(create.status(),200);
  const {data:project} = await create.json() as {data:{id:string}};

  async function expectSelection() {
    await expect(page).toHaveURL(workspaceUrl);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(status).toContainText(basename(directory));
    await expect(reviewer).toHaveAttribute('aria-pressed','true');
    await expect(sourcePanel.locator('[data-source-location]')).toHaveText('dispatch.py:2');
    await expect(sourcePanel.locator('[data-edge-source-location]')).toHaveText('dispatch.py:3');
    await expect(sourcePanel).toContainText(probe);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      '메뉴 안의 흐름도 본문 가로 넘침 '+page.viewportSize()?.width);
  }

  async function clickMenu(name:string) {
    const toggle = page.getByRole('button',{name:'작업실 메뉴',exact:true});
    if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
    await menu(name).click();
  }

  await page.goto('/');
  await expect(menu('Workflow 편집기').locator('xpath=following-sibling::*[1]')).toHaveAccessibleName('외부 프로젝트 흐름도');
  await expect(shortcut).toHaveAttribute('href','/?view=local-flows');
  await shortcut.click();
  await expect(page).toHaveURL(workspaceUrl);
  await expect(flows).toHaveAttribute('aria-current','page');
  await page.locator('input[webkitdirectory]').setInputFiles(directory);
  await reviewer.click();
  await sourcePanel.getByRole('region',{name:'받는 작업'}).getByRole('button',{name:'전달 근거 보기'}).click();
  await expectSelection();

  await clickMenu('내 Agent');
  await expect(page).toHaveURL(/\?view=projects$/);
  await expect(sourcePanel).toBeHidden();
  await page.goBack();
  await expectSelection();
  await page.goForward();
  await expect(page).toHaveURL(/\?view=projects$/);
  await page.locator('[data-project-id="'+project.id+'"]').click();
  await expect(page.getByRole('region',{name:'설계와 실행 도구'})).toBeVisible();
  await expect(sourcePanel).toBeHidden();
  await clickMenu('외부 프로젝트 흐름도');
  await expectSelection();

  for (const width of [1440,760,640]) {
    await page.setViewportSize({width,height:900});
    await clickMenu('작업실 홈');
    await shortcut.click();
    await expectSelection();
  }
  assert.ok(!await page.evaluate(marker =>
    [JSON.stringify(localStorage),JSON.stringify(sessionStorage),JSON.stringify(history.state)].some(text => text?.includes(marker)),probe));
  await page.reload();
  await expect(page).toHaveURL(workspaceUrl);
  await expect(page.locator('[data-source-location]')).toHaveText('__main__.py:4');
  await expect(status).not.toContainText(basename(directory));
  assert.deepEqual(leaks,[]);
  console.log('PASS Studio flow menu: sidebar order, folder, selected Agent and link evidence across history, editor and home, refresh resets the session.');
}

try {
  await writeFile(source, [
    "import {generateText} from 'ai';",
    "document.documentElement.dataset.projectExecuted = 'true';",
    'export async function privateAnswer() {',
    "  return generateText({prompt: '" + probe + "'});",
    '}',
  ].join('\n'));
  await writeFile(unrelated, probe);
  const context = await browser.newContext({baseURL, viewport:{width:1280,height:900}, serviceWorkers:'block'});
  await registerBrowserAccount(context);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  const dispatch = join(directory,'dispatch.py');
  exported.push(dispatch);
  await writeFile(dispatch, ['from agents import Agent','reviewer = Agent(name="검토 담당")',
    'writer = Agent(name="작성 담당", handoffs=[reviewer])', '# '+probe].join('\n'));
  await verifyWorkspaceMenu(page);
  await unlink(dispatch);
  await page.setViewportSize({width:1280,height:900});
  // Existing Studio users may still have an old model preference saved on this origin.
  await context.addInitScript(() => localStorage.setItem('workflow-studio.local-flow.ollama.v1',
    JSON.stringify({endpoint:'http://127.0.0.1:11434', model:'previous-model'})));
  await page.goto('/local-flows');
  const picker = page.locator('input[webkitdirectory]');
  const status = page.getByRole('region', {name:'프로젝트 분석'}).getByRole('status');
  const anchored = page.locator('[data-source-location]');
  const sourcePanel = page.locator('#flow-evidence');
  const example = (name:string) => page.getByRole('button', {name, exact:true});
  const workflow = page.getByRole('figure', {name:'프로젝트 실행 흐름도'});
  const secondary = page.getByText('역할과 개별 기능 보기', {exact:true});
  await expect(workflow).toBeVisible();
  await expect(anchored).toHaveText('__main__.py:4');
  const guideButton = page.getByRole('button', {name:'사용 가이드', exact:true});
  await guideButton.focus();
  await page.keyboard.press('Enter');
  const guide = page.getByRole('dialog', {name:'외부 프로젝트 흐름도 사용 가이드'});
  await expect(guide).toBeVisible();
  await expect(guide).toContainText('workflow-reporter');
  await expect(guide).toContainText('/workflow-map "samples/typescript"');
  await expect(guide).toContainText('output/workflow.html');
  await expect(guide).not.toContainText('로컬 AI로 누락된 흐름 찾기');
  await expect(guide).not.toContainText('터미널에서 직접 실행하기');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    guide.getByRole('link', {name:'OpenCode 템플릿 받기'}).click(),
  ]);
  assert.equal(download.suggestedFilename(), 'opencode-workflow-map.zip');
  const savedArchive = await download.path();
  assert.ok(savedArchive);
  const template = unzipSync(await readFile(savedArchive));
  for (const name of ['.opencode/agents/workflow-reporter.md', '.opencode/skills/workflow-map/SKILL.md', 'samples/typescript.html'])
    assert.ok(template[name], '배포 템플릿에서 찾지 못한 파일 ' + name);
  await page.keyboard.press('Escape');
  await expect(guideButton).toBeFocused();
  await expect(page.getByRole('button', {name:'로컬 모델 설정'})).toHaveCount(0);
  const disallowed: string[] = [];
  // Chrome may request the app icon after navigation. Only static same-origin assets are allowed.
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    const staticAsset = url.pathname.startsWith('/_next/static/') || url.pathname === '/studio-icon.svg';
    if (request.method() === 'GET' && url.origin === new URL(baseURL).origin &&
        staticAsset && !url.search && !request.url().includes(probe))
      return route.continue();
    disallowed.push(request.method() + ' ' + url.pathname);
    return route.abort();
  });
  for (const width of [1280, 1440, 760, 640]) {
    await page.setViewportSize({width, height:900});
    await example('Agent 프로젝트 예제').click();
    await expect(workflow.locator('[data-kind="entry"][aria-pressed="true"]')).toBeVisible();
    await example('실제 크기로 보기').click();
    await example('전체 배치 보기').click();
    await workflow.locator('[data-kind="agent"]').filter({hasText:'답변 작성 Agent'}).press('Enter');
    await expect(anchored).toHaveText('support.py:6');
    await expect(sourcePanel.locator('[data-definition-location]')).toHaveText('team.py:11');
    await expect(sourcePanel).toContainText('고객이 읽을 답변 초안');
    await workflow.locator('[data-kind="branch"]').click();
    await expect(anchored).toHaveText('support.py:7');
    const review = sourcePanel.getByRole('region', {name:'다음 단계'}).locator('[data-handoff-to]').filter({hasText:'환불 검토 Agent'});
    await review.locator('[data-edge-evidence]').click();
    await expect(page.locator('[data-edge-source-location]')).toHaveText('support.py:7');
    await review.getByRole('button', {name:'환불 검토 Agent', exact:true}).click();
    await expect(anchored).toHaveText('support.py:8');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Workflow 본문 가로 넘침 ' + width);
    await example('Python 예제').click();
    await expect(page.locator('[data-feature-id]')).toHaveCount(2);
    const branch = page.locator('[data-step-id][data-kind="branch"]').first();
    await branch.focus();
    await branch.press('Enter');
    await expect(anchored).toHaveText('assistant.py:26');
    await expect(sourcePanel).toContainText('if reply.tool_calls:');
    await expect(sourcePanel.getByRole('button', {name:/거짓/})).toHaveCount(1);
    await sourcePanel.getByRole('button', {name:/거짓/}).click();
    await expect(anchored).toHaveText('assistant.py:36');
    await example('TypeScript/JavaScript 예제').click();
    await expect(workflow).toBeVisible();
    await workflow.locator('[data-kind="agent"]').filter({hasText:'답변 작성 Agent'}).click();
    await expect(anchored).toHaveText('support.ts:5');
    await expect(sourcePanel.locator('[data-definition-location]')).toHaveText('team.js:3');
    await workflow.locator('[data-kind="branch"]').click();
    await expect(anchored).toHaveText('support.ts:6');
    await expect(sourcePanel).toContainText("question.includes('환불')");
    await workflow.locator('[data-kind="agent"]').filter({hasText:'환불 검토 Agent'}).click();
    await expect(anchored).toHaveText('support.ts:7');
    await expect(sourcePanel.locator('[data-definition-location]')).toHaveText('team.js:7');
    await guideButton.click();
    await expect(guide.getByRole('heading', {name:'생성된 HTML에서 환불 분기 확인하기'})).toBeVisible();
    await expect(guide).toContainText('support.ts:6');
    assert.ok(await guide.evaluate(el => el.scrollWidth <= el.clientWidth + 1), '가이드 가로 넘침 ' + width);
    await page.keyboard.press('Escape');
    await expect(anchored).toHaveText('support.ts:7');
    await secondary.click();
    await page.locator('[data-feature-id]').filter({hasText:'summarizeNotice'}).click();
    await page.locator('[data-step-id][data-kind="model"]').click();
    await expect(anchored).toHaveText('features.ts:18');
    await expect(sourcePanel).toContainText('generateText');
    await example('Agent 전달 예제').click();
    await expect(page.locator('[data-feature-kind="agents"][aria-pressed="true"]')).toBeVisible();
    const reviewer = page.locator('[data-step-id][data-kind="agent"]').filter({hasText:'검토 Agent'});
    await reviewer.press('Enter');
    await expect(anchored).toHaveText('.github/agents/reviewer.agent.md:2');
    const approval = page.locator('[data-handoff-from][data-handoff-to]').filter({hasText:'승인 후 게시 준비'}).first();
    await expect(approval).toContainText('게시 Agent');
    await approval.locator('[data-edge-evidence]').click();
    await expect(page.locator('[data-edge-source-location]')).toHaveText('.github/agents/reviewer.agent.md:9');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '본문 가로 넘침 ' + width);
  }
  await picker.setInputFiles(resolve('examples/local-flows/agents'));
  await expect(status).toContainText('agents');
  await expect(page.locator('[data-step-id][data-kind="agent"]')).toHaveCount(3);
  await picker.setInputFiles(resolve('examples/local-flows/typescript'));
  await expect(status).toContainText('typescript');
  await expect(workflow.locator('[data-kind="entry"][aria-pressed="true"]')).toHaveText(/answerTicket/);
  await picker.setInputFiles(resolve('examples/local-flows/project'));
  await expect(anchored).toHaveText('__main__.py:4');
  await workflow.locator('[data-kind="output"]').click();
  await expect(anchored).toHaveText('__main__.py:5');
  await picker.setInputFiles(directory);
  await expect(status).toContainText(basename(directory));
  await expect(page.locator('[data-feature-id]')).toHaveCount(1);
  await page.locator('[data-step-id][data-kind="model"]').click();
  await expect(anchored).toHaveText('private.js:4');
  await expect(sourcePanel).toContainText(probe);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.projectExecuted), undefined);
  assert.deepEqual(disallowed, []);
  await writeFile(source, "export function route(input) { return input; }");
  await picker.setInputFiles(directory);
  await expect(page.getByRole('heading', {name:'인식된 Agent 또는 AI 기능이 없습니다'})).toBeVisible();
  await expect(page.getByRole('button', {name:/로컬 모델|AI 분석|누락된 흐름/})).toHaveCount(0);
  // Re-select the same folder after removing its only supported file; previous results must disappear.
  await unlink(source);
  await picker.setInputFiles(directory);
  await expect(page.getByRole('heading', {name:'분석할 소스 파일이 없습니다'})).toBeVisible();
  await expect(anchored).toHaveCount(0);
  for (const [name, code] of [
    ['team.py', [
      'from agents import Agent',
      'idle = Agent(name="Independent")',
      'reviewer = Agent(name="Reviewer")',
      'writer = Agent(name="Writer", handoffs=[reviewer])',
    ]],
    ['team.ts', [
      "import { Agent } from '@openai/agents';",
      "const idle = new Agent({name:'Independent'});",
      "const reviewer = new Agent({name:'Reviewer'});",
      "const writer = new Agent({name:'Writer', handoffs:[reviewer]});",
    ]],
  ] as const) {
    const path = join(directory, name);
    exported.push(path);
    await writeFile(path, code.join('\n'));
    await picker.setInputFiles(directory);
    await expect(anchored).toHaveText(name + ':4');
    await sourcePanel.getByRole('button', {name:'전달 근거 보기'}).click();
    await expect(page.locator('[data-edge-source-location]')).toHaveText(name + ':4');
    await sourcePanel.getByRole('button', {name:'Reviewer', exact:true}).click();
    await expect(anchored).toHaveText(name + ':3');
    await unlink(path);
  }
  const archive = unzipSync(buildAgentZip({
    title:'공지 업무', files:[], resources:[],
    graph:{nodes:[
      createBlock('ai.single_task', {id:'draft', title:'공지 초안 작성'}),
      createBlock('control.branch', {id:'check', title:'검토 요청 여부', config:{expected:'검토', yesLabel:'검토 요청', noLabel:'완료'}}),
      createBlock('ai.single_task', {id:'review', title:'공지 검토'}),
      createBlock('output.answer', {id:'done', title:'완료'}),
    ], edges:[
      {id:'start', from:'draft', to:'check', out:'next', input:'in', kind:'flow'},
      {id:'yes', from:'check', to:'review', out:'yes', input:'in', kind:'flow'},
      {id:'no', from:'check', to:'done', out:'no', input:'in', kind:'flow'},
    ]},
  }));
  for (const [name, content] of Object.entries(archive)) {
    assert.ok(['AGENTS.md','CLAUDE.md','README.md'].includes(name), name);
    const path = join(directory, name);
    await writeFile(path,content);
    exported.push(path);
  }
  // A mixed folder opens its exported workflow before ordinary model functions.
  await writeFile(source, "import { generateText } from 'ai'; export const summarize = () => generateText({});");
  await picker.setInputFiles(directory);
  await expect(page.locator('[data-feature-kind="workflow"][aria-pressed="true"]')).toBeVisible();
  await page.locator('[data-step-id][data-kind="agent"]').filter({hasText:'공지 초안 작성'}).press('Enter');
  await expect(anchored).toHaveText(/^AGENTS\.md:\d+$/);
  await expect(sourcePanel).toContainText('검토 요청');
  await secondary.click();
  await page.locator('[data-feature-id]').filter({hasText:'summarize'}).click();
  await expect(anchored).toHaveText('private.js:1');
  assert.deepEqual(errors, []);
  assert.deepEqual(disallowed, []);
  console.log('PASS Windows Chrome: executable project workflows, Agent call sites and definitions, conditional returns, Studio imports, local-only folder analysis, 1280/1440/760/640 windows.');
} finally {
  await browser.close();
  for (const file of [source, unrelated, ...exported]) if (existsSync(file)) await unlink(file);
  await rmdir(directory);
}
