import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {chromium, expect, type Page} from '@playwright/test';
import {registerBrowserAccount} from './browser-account';
import {withOfflineLessonServer} from './offline-lesson-server';
import type {EngineEvent} from '../src/engine/types';

const title = '지난 검토로 다음 변경 계획을 어떻게 세울까?';
const improvement = '다음 계획 제안 · 공백 입력은 오류 표시와 저장 횟수를 함께 점검하세요.';
type Candidate = 'C' | 'D';

async function openLesson(page:Page, width:number) {
  await page.goto('/?view=templates');
  await page.getByRole('combobox',{name:'실습 주제'}).selectOption({label:'소프트웨어 개발'});
  await page.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'전문가'});
  await page.locator('[data-lesson-trigger="release-review-cycle"]').press('Enter');
  const dialog = page.getByRole('dialog',{name:title, exact:true});
  const skills = dialog.getByRole('region',{name:'연결된 Skill'});
  for (const skill of ['Ruflo식 검토팀 조율','tdd','code-review']) {
    await expect(skills.getByText(skill,{exact:true})).toBeVisible();
  }
  const practice = dialog.getByRole('link',{name:'예약 메모 검증 실습 열기 (새 창)',exact:true});
  await expect(practice).toHaveAttribute('href','/examples/booking-memo.html');
  const [example] = await Promise.all([page.waitForEvent('popup'), practice.press('Enter')]);
  await expect(example).toHaveURL(url=>url.pathname==='/examples/booking-memo.html');
  await page.setViewportSize({width:width/2,height:900});
  await dialog.getByRole('button',{name:'내 사본으로 시작',exact:true}).press('Enter');
  await expect(page).toHaveURL(url=>url.searchParams.has('edit'));
  await page.setViewportSize({width,height:900});
  return example;
}

async function observe(example:Page, candidate:Candidate, width:number) {
  await example.setViewportSize({width,height:900});
  await example.getByRole('combobox',{name:'후보판',exact:true}).selectOption(candidate);
  const output = example.getByRole('textbox',{name:'검증 기록 JSON',exact:true});
  const cases = candidate === 'C' ? ['R1','R2'] : ['R2','R1'];
  let requests = 0;
  const count = (request:{url:()=>string; method:()=>string}) => {
    if (new URL(request.url()).pathname === '/examples/booking-memo.html' && request.method() === 'POST') requests++;
  };
  example.on('request', count);
  try {
    for (const id of cases) {
      const previous = requests;
      const label = id === 'R2' ? '공백 입력 검증' : '정상 메모 검증';
      await example.getByRole('button',{name:label,exact:true}).press('Enter');
      await expect.poll(async()=>JSON.parse(await output.inputValue()).observations.at(-1)?.case).toBe(id);
      const last = JSON.parse(await output.inputValue()).observations.at(-1);
      const expectedCount = id === 'R2' && candidate === 'D' ? 0 : 1;
      assert.equal(requests-previous, expectedCount, candidate+' '+id+' 실제 저장 요청 횟수');
      assert.equal(last.requests, expectedCount);
      if (id === 'R2') assert.match(last.error, /메모를 입력해 주세요/);
      else assert.equal(last.saved,'오후  예약');
    }
    const value = await output.inputValue();
    const record = JSON.parse(value);
    assert.equal(record.candidate, candidate);
    assert.deepEqual(record.observations.map((row:{case:string})=>row.case), cases);
    assert.ok(await example.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    return value;
  } finally { example.off('request',count); }
}

async function processQueue(candidate:Candidate) {
  const {workOne} = await import('../src/server/runs');
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      assert.equal(String(url),'https://api.openai.com/v1/responses');
      const {instructions, input, tools} = JSON.parse(String(init?.body));
      assert.ok(!tools?.length);
      const role = /^역할: (.+)$/m.exec(instructions)?.[1];
      if (role === '검증 계획 담당' && candidate==='D') {
        const {request} = JSON.parse(input.at(-1).content);
        assert.ok(request.includes(improvement),'후보 C에서 작성한 개선 제안이 D의 계획 담당에게 전달됩니다.');
      }
      const text = instructions.includes('업무 범위 판정') ? '{"status":"in_scope"}' :
        role === '개선 계획 담당' ? improvement : (role ?? '담당자') + '가 현재 후보의 관찰과 맡은 일을 검토했습니다.';
      return Response.json({output:[{type:'message',content:[{type:'output_text',text}]}]});
    };
    assert.ok(await workOne(),'처리할 작업이 필요합니다.');
  } finally { globalThis.fetch = original; }
}

async function runTurn(page:Page, example:Page, candidate:Candidate, width:number) {
  const panel = page.getByRole('tabpanel',{name:'실행 결과'});
  const composer = candidate === 'C' ? 'Agent에게 보낼 질문' : '같은 대화의 새 질문';
  const question = candidate === 'C' ? '후보 C를 검토해 주세요.' : '이번에는 후보 D를 검토해 주세요.';
  await panel.getByRole('textbox',{name:composer,exact:true}).fill(question);
  const responseFor = (action:string)=>page.waitForResponse(response=>response.url().endsWith('/api/studio')
    && response.request().postDataJSON()?.action===action);
  const [started] = await Promise.all([responseFor('run.start'),panel.getByRole('button',{name:'질문 실행',exact:true}).click()]);
  assert.ok(started.ok());
  const {id:runId} = (await started.json()).data;
  const turn = panel.locator('[data-run-turn="'+runId+'"]');
  async function state() {
    const response = await page.request.post('/api/studio',{data:{action:'run.get',data:{runId}}});
    assert.ok(response.ok());
    return (await response.json()).data as {state:string; error?:string; conversation:string; events:EngineEvent[]; output:string};
  }
  await processQueue(candidate);
  const waiting = await state();
  assert.equal(waiting.state,'waiting',waiting.error ?? waiting.state);
  const route = candidate==='D' ? 'regression' : 'baseline';
  assert.ok(waiting.events.some(event=>event.nodeId===route && event.kind==='result'),candidate+' 검증 경로 '+route);
  const wait = turn.locator('.run-wait');
  if (candidate==='D') {
    await expect(wait).toContainText('첫 검증 · R2 공백 입력');
    await expect(wait).toContainText(/후보 C.*저장 요청 1회/s);
  }
  const receipt = await observe(example,candidate,width/2);
  await page.setViewportSize({width:width/2,height:900});
  await wait.getByRole('textbox',{name:/검증 기록/}).fill(receipt);
  const [resumed] = await Promise.all([responseFor('run.reply'),wait.getByRole('button',{name:'같은 실행 이어가기'}).press('Enter')]);
  assert.ok(resumed.ok());
  await processQueue(candidate);
  const done = await state();
  assert.equal(done.state,'completed',done.error ?? done.state);
  const expected = candidate==='C' ? '배포 보류' : '배포 권고';
  await expect(turn.locator('.run-output')).toContainText(expected);
  if (candidate==='D') await expect(turn.locator('.run-output')).toContainText('첫 검증 · R2 공백 입력');
  const [download] = await Promise.all([page.waitForEvent('download'),
    turn.getByRole('button',{name:'후보-검증-보고서.md 내려받기',exact:true}).press('Enter')]);
  assert.equal(await readFile((await download.path())!,'utf8'),done.output);
  await page.setViewportSize({width,height:900});
  return done.conversation;
}

async function inspect(baseURL:string, offline:boolean) {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined)});
  try {
    for (const width of [1280,1440]) {
      const context = await browser.newContext({baseURL, viewport:{width,height:900}});
      try {
        const memo = '오후 예약';
        const receipt = await context.request.post('/examples/booking-memo.html',{data:{memo}});
        assert.equal(receipt.status(),200);
        assert.deepEqual(await receipt.json(),{saved:memo});
        await registerBrowserAccount(context);
        const page = await context.newPage();
        const example = await openLesson(page,width);
        if (offline) {
          await page.getByRole('button',{name:'시험 실행',exact:true}).click();
          const c = await runTurn(page,example,'C',width);
          const d = await runTurn(page,example,'D',width);
          assert.ok(c && c===d,'두 후보를 같은 시험 대화에서 검토했습니다.');
        } else {
          await observe(example,'C',width/2);
          await observe(example,'D',width/2);
        }
        console.log('PASS '+width+'/'+width/2+'px · 후보 C와 D 실측'+ (offline?' · 같은 대화의 기억과 재검증':''));
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

// Run on the local production build to exercise the real worker without contacting an external model.
if (process.env.STUDIO_TEST_URL && !process.env.STUDIO_TEST_DATA_DIR) await inspect(process.env.STUDIO_TEST_URL,false);
else await withOfflineLessonServer(url=>inspect(url,true));
