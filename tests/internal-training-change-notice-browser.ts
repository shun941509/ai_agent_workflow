import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {chromium, expect, type Page} from '@playwright/test';
import {registerBrowserAccount} from './browser-account';
import {withOfflineLessonServer} from './offline-lesson-server';

const title = '사내 교육 장소가 바뀌면 어떻게 다시 알릴까?';
const fileName = '사내-교육-변경-공지.md';
const location = '별관 2층 교육실 B';
const audience = '기존 공지를 받은 교육 신청자';
const interviewerRoles = ['공지 대상 질문', '시작 시각 확인 질문', '참석자가 할 일 질문', '공지 의도 확인'];
const writer = '사내 공지 작성 담당';
const skills = [
  {name:'interview-me', path:'.agents/skills/interview-me/SKILL.md', roles:interviewerRoles},
  {name:'internal-comms', path:'vendor/lesson-skills/internal-comms/SKILL.md', roles:[writer]},
];
const cases = [
  {width:1280, confirmed:false, schedule:'시작 시각은 아직 조정 중입니다.', action:'새 장소를 메모하고 시작 시각 확정 안내를 확인해 주세요.'},
  {width:1440, confirmed:true, schedule:'금요일 15:00 시작으로 확정했습니다.', action:'캘린더의 장소와 시작 시각을 바꿔 주세요.'},
];

async function openCopy(page:Page, width:number) {
  await page.goto('/?view=templates');
  await page.getByRole('combobox',{name:'실습 주제'}).selectOption({label:'업무 글쓰기'});
  await page.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'고급'});
  const card = page.locator('[data-lesson-trigger="internal-training-change-notice"]');
  await expect(card).toContainText(title);
  await card.press('Enter');
  const dialog = page.getByRole('dialog',{name:title,exact:true});
  const skillList = dialog.getByRole('region',{name:'연결된 Skill'});
  for (const {name,roles} of skills) {
    await expect(skillList.getByText(name,{exact:true}).locator('..')).toContainText('원본 Skill · 사용하는 블록 · '+roles.join(', '));
  }

  await page.setViewportSize({width:width/2,height:900});
  const copy = dialog.getByRole('button',{name:'내 사본으로 시작',exact:true});
  await copy.focus();
  await expect(copy).toBeInViewport();
  await copy.press('Enter');
  await expect(page).toHaveURL(url=>url.searchParams.has('edit'));

  await page.setViewportSize({width,height:900});
  const list = page.getByRole('button',{name:'목록으로 편집',exact:true});
  if (await list.getAttribute('aria-pressed') !== 'true') await list.click();
  for (const {name,path} of skills) {
    await page.locator('[data-canvas-block="skill-'+name+'"]').press('Enter');
    const preview = page.getByRole('region',{name:'연결된 SKILL.md 지침'}).locator('.ws-picker-text');
    await expect(preview).toHaveText(await readFile(path,'utf8'));
  }
}

// Drive the real worker for each submitted reply using a single controlled model response.
async function processQueuedRun(role:string, output:string, expectedInputs:string[]) {
  const {workOne} = await import('../src/server/runs');
  const originalFetch = globalThis.fetch;
  const seenRoles:string[] = [];
  try {
    globalThis.fetch = async (url,init) => {
      assert.equal(String(url),'https://api.openai.com/v1/responses');
      const {instructions,input,tools} = JSON.parse(String(init?.body)) as {
        instructions:string; input:{content:string}[]; tools?:unknown[];
      };
      assert.ok(!tools?.length);
      let text = '{"status":"in_scope"}';
      if (!instructions.includes('업무 범위 판정:')) {
        const actualRole = /^역할: (.+)$/m.exec(instructions)?.[1];
        assert.equal(actualRole,role);
        const {request,context} = JSON.parse(input.at(-1)!.content) as {request:string;context:string};
        for (const expected of expectedInputs) assert.ok((request+'\n'+context).includes(expected),expected);
        seenRoles.push(role);
        text = output;
      }
      return Response.json({output:[{type:'message',content:[{type:'output_text',text}]}]});
    };
    assert.ok(await workOne(),'처리할 사내 공지 실습이 있어야 합니다.');
    assert.deepEqual(seenRoles,[role]);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function runCopy(page:Page, {width,confirmed,schedule,action}:typeof cases[number]) {
  await page.getByRole('button',{name:'시험 실행',exact:true}).click();
  const panel = page.getByRole('tabpanel',{name:'실행 결과'});
  const [started] = await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/api/studio')&&r.request().postDataJSON()?.action==='run.start'),
    panel.getByRole('button',{name:'질문 실행',exact:true}).click(),
  ]);
  assert.ok(started.ok());
  const {id:runId} = (await started.json()).data;
  const turn = panel.locator('[data-run-turn="'+runId+'"]');
  const form = turn.locator('.run-wait');
  const summary = `${audience}에게 새 장소 ${location}을 안내합니다. ${schedule} ${action} 이 내용으로 공지 초안을 작성할까요? 맞으면 ‘예’를 입력해 주세요.`;
  const rounds = [
    {field:'공지 대상', question:'이 공지를 받아야 할 사람은 누구인가요?', reply:audience},
    {field:'시작 시각 확인', question:'교육 시작 시각은 새로 확정됐나요?', reply:schedule},
    {field:'참석자가 할 일', question:'교육 참석자가 지금 해야 할 일은 무엇인가요?', reply:action},
    {field:'공지 작성 확인', question:summary, reply:'예'},
  ];
  const timeNotice = confirmed ? schedule : '시작 시각은 확인 중입니다.';
  const notice = `# 사내 교육 변경 안내\n\n${audience}께 안내합니다. 교육 장소가 ${location}로 바뀌었습니다. ${action}\n\n${timeNotice}`;
  const downloadButton = turn.getByRole('button',{name:fileName+' 내려받기',exact:true});

  await page.setViewportSize({width:width/2,height:900});
  const received = [location];
  for (const [index,{field,question,reply}] of rounds.entries()) {
    await processQueuedRun(interviewerRoles[index],question,received);
    await expect(form).toContainText(question);
    await expect(downloadButton).toHaveCount(0);
    const textbox = form.getByRole('textbox',{name:field+' 필수',exact:true});
    await expect(form.getByRole('textbox')).toHaveCount(1);
    await textbox.fill(reply);
    const [resumed] = await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/api/studio')&&r.request().postDataJSON()?.action==='run.reply'),
      form.getByRole('button',{name:'같은 실행 이어가기',exact:true}).press('Enter'),
    ]);
    assert.ok(resumed.ok());
    received.push(reply);
  }
  await processQueuedRun(writer,notice,[...received,summary]);
  await expect(panel.locator('.run-answer-meta .run-state')).toHaveText('완료');
  const visibleNotice = turn.locator('.run-output');
  await expect(visibleNotice).toContainText(location);
  await expect(visibleNotice).toContainText(action);
  if (confirmed) await expect(visibleNotice).toContainText('금요일 15:00 시작');
  else {
    await expect(visibleNotice).toContainText('시작 시각은 확인 중입니다.');
    await expect(visibleNotice).not.toContainText('15:00');
  }
  const [download] = await Promise.all([page.waitForEvent('download'),downloadButton.press('Enter')]);
  assert.equal(download.suggestedFilename(),fileName);
  assert.equal(await readFile((await download.path())!,'utf8'),notice);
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
        console.log('PASS '+width+'/'+width/2+'px · 사내 교육 공지 실습 사본'+(withWorker?' · 시각 '+(scenario.confirmed?'확정':'미정')+'과 공지 다운로드':''));
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

if (process.env.STUDIO_TEST_URL && !process.env.STUDIO_TEST_DATA_DIR) await inspect(process.env.STUDIO_TEST_URL,false);
else await withOfflineLessonServer(url=>inspect(url,true));
