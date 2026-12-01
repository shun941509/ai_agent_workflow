import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {chromium, expect, type Page} from '@playwright/test';
import {registerBrowserAccount} from './browser-account';
import {withOfflineLessonServer} from './offline-lesson-server';

const title = '구매 결재가 끝나면 예산도 확보된 걸까?';
const skillRoles = [
  {skill:'api-and-interface-design', role:'API 계약 설계 담당', file:'예산-확보-API-계약서.md'},
  {skill:'documentation-and-adrs', role:'설계 결정 기록 담당', file:'예산-확보-결정-기록.md'},
] as const;
const cases = [
  {width:1280, owner:'예산 시스템', reason:'잔액과 확보 내역을 한곳에서 관리합니다. 예산 시스템이 실패하면 구매 확정을 기다려야 합니다.'},
  {width:1440, owner:'구매 시스템', reason:'구매 요청과 예산 확보를 같은 업무 흐름에서 관리합니다. 다른 지출 경로와 잔액을 맞춰야 합니다.'},
] as const;

async function openCopy(page:Page, width:number) {
  await page.goto('/?view=templates');
  await page.getByRole('combobox',{name:'실습 주제'}).selectOption({label:'소프트웨어 개발'});
  await page.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'고급'});
  const card = page.locator('[data-lesson-trigger="purchase-budget-reservation"]');
  await expect(card).toContainText(title);
  await card.press('Enter');
  const dialog = page.getByRole('dialog',{name:title,exact:true});
  const skills = dialog.getByRole('region',{name:'연결된 Skill'});
  for (const {skill,role} of skillRoles) {
    await expect(skills.getByText(skill,{exact:true}).locator('..')).toContainText('원본 Skill · 사용하는 블록 · '+role);
  }
  await page.setViewportSize({width:width/2,height:900});
  const start = dialog.getByRole('button',{name:'내 사본으로 시작',exact:true});
  await start.focus();
  await expect(start).toBeInViewport();
  await start.press('Enter');
  await expect(page).toHaveURL(url=>url.searchParams.has('edit'));

  await page.setViewportSize({width,height:900});
  const list = page.getByRole('button',{name:'목록으로 편집',exact:true});
  if (await list.getAttribute('aria-pressed') !== 'true') await list.click();
  for (const {skill} of skillRoles) {
    await page.locator('[data-canvas-block="skill-'+skill+'"]').press('Enter');
    const source = page.getByRole('region',{name:'연결된 SKILL.md 지침'}).locator('.ws-picker-text');
    await expect(source).toHaveText(await readFile('.agents/skills/'+skill+'/SKILL.md','utf8'));
  }
}

// The isolated Studio server only queues runs. Run the real worker here with recorded model replies.
async function processQueuedRun(replies?:{owner:string; reason:string; contract:string; decision:string}) {
  const {workOne} = await import('../src/server/runs');
  const original = globalThis.fetch;
  const roles:string[] = [];
  try {
    globalThis.fetch = async (url,init) => {
      assert.equal(String(url),'https://api.openai.com/v1/responses');
      const {instructions,input,tools} = JSON.parse(String(init?.body)) as {
        instructions:string; input:{content:string}[]; tools?:unknown[];
      };
      assert.ok(!tools?.length);
      let text = '{"status":"in_scope"}';
      if (!instructions.includes('업무 범위 판정:')) {
        assert.ok(replies,'학습자가 회신하기 전에 문서 작성 담당이 실행됐습니다.');
        const role = /^역할: (.+)$/m.exec(instructions)?.[1];
        const {request,context} = JSON.parse(input.at(-1)!.content) as {request:string;context:string};
        assert.ok((request+'\n'+context).includes(replies.owner));
        assert.ok((request+'\n'+context).includes(replies.reason));
        if (role === skillRoles[0].role) text = replies.contract;
        else {
          assert.equal(role,skillRoles[1].role);
          assert.ok(request.includes(replies.contract));
          text = replies.decision;
        }
        roles.push(role!);
      }
      return Response.json({output:[{type:'message',content:[{type:'output_text',text}]}]});
    };
    assert.ok(await workOne(),'처리할 예산 확보 실습이 있어야 합니다.');
    assert.deepEqual(roles,replies ? skillRoles.map(({role})=>role) : []);
  } finally {
    globalThis.fetch = original;
  }
}

async function runCopy(page:Page, {width,owner,reason}:typeof cases[number]) {
  await page.getByRole('button',{name:'시험 실행',exact:true}).click();
  const panel = page.getByRole('tabpanel',{name:'실행 결과'});
  const [started] = await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/api/studio')&&r.request().postDataJSON()?.action==='run.start'),
    panel.getByRole('button',{name:'질문 실행',exact:true}).click(),
  ]);
  assert.ok(started.ok());
  const {id:runId} = (await started.json()).data;
  await processQueuedRun();
  const turn = panel.locator('[data-run-turn="'+runId+'"]');
  const names = skillRoles.map(({file})=>file);
  for (const file of names) await expect(turn.getByRole('button',{name:file+' 내려받기'})).toHaveCount(0);

  await page.setViewportSize({width:width/2,height:900});
  const form = panel.locator('.run-wait');
  await form.getByRole('textbox',{name:'예산 확보를 확정할 시스템 필수',exact:true}).fill(owner);
  await form.getByRole('textbox',{name:'선택 이유와 감수할 점 필수',exact:true}).fill(reason);
  const [resumed] = await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/api/studio')&&r.request().postDataJSON()?.action==='run.reply'),
    form.getByRole('button',{name:'같은 실행 이어가기',exact:true}).press('Enter'),
  ]);
  assert.ok(resumed.ok());

  const contract = '# 예산 확보 API 계약서\n\n'+owner+'에서 예산 확보를 확정합니다.\n\n두 요청 중 한 건만 확보하고 같은 요청을 재시도하면 최초 결과를 반환합니다.';
  const decision = '# 예산 확보 결정 기록\n\n확정 주체 · '+owner+'\n\n선택 이유와 감수할 점 · '+reason;
  await processQueuedRun({owner,reason,contract,decision});
  await expect(panel.locator('.run-answer-meta .run-state')).toHaveText('완료');
  const output = turn.locator('.run-output');
  await expect(output).toContainText('예산 확보 API 계약서');
  await expect(output).toContainText('예산 확보 결정 기록');
  await expect(output).toContainText(reason);
  const files = turn.getByRole('region',{name:'결과 파일'});
  await expect(files.getByRole('button',{name:/내려받기$/})).toHaveCount(2);
  for (const [index,name] of names.entries()) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      files.getByRole('button',{name:name+' 내려받기',exact:true}).press('Enter'),
    ]);
    assert.equal(download.suggestedFilename(),name);
    assert.equal(await readFile((await download.path())!,'utf8'),[contract,decision][index]);
  }
}

async function inspect(baseURL:string, withWorker:boolean) {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome)?chrome:undefined)});
  try {
    for (const scenario of cases) {
      const {width} = scenario;
      const context = await browser.newContext({baseURL,viewport:{width,height:900}});
      try {
        await registerBrowserAccount(context);
        const page = await context.newPage();
        await openCopy(page,width);
        if (withWorker) await runCopy(page,scenario);
        console.log('PASS '+width+'/'+width/2+'px · 구매 결재 실습 사본'+(withWorker?' · 회신과 문서 두 개 내려받기':''));
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

// Standalone after a production build: node --import tsx tests/purchase-budget-reservation-browser.ts
if (process.env.STUDIO_TEST_URL && !process.env.STUDIO_TEST_DATA_DIR) await inspect(process.env.STUDIO_TEST_URL,false);
else await withOfflineLessonServer(url=>inspect(url,true));
