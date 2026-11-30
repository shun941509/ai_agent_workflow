import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {chromium, expect, type Page} from '@playwright/test';
import {registerBrowserAccount} from './browser-account';

const baseURL = process.env.STUDIO_TEST_URL;
assert.ok(baseURL, '격리된 작업실 주소를 지정하세요.');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined),
});
const lessons = [
  {id:'event-registration-questions', topic:'도서관', title:'행사 신청이 정원을 넘으면 어떻게 할까?',
    skills:['grilling','to-questionnaire'], field:'접수 담당자 답변', file:'운영팀-질문지.md'},
  {id:'interview-onboarding-guide', topic:'업무 글쓰기', title:'현장 인터뷰로 신입 안내문 쓰기',
    skills:['writing-fragments','writing-shape'], field:'선택한 도입', file:'신입-안내문.md'},
];

async function openCopy(page:Page, lesson:typeof lessons[number], width:number) {
  await page.setViewportSize({width,height:900});
  await page.goto('/?view=templates');
  await page.getByRole('combobox',{name:'실습 주제'}).selectOption({label:lesson.topic});
  await page.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'중급'});
  const card = page.locator('[data-lesson-trigger="'+lesson.id+'"]');
  await expect(card).toContainText(lesson.title);
  await card.click();
  const dialog = page.getByRole('dialog',{name:lesson.title,exact:true});
  const skills = dialog.getByRole('region',{name:'연결된 Skill'});
  for (const name of lesson.skills) {
    await expect(skills.getByText(name,{exact:true}).locator('..')).toContainText('원본 Skill');
  }
  await page.setViewportSize({width:width/2,height:900});
  const atlas = skills.getByRole('link',{name:'Matt Pocock의 Skill Atlas 열기 (새 탭)'});
  await atlas.focus();
  await expect(atlas).toBeInViewport();
  const popup = page.waitForEvent('popup');
  await atlas.press('Enter');
  const guide = await popup;
  try {
    await expect(guide).toHaveURL(/\/skill-books\/matt-pocock(?:#.*)?$/);
    await expect(guide.frameLocator('#atlas-view').getByRole('heading',{level:1})).toBeVisible();
  } finally {
    await guide.close();
  }
  const copy = dialog.getByRole('button',{name:'내 사본으로 시작',exact:true});
  await copy.focus();
  await expect(copy).toBeInViewport();
  await copy.press('Enter');
  await expect(page).toHaveURL(url=>url.searchParams.has('edit'));
  await page.setViewportSize({width,height:900});
  const list = page.getByRole('button',{name:'목록으로 편집',exact:true});
  if (await list.getAttribute('aria-pressed') !== 'true') await list.click();
  for (const name of lesson.skills) {
    await page.locator('[data-canvas-block="skill-'+name+'"]').press('Enter');
    const skill = page.getByRole('region',{name:'연결된 SKILL.md 지침'}).locator('.ws-picker-text');
    await expect(skill).toHaveText(await readFile('.agents/skills/'+name+'/SKILL.md','utf8'));
  }
}

async function runCopy(page:Page, lesson:typeof lessons[number], width:number) {
  await page.getByRole('button',{name:'시험 실행',exact:true}).click();
  const panel = page.getByRole('tabpanel',{name:'실행 결과'});
  await panel.getByRole('button',{name:'질문 실행',exact:true}).click();
  const form = panel.locator('.run-wait');
  const field = form.getByRole('textbox',{name:lesson.field+' 필수'});
  await expect(field).toBeVisible({timeout:30000});
  const isInterview = lesson.id === 'interview-onboarding-guide';
  const opening = width===1280 ? '교대 수첩의 주문 번호부터 살펴보세요.' : '주황 바구니 앞에서 상자 번호를 확인하세요.';
  const reply = isInterview ? opening : width===1280 ? '대기 접수는 확정입니다. 취소 자리 배정 순서는 미정입니다.' : '대기 접수 여부부터 미정입니다.';
  const download = (name:string)=>panel.getByRole('button',{name:name+' 내려받기',exact:true});
  await expect(download(lesson.file)).toHaveCount(0);
  await page.setViewportSize({width:width/2,height:900});
  await field.fill(reply);
  await form.getByRole('button',{name:'같은 실행 이어가기'}).press('Enter');
  await expect(panel.locator('.run-answer-meta .run-state')).toHaveText('완료',{timeout:30000});
  const result = panel.locator('.run-output');
  const terms = isInterview ? opening : width===1280 ? '취소' : '대기';
  await expect(result).toContainText(terms);
  const files = panel.getByRole('region',{name:'결과 파일'});
  await expect(files.getByRole('button',{name:/내려받기$/})).toHaveCount(1);
  const [file] = await Promise.all([page.waitForEvent('download'),download(lesson.file).press('Enter')]);
  assert.equal(file.suggestedFilename(),lesson.file);
  const text = await readFile((await file.path())!,'utf8');
  const runId = await panel.locator('[data-run-turn]').getAttribute('data-run-turn');
  const id = new URL(page.url()).searchParams.get('edit');
  const current = await page.request.post('/api/studio',{data:{action:'run.get',data:{id,runId}}});
  assert.ok(current.ok());
  assert.equal((await current.json()).data.output,text);
  assert.ok(text.includes(terms));
}

try {
  for (const width of [1280,1440]) {
    const context = await browser.newContext({baseURL,viewport:{width,height:900}});
    try {
      await registerBrowserAccount(context);
      const page = await context.newPage();
      for (const lesson of lessons) {
        await openCopy(page,lesson,width);
        if (process.env.STUDIO_MULTI_SKILL_LESSONS_RUN==='1') await runCopy(page,lesson,width);
        console.log('PASS '+width+' / '+width/2+' · '+lesson.title);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
