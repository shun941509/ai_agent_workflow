import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
import { createBlock, type Graph } from '../src/domain';
import { registerBrowserAccount } from './browser-account';

const baseURL = process.env.STUDIO_TEST_URL;
if (!baseURL) throw Error('격리된 작업실 시험 서버 주소가 필요합니다.');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined),
});

const projectTitle = '신청 검토 Workflow';
const unsavedName = '이번 초안의 접수 조건';
const graph: Graph = {
  nodes: [
    createBlock('input.user_request', {id:'start', title:'신청 받기', x:40, y:120}),
    createBlock('control.branch', {id:'gate', title:'저장된 접수 조건', x:350, y:120,
      config:{yesLabel:'승인 경로', noLabel:'보완 경로'}}),
    createBlock('agent.team', {id:'team', title:'심사팀', x:700, y:40, graph:{
      nodes:[
        createBlock('resource.context', {id:'criteria', title:'심사 기준', x:40, y:100}),
        createBlock('ai.single_task', {id:'review', title:'요청 대조', x:400, y:100}),
      ],
      edges:[{id:'use-criteria', from:'criteria', to:'review', out:'ref', input:'context', kind:'reference'}],
    }}),
    createBlock('output.answer', {id:'reply', title:'보완 안내', x:700, y:300}),
  ],
  edges:[
    {id:'check', from:'start', to:'gate', out:'next', input:'in', kind:'flow'},
    {id:'question', from:'start', to:'gate', out:'value', input:'input', kind:'data'},
    {id:'approve', from:'gate', to:'team', out:'yes', input:'in', kind:'flow'},
    {id:'revise', from:'gate', to:'reply', out:'no', input:'in', kind:'flow'},
  ],
};

try {
  const context = await browser.newContext({baseURL, viewport:{width:1280, height:900}});
  await registerBrowserAccount(context);
  const create = await context.request.post('/api/studio', {data:{action:'project.create', data:{title:projectTitle, graph}}});
  assert.equal(create.status(), 200);
  const project: {id:string; graph:Graph} = (await create.json()).data;
  const id = project.id;
  assert.deepEqual(project.graph.nodes.map(node => node.id), graph.nodes.map(node => node.id));
  assert.deepEqual(project.graph.edges, graph.edges);
  const read = async (): Promise<{graph:Graph; revision:number}> => {
    const response = await context.request.post('/api/studio', {data:{action:'project.open', data:{id}}});
    assert.equal(response.status(), 200);
    return (await response.json()).data;
  };
  const page = await context.newPage();
  await page.goto('/?edit=' + id);
  const actions = page.getByRole('region', {name:'설계와 실행 도구'});
  const trigger = actions.getByRole('button', {name:'Workflow 흐름도 보기', exact:true});
  const exportAgent = actions.getByRole('button', {name:'Agent 내보내기', exact:true});
  await expect(trigger.locator('xpath=following-sibling::*[1]')).toHaveAccessibleName('Agent 내보내기');
  const dialog = page.getByRole('dialog', {name:'Workflow 흐름도', exact:true});
  const node = (id:string) => dialog.locator(`[data-diagram-node="${id}"]`);
  const detail = dialog.getByRole('region', {name:'선택한 블록'});
  const list = page.getByRole('button', {name:'목록으로 편집', exact:true});
  if (await list.getAttribute('aria-pressed') !== 'true') await list.click();
  await page.locator('[data-canvas-block="gate"]').click();
  const title = page.getByRole('tabpanel', {name:'속성', exact:true}).getByRole('textbox', {name:'이름', exact:true});

  // Hold autosave while opening the viewer: a server snapshot still has the previous block name.
  const saved = Promise.withResolvers<void>();
  let saveHeld = false;
  await page.route('**/api/studio', async route => {
    if (route.request().postDataJSON()?.action === 'project.save') {
      saveHeld = true;
      await saved.promise;
    }
    await route.continue();
  });
  try {
    await title.fill(unsavedName);
    await trigger.focus();
    await trigger.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(node('gate')).toHaveAccessibleName(unsavedName);
    await expect(node('gate')).toHaveAttribute('aria-pressed', 'true');
    await expect(detail.getByRole('heading', {name:unsavedName})).toBeVisible();
    await expect.poll(() => saveHeld).toBe(true);
    assert.equal((await read()).graph.nodes.find(n => n.id === 'gate')?.title, '저장된 접수 조건');
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  } finally {
    saved.resolve();
  }
  await expect.poll(async () => (await read()).graph.nodes.find(n => n.id === 'gate')?.title).toBe(unsavedName);
  const beforeViewing = await read();

  for (const width of [1280, 1440, 760, 640]) {
    await page.setViewportSize({width, height:900});
    await expect(trigger).toBeVisible();
    await expect(exportAgent).toBeVisible();
    if (width <= 760) {
      await trigger.focus();
      await trigger.press('Enter');
    } else await trigger.click();
    await expect(dialog).toBeVisible();
    assert.ok(await dialog.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      return bounds.left >= -1 && bounds.right <= innerWidth + 1;
    }), '흐름도 대화상자의 가로 넘침 ' + width);
    await node('gate').press('Enter');
    await expect(detail.getByRole('heading', {name:unsavedName})).toBeVisible();
    await expect(detail.locator('[data-edge-id="question"]')).toContainText('전달할 값');
    await expect(detail.locator('[data-edge-id="approve"]')).toContainText('승인 경로');
    await expect(detail.locator('[data-edge-id="revise"]')).toContainText('보완 경로');
    await detail.locator('[data-edge-id="approve"]').getByRole('button').click();
    await expect(detail.getByRole('heading', {name:'심사팀'})).toBeVisible();
    await detail.getByRole('button', {name:'내부 흐름도 열기'}).press('Enter');
    await expect(node('gate')).toHaveCount(0);
    await node('review').press('Enter');
    await expect(detail.locator('[data-edge-id="use-criteria"]')).toContainText('심사 기준');
    await expect(detail.locator('[data-edge-id="use-criteria"]')).toContainText('참조');
    await dialog.getByRole('navigation', {name:'흐름도 위치'}).getByRole('button', {name:projectTitle}).click();
    await expect(node('gate')).toBeVisible();
    const external = dialog.getByRole('link', {name:/외부 프로젝트 흐름도/});
    await expect(external).toHaveAttribute('href', '/local-flows');
    if (width === 1280) {
      const [viewer] = await Promise.all([page.waitForEvent('popup'), external.click()]);
      await expect(viewer.getByRole('heading', {name:'외부 프로젝트 흐름도', exact:true})).toBeVisible();
      await viewer.close();
    }
    await dialog.getByRole('button', {name:'닫기', exact:true}).click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(title).toHaveValue(unsavedName);
    await expect(page.locator('[data-canvas-block="gate"]')).toHaveAttribute('aria-pressed', 'true');
  }
  const afterViewing = await read();
  assert.deepEqual(afterViewing.graph, beforeViewing.graph);
  assert.equal(afterViewing.revision, beforeViewing.revision);
  console.log('PASS 편집기 흐름도: 저장 전 초안, 분기·데이터·참조 연결, 팀 내부, 외부 프로젝트 보기, 읽기 전용과 포커스 복원 (1280/1440/760/640)');
} finally {
  await browser.close();
}
