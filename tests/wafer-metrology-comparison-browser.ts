import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {chromium, expect, type Page} from '@playwright/test';
import {registerBrowserAccount} from './browser-account';
import {withOfflineLessonServer} from './offline-lesson-server';
import {inScopeReply} from './scope-fixture';

const title = '같은 웨이퍼인데 계측기마다 값이 다르면 무엇부터 확인할까?';
const roles = [
  {skill:'domain-modeling', title:'측정 조건 정리 담당'},
  {skill:'debugging-and-error-recovery', title:'계측 차이 분석 담당'},
  {skill:'observability-and-instrumentation', title:'측정 기록 설계 담당'},
  {skill:'planning-and-task-breakdown', title:'재측정 계획 담당'},
  {skill:'verification-before-completion', title:'원본 대조 검증 담당'},
  {skill:'internal-comms', title:'교대 인계 작성 담당'},
] as const;
const scenarios = [
  {width:1280, id:'A', priority:'장비 B 측정 조건 확인', firstCheck:'B의 점검용 시편 기록을 먼저 확인합니다.'},
  {width:1440, id:'B', priority:'웨이퍼 측정 위치·레시피 확인', firstCheck:'같은 웨이퍼의 측정 지점을 먼저 대조합니다.'},
] as const;
const fileNames = ['측정값-대조표.csv', '재측정-계획.md', '교대-인계서.md'] as const;

async function openCopy(page:Page, width:number) {
  await page.goto('/?view=templates');
  await page.getByRole('combobox',{name:'실습 주제'}).selectOption({label:'반도체 계측'});
  await page.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'전문가'});
  const card = page.locator('[data-lesson-trigger="wafer-metrology-comparison"]');
  await expect(card).toContainText(title);
  await card.press('Enter');
  const dialog = page.getByRole('dialog',{name:title,exact:true});
  const skills = dialog.getByRole('region',{name:'연결된 Skill'});
  for (const role of roles) {
    await expect(skills.getByText(role.skill,{exact:true}).locator('..')).toContainText('원본 Skill · 사용하는 블록 · '+role.title);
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
  for (const {skill} of roles) {
    await page.locator('[data-canvas-block="skill-'+skill+'"]').press('Enter');
    const preview = page.getByRole('region',{name:'연결된 SKILL.md 지침'}).locator('.ws-picker-text');
    const folder = skill === 'internal-comms' ? 'vendor/lesson-skills' : '.agents/skills';
    await expect(preview).toHaveText(await readFile(folder+'/'+skill+'/SKILL.md','utf8'));
  }
}

async function work(replies?:{firstCheck:string; priority:string; outputs:string[]}) {
  const {workOne} = await import('../src/server/runs');
  const savedFetch = globalThis.fetch;
  const called:string[] = [];
  try {
    globalThis.fetch = async (url,init) => {
      assert.equal(String(url),'https://api.openai.com/v1/responses');
      const payload = JSON.parse(String(init?.body)) as {instructions:string; input:{content:string}[]; tools?:unknown[]};
      assert.ok(!payload.tools?.length);
      let text = inScopeReply;
      if (!payload.instructions.includes('업무 범위 판정:')) {
        assert.ok(replies, '실습자가 회신하기 전에 문서 작성 담당이 실행됐습니다.');
        const index = called.length;
        const role = /^역할: (.+)$/m.exec(payload.instructions)?.[1];
        assert.equal(role,roles[index]?.title);
        const {request} = JSON.parse(payload.input.at(-1)!.content) as {request:string};
        assert.ok(request.includes(replies.priority));
        assert.ok(request.includes(replies.firstCheck));
        if (index) assert.ok(request.includes(replies.outputs[index-1]));
        text = replies.outputs[index];
        called.push(role!);
      }
      return Response.json({output:[{type:'message',content:[{type:'output_text',text}]}]});
    };
    assert.ok(await workOne(), '처리할 계측 실습 실행이 있어야 합니다.');
    assert.deepEqual(called, replies ? roles.map(role=>role.title) : []);
  } finally {
    globalThis.fetch = savedFetch;
  }
}

async function runCopy(page:Page, {width,id,priority,firstCheck}:typeof scenarios[number]) {
  await page.getByRole('button',{name:'시험 실행',exact:true}).click();
  const panel = page.getByRole('tabpanel',{name:'실행 결과'});
  const [started] = await Promise.all([
    page.waitForResponse(response=>response.url().endsWith('/api/studio')&&response.request().postDataJSON()?.action==='run.start'),
    panel.getByRole('button',{name:'질문 실행',exact:true}).click(),
  ]);
  assert.ok(started.ok());
  const {id:runId} = (await started.json()).data;
  await work();

  const turn = panel.locator('[data-run-turn="'+runId+'"]');
  await expect(turn.getByRole('region',{name:'결과 파일'})).toHaveCount(0);
  await page.setViewportSize({width:width/2,height:900});
  const form = panel.locator('.run-wait');
  await form.getByRole('textbox',{name:'실습 사례 필수',exact:true}).fill(id);
  await form.getByRole('textbox',{name:'먼저 확인할 항목 필수',exact:true}).fill(firstCheck);
  const [resumed] = await Promise.all([
    page.waitForResponse(response=>response.url().endsWith('/api/studio')&&response.request().postDataJSON()?.action==='run.reply'),
    form.getByRole('button',{name:'같은 실행 이어가기',exact:true}).press('Enter'),
  ]);
  assert.ok(resumed.ok());
  const plan = '# 재측정 계획\n\n'+priority+'부터 수행합니다.\n\n원본에서 지점 두 곳의 B−A를 검산했습니다.';
  const handoff = '# 교대 인계서\n\n먼저 확인할 일은 '+priority+'입니다. 원인은 확인 중입니다.';
  await work({firstCheck,priority,outputs:[
    '장비, 웨이퍼, 지점, 측정 축과 레시피를 대조합니다.',
    '우선 항목은 '+priority+'입니다.',
    '장비 ID와 측정 시각을 기록합니다.',
    '# 재측정 계획 초안\n\n'+priority+'부터 수행합니다.',
    plan,
    handoff,
  ]});
  await expect(panel.locator('.run-answer-meta .run-state')).toHaveText('완료');
  await expect(turn.locator('.run-output')).toContainText(priority);
  const files = turn.getByRole('region',{name:'결과 파일'});
  await expect(files.getByRole('button',{name:/내려받기$/})).toHaveCount(3);
  for (const name of fileNames) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      files.getByRole('button',{name:name+' 내려받기',exact:true}).press('Enter'),
    ]);
    assert.equal(download.suggestedFilename(),name);
    const content = await readFile((await download.path())!,'utf8');
    switch (name) {
      case '측정값-대조표.csv': {
        const [header, ...rows] = content.split(/\r?\n/);
        const difference = header.split(',').indexOf('"B−A (nm)"');
        assert.notEqual(difference, -1);
        const paired = rows.filter(row=>row.startsWith('"웨이퍼 대조",'));
        assert.deepEqual(paired.map(row=>Number(row.split(',')[difference].slice(1,-1))), [3, 3]);
        assert.ok(rows.some(row=>row.startsWith('"비교 제외",')&&row.includes('"P3"')));
        break;
      }
      case '재측정-계획.md': assert.equal(content,plan); break;
      case '교대-인계서.md': assert.equal(content,handoff); break;
    }
  }
}

async function inspect(baseURL:string, withWorker:boolean) {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome)?chrome:undefined)});
  try {
    for (const scenario of scenarios) {
      const {width,id} = scenario;
      const context = await browser.newContext({baseURL,viewport:{width,height:900}});
      try {
        await registerBrowserAccount(context);
        const page = await context.newPage();
        await openCopy(page,width);
        if (withWorker) await runCopy(page,scenario);
        console.log('PASS '+width+'/'+width/2+'px · 웨이퍼 계측 실습 사례 '+id+(withWorker?' · 회신과 파일 세 개 내려받기':''));
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

// Standalone after a production build: node --import tsx tests/wafer-metrology-comparison-browser.ts
if (process.env.STUDIO_TEST_URL && !process.env.STUDIO_TEST_DATA_DIR) await inspect(process.env.STUDIO_TEST_URL,false);
else await withOfflineLessonServer(url=>inspect(url,true));
