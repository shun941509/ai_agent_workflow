import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {chromium, expect, type Page} from '@playwright/test';
import {registerBrowserAccount} from './browser-account';
import {withOfflineLessonServer} from './offline-lesson-server';

const title = '이 변경을 배포해도 될까?';
const fileName = '배포-판단-보고서.md';
const reply = '후보 B의 R2 보완 기록입니다. 공백만 입력하니 오류 문구가 보였지만 저장 요청이 1회 발생했습니다.';
const qualityFinding = '품질 검토에서 공백 제거와 저장 호출 순서를 확인했습니다.';
const missingFinding = '공백만 입력한 경우의 실행 기록이 빠졌습니다.';

async function openCopy(page:Page, width:number) {
  await page.goto('/?view=templates');
  await page.getByRole('combobox',{name:'실습 주제'}).selectOption({label:'소프트웨어 개발'});
  await page.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'고급'});
  const entry = page.locator('[data-lesson-trigger="release-change-review"]');
  await expect(entry).toContainText(title);
  await entry.press('Enter');
  const dialog = page.getByRole('dialog',{name:title, exact:true});
  const skills = dialog.getByRole('region',{name:'연결된 Skill'});
  for (const skill of ['code-review','to-questionnaire','Ruflo식 검토팀 조율']) {
    await expect(skills.getByText(skill,{exact:true})).toBeVisible();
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
  for (const id of ['brief','quality','spec','questionnaire','lead']) {
    await expect(page.locator('[data-canvas-block="'+id+'"]')).toHaveCount(1);
  }
}

// Use the real worker and its checkpoint in the private test database. Only the model response is fixed.
async function processQueuedRun(evidenceLine:string) {
  const {workOne} = await import('../src/server/runs');
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      assert.equal(String(url),'https://api.openai.com/v1/responses','예제에서 외부 도구를 호출했습니다.');
      const body = JSON.parse(String(init?.body)) as {
        instructions:string; input:{content:string}[]; tools?:unknown[];
      };
      assert.ok(!body.tools?.length);
      const {context,request} = JSON.parse(body.input.at(-1)!.content) as {context:string;request:string};
      const role = body.instructions;
      let text:string;
      if (role.includes('업무 범위 판정:')) text = '{"status":"in_scope"}';
      else if (role.includes('역할: 검토 분담 담당')) text = '코드 품질 담당은 저장 경로를, 요구사항 담당은 R1·R2 실행 기록을 대조하세요.';
      else if (role.includes('역할: 코드 품질 검토 담당')) text = JSON.stringify({report:qualityFinding,missing:[]});
      else if (role.includes('역할: 요구사항 검토 담당')) {
        const hasRecord = context.includes(evidenceLine) || context.includes(JSON.stringify(evidenceLine).slice(1,-1));
        text = JSON.stringify({report:hasRecord ? 'R1과 R2를 모두 확인했습니다.' : missingFinding,
          missing:hasRecord ? [] : ['R2 실행 기록']});
      } else if (role.includes('역할: 근거 질문 담당')) {
        assert.ok(request.includes('R2 실행 기록'));
        text = 'R2에서 공백만 입력했을 때 저장 요청 횟수와 오류 문구를 확인한 기록이 있습니까?';
      } else {
        assert.ok(role.includes('역할: 배포 판단 담당'),'예상하지 않은 모델 역할입니다.');
        assert.ok(request.includes(qualityFinding),'품질 검토가 대표에게 도달하지 않았습니다.');
        const evidence = request.includes(missingFinding) ? reply : 'R1과 R2를 모두 확인했습니다.';
        assert.ok(request.includes(evidence),'요구사항 검토 또는 보완 회신이 대표에게 도달하지 않았습니다.');
        const decision = evidence===reply ? '배포 보류' : '배포 권고';
        text = '# 배포 판단 보고서\n\n' + qualityFinding + '\n\n' + evidence + '\n\n판단 · ' + decision;
      }
      return Response.json({output:[{type:'message',content:[{type:'output_text',text}]}]});
    };
    assert.ok(await workOne(),'실행할 시험 작업이 없습니다.');
  } finally {
    globalThis.fetch = original;
  }
}

async function verifyRun(page:Page, width:number) {
  const missing = width===1440;
  await page.locator('[data-canvas-block="tests"]').press('Enter');
  const record = page.getByRole('textbox',{name:'자료 원문', exact:true});
  const lines = (await record.inputValue()).split('\n');
  const r2 = lines.find(line=>line.startsWith('R2 ·'));
  assert.ok(r2,'기본 테스트 기록에서 R2 관찰을 찾을 수 없습니다.');
  if (missing) {
    await record.fill(lines.filter(line=>line!==r2).join('\n'));
    await page.getByRole('button',{name:'변경 적용',exact:true}).click();
    await expect(page.getByRole('status').filter({hasText:/^저장됨$/})).toBeVisible();
  }
  await page.getByRole('button',{name:'시험 실행',exact:true}).click();
  const panel = page.getByRole('tabpanel',{name:'실행 결과'});
  const started = page.waitForResponse(r=>r.url().endsWith('/api/studio') && r.request().postDataJSON()?.action==='run.start');
  await panel.getByRole('button',{name:'질문 실행',exact:true}).click();
  assert.ok((await started).ok());
  await processQueuedRun(r2);
  await page.setViewportSize({width:width/2,height:900});
  if (missing) {
    const wait = panel.locator('.run-wait');
    await expect(wait).toContainText('R2');
    await expect(panel.getByRole('button',{name:fileName+' 내려받기'})).toHaveCount(0);
    await wait.getByRole('textbox',{name:'추가 검증 근거 필수'}).fill(reply);
    const resumed = page.waitForResponse(r=>r.url().endsWith('/api/studio') && r.request().postDataJSON()?.action==='run.reply');
    await wait.getByRole('button',{name:'같은 실행 이어가기'}).press('Enter');
    assert.ok((await resumed).ok());
    await processQueuedRun(r2);
  }
  await expect(panel.locator('.run-answer-meta .run-state')).toHaveText('완료');
  await expect(panel.locator('.run-output')).toContainText(missing ? reply : 'R1과 R2를 모두 확인했습니다.');
  await expect(panel.locator('.run-output')).toContainText(missing ? '배포 보류' : '배포 권고');
  const button = panel.getByRole('button',{name:fileName+' 내려받기', exact:true});
  const [download] = await Promise.all([page.waitForEvent('download'),button.press('Enter')]);
  assert.equal(download.suggestedFilename(),fileName);
  const file = await readFile((await download.path())!,'utf8');
  const runId = await panel.locator('[data-run-turn]').getAttribute('data-run-turn');
  const result = await page.request.post('/api/studio',{data:{action:'run.get',data:{runId}}});
  assert.ok(result.ok());
  const run = (await result.json()).data;
  assert.equal(file,run.output);
  assert.equal(run.events.some((e:{nodeId:string;kind:string})=>e.nodeId==='reply' && e.kind==='wait'),missing);
  assert.ok(!run.events.some((e:{kind:string})=>e.kind==='tool'));
}

async function inspect(baseURL:string, withWorker:boolean) {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined)});
  try {
    for (const width of [1280,1440]) {
      const context = await browser.newContext({baseURL,viewport:{width,height:900}});
      try {
        await registerBrowserAccount(context);
        const page = await context.newPage();
        await openCopy(page,width);
        if (withWorker) await verifyRun(page,width);
        console.log('PASS ' + width + '/' + width/2 + ' ' + title + (withWorker ? (width===1440 ? ' · 근거 보완 후 다운로드' : ' · 질문 없이 다운로드') : ' · 사본 및 역할'));
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

// Standalone after a production build: node --import tsx tests/release-change-review-browser.ts
if (process.env.STUDIO_TEST_URL) await inspect(process.env.STUDIO_TEST_URL,false);
else await withOfflineLessonServer(url=>inspect(url,true));
