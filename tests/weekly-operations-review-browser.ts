import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {chromium, expect, type Page} from '@playwright/test';
import type {EngineEvent} from '../src/engine/types';
import {registerBrowserAccount} from './browser-account';
import {withOfflineLessonServer} from './offline-lesson-server';

const title = '이번 주 운영 보고서에서 무엇부터 검토할까?';
type Week = 1 | 2 | 3;

async function openCopy(page:Page, width:number) {
  await page.goto('/?view=templates');
  await page.getByRole('combobox',{name:'실습 주제'}).selectOption({label:'업무 글쓰기'});
  await page.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'전문가'});
  const card = page.locator('[data-lesson-trigger="weekly-operations-review"]');
  await expect(card).toContainText(title);
  await card.press('Enter');
  const dialog = page.getByRole('dialog',{name:title,exact:true});
  const skills = dialog.getByRole('region',{name:'연결된 Skill'});
  for (const skill of ['writing-fragments','writing-shape']) await expect(skills.getByText(skill,{exact:true})).toBeVisible();
  await expect(dialog).toContainText('1주차');
  await expect(dialog).toContainText('3주차');
  await page.setViewportSize({width:width/2,height:900});
  await dialog.getByRole('button',{name:'내 사본으로 시작',exact:true}).press('Enter');
  await expect(page).toHaveURL(url=>url.searchParams.has('edit'));
  await page.setViewportSize({width,height:900});
  await page.getByRole('button',{name:'시험 실행',exact:true}).click();
}

// Only the model is stubbed. Routing, verification and conversation memory run in the worker.
async function processQueue(week:Week) {
  const {workOne} = await import('../src/server/runs');
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url,init) => {
      assert.equal(String(url),'https://api.openai.com/v1/responses');
      const {instructions, tools} = JSON.parse(String(init?.body));
      assert.ok(!tools?.length);
      const role = /^역할: (.+)$/m.exec(instructions)?.[1];
      let text = (role ?? '담당자')+'가 이번 주 보고서를 검토했습니다.';
      if (instructions.includes('업무 범위 판정')) text = '{"status":"in_scope"}';
      if (role === '보고서 편집 담당') {
        text = JSON.stringify({reportedTotal:({1:20,2:27,3:24})[week],
          claimSources:{['W'+week+'-C1']:'W'+week+'-S1'}});
      }
      if (role === '다음 주 검토 계획 담당') text = week+'주차 검토를 바탕으로 다음 주에는 합계와 근거를 대조하세요.';
      return Response.json({output:[{type:'message',content:[{type:'output_text',text}]}]});
    };
    assert.ok(await workOne(),'처리할 주간 보고서 검토가 있어야 합니다.');
  } finally { globalThis.fetch = original; }
}

async function runTurn(page:Page, week:Week, fresh=false) {
  const panel = page.getByRole('tabpanel',{name:'실행 결과'});
  const initial = fresh || week === 1;
  await panel.getByLabel(initial?'Agent에게 보낼 질문':'같은 대화의 새 질문').fill(week+'주차를 검토해 주세요.');
  const [start] = await Promise.all([page.waitForResponse(response=>response.url().endsWith('/api/studio')
    && response.request().postDataJSON()?.action==='run.start'),
    panel.getByRole('button',{name:'질문 실행',exact:true}).press('Enter')]);
  assert.ok(start.ok());
  const {id:runId} = (await start.json()).data;
  await processQueue(week);
  const response = await page.request.post('/api/studio',{data:{action:'run.get',data:{runId}}});
  assert.ok(response.ok());
  const done = (await response.json()).data as {state:string;error?:string;output:string;conversation:string;events:EngineEvent[]};
  assert.equal(done.state,'completed',done.error ?? done.state);
  const firstNumbers = !fresh && week === 2;
  const executed = done.events.filter(event=>event.kind==='result').map(event=>event.nodeId);
  assert.deepEqual(executed.filter(id=>id==='first-numbers'||id==='first-evidence'),
    [firstNumbers?'first-numbers':'first-evidence']);
  assert.deepEqual(executed.filter(id=>id==='fix-numbers'||id==='fix-evidence'),
    week===1?['fix-numbers']:week===2?['fix-evidence']:[]);

  const turn = panel.locator('[data-run-turn="'+runId+'"]');
  const output = turn.locator('.run-output');
  await expect(output).toContainText(week+'주차 운영 보고서 검토');
  await expect(output).toContainText('첫 검토자 · '+(firstNumbers?'합계 검토자':'근거 검토자'));
  const numbers = initial?0:1;
  const evidence = week===3?1:0;
  await expect(output).toContainText('배정 전 누적 · 합계 오류 '+numbers+'건 · 근거 누락 '+evidence+'건');
  const reason = initial?/배정 이유[^\n]*기본/:week===2?/배정 이유[^\n]*합계 오류 1건[^\n]*근거 누락 0건/
    :/배정 이유[^\n]*동률[^\n]*2주차[^\n]*근거/;
  await expect(output).toContainText(reason);
  await expect(output).toContainText((week===3?'원문':'교정안')+' 검증 · 통과');
  const proposal = '주차 검토를 바탕으로 다음 주에는 합계와 근거를 대조하세요.';
  await expect(output).toContainText('학습 담당 제안 · '+week+proposal);
  if (!initial) await expect(output).toContainText('학습 담당 제안 · '+(week-1)+proposal);
  const [download] = await Promise.all([page.waitForEvent('download'),
    turn.getByRole('button',{name:'주간-운영-검토.md 내려받기',exact:true}).press('Enter')]);
  assert.equal(download.suggestedFilename(),'주간-운영-검토.md');
  assert.equal(await readFile((await download.path())!,'utf8'),done.output);
  assert.ok(done.conversation);
  return done.conversation;
}

async function inspect(baseURL:string, offline:boolean) {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome)?chrome:undefined)});
  try {
    for (const width of [1280,1440]) {
      const context = await browser.newContext({baseURL,viewport:{width,height:900}});
      try {
        await registerBrowserAccount(context);
        const page = await context.newPage();
        await openCopy(page,width);
        if (offline) {
          const first = await runTurn(page,1);
          await page.setViewportSize({width:width/2,height:900});
          assert.equal(await runTurn(page,2),first);
          await page.setViewportSize({width,height:900});
          assert.equal(await runTurn(page,3),first);
          const panel = page.getByRole('tabpanel',{name:'실행 결과'});
          await panel.getByRole('button',{name:'실행 기록',exact:true}).click();
          const history = panel.getByRole('complementary',{name:'내 실행 기록'});
          for (const week of [1,2,3]) {
            await expect(history.getByRole('button',{name:new RegExp(week+'주차를 검토해 주세요')}))
              .toContainText(week+'주차 운영 보고서 검토');
          }
          await history.getByRole('button',{name:/새 대화/}).click();
          assert.notEqual(await runTurn(page,2,true),first);
          await expect(panel.locator('.run-output')).toHaveCount(1);
        }
        console.log('PASS '+width+'/'+width/2+'px · 주간 운영 보고서 사본'+(offline?' · 1~3주차 누적 배정과 새 대화 격리':''));
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

if (process.env.STUDIO_TEST_URL && !process.env.STUDIO_TEST_DATA_DIR) await inspect(process.env.STUDIO_TEST_URL,false);
else await withOfflineLessonServer(url=>inspect(url,true));
