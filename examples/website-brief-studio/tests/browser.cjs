const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, expect } = require('@playwright/test');

const [stage, origin, archive] = process.argv.slice(2);
const title = '마을 기록실';
const brief = `사이트명: ${title}
소개: 주민들이 남긴 사진과 이야기를 소개합니다.
페이지: 소개, 일정, FAQ, 문의
기능: 검색, 문의 접수, 온라인 결제
분위기: 따뜻한 색
일정: 토요일 오후 2시 | 골목 이야기 읽기
FAQ: 사진 없이 참여해도 되나요? | 이야기도 환영합니다.
문의: 기록실에 궁금한 점을 남겨 주세요.`;
const button = (page, name) => page.getByRole('button', {name, exact:true});
const heading = (page, name) => page.getByRole('heading', {name, exact:true});

async function layout(page, width) {
  for (const [size, zoom] of [[width, '100%'], [width / 2, '100%'], [width, '200%']]) {
    await page.setViewportSize({width:size, height:950});
    await page.evaluate(value => { document.documentElement.style.zoom = value; }, zoom);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '페이지 가로 넘침 ' + size + '/' + zoom);
  }
  await page.evaluate(() => { document.documentElement.style.zoom = ''; });
}

async function screenshot(page, name) {
  const directory = process.env.BRIEF_SCREENSHOTS;
  if (!directory) return;
  await fs.mkdir(directory, {recursive:true});
  await page.screenshot({path:path.join(directory, name + '.png')});
}

async function explore(page, isPreview) {
  await expect(heading(page, title)).toBeVisible();
  await page.getByRole('link', {name:'일정', exact:true}).first().press('Enter');
  await expect(heading(page, '토요일 오후 2시')).toBeVisible();
  const search = page.getByRole('searchbox', {name:'사이트 검색'});
  await search.fill('골목 이야기');
  await search.press('Enter');
  await expect(page.getByRole('link', {name:'토요일 오후 2시'})).toBeVisible();
  await page.getByRole('link', {name:/자주 묻는 질문|^FAQ$/}).first().click();
  await page.getByText('사진 없이 참여해도 되나요?',{exact:true}).press('Enter');
  await expect(page.getByText('이야기도 환영합니다.',{exact:true})).toBeVisible();
  await page.getByRole('link', {name:'문의', exact:true}).first().click();
  if (isPreview) {
    await expect(button(page, '문의 남기기')).toBeDisabled();
  } else {
    await expect(button(page, '문의 남기기')).toBeEnabled();
  }
}

async function makeSite(page, width) {
  const request = page.getByRole('textbox', {name:'웹사이트 요구사항'});
  await button(page, '샘플 불러오기').press('Enter');
  await expect(request).toHaveValue(/동네 공방/);
  await request.fill(brief);
  await button(page,'구성안 제안').press('Enter');
  await expect(page.getByLabel('사이트 이름',{exact:true})).toHaveValue(title);
  await expect(page.getByText(/온라인 결제/).filter({visible:true}).first()).toBeVisible();
  await expect(page.getByLabel('검색 추가')).toBeChecked();
  await expect(page.getByLabel('문의 접수 추가')).toBeChecked();
  await page.getByLabel('사이트 소개',{exact:true}).fill('사진과 이야기를 함께 모으는 공간입니다.');
  await layout(page, width);
  await screenshot(page, 'plan-' + width);
  await button(page,'구성안 확인 후 사이트 생성').press('Enter');
  const frame = page.frameLocator('iframe[title="생성된 웹사이트 미리보기"]');
  await expect(frame.getByText('사진과 이야기를 함께 모으는 공간입니다.', {exact:true})).toBeVisible();
  await explore(frame, true);
  await layout(page, width);
  const pending = page.waitForEvent('download');
  await button(page,'웹사이트 ZIP 내려받기').press('Enter');
  const result = await pending;
  assert.match(result.suggestedFilename(), /^website-\d+\.zip$/);
  await result.saveAs(archive);
  await button(page, '다크 모드').press('Enter');
  await page.reload();
  await expect(button(page, '라이트 모드')).toBeVisible();
  const search = page.getByRole('searchbox',{name:'프로젝트 검색'});
  await search.fill(title);
  await page.getByLabel('분위기로 필터').selectOption('warm');
  await button(page,title).press('Enter');
  await expect(heading(frame,title)).toBeVisible();
  await button(page,'프로젝트 삭제').press('Enter');
  const confirmation = page.getByRole('dialog',{name:'프로젝트 삭제'});
  await expect(confirmation).toBeVisible();
  await button(confirmation,'삭제 확인').press('Enter');
  await expect(button(page,title)).toHaveCount(0);
}

async function checkSite(page, width) {
  await layout(page, width);
  await screenshot(page, 'site-' + width);
  await expect(page.getByText('사진과 이야기를 함께 모으는 공간입니다.', {exact:true})).toBeVisible();
  await explore(page, false);
  const name = page.getByRole('textbox',{name:'이름',exact:true});
  await name.fill('시험 방문자 ' + width);
  await page.getByRole('textbox',{name:'문의 내용',exact:true}).fill('기록 행사에 참여하고 싶습니다.');
  await button(page,'문의 남기기').press('Enter');
  await expect(page.getByText(/접수되었습니다|문의.*저장/).first()).toBeVisible();
  await page.getByRole('link',{name:'로컬 문의 내역'}).click();
  const record = page.getByRole('article').filter({has:heading(page,'시험 방문자 ' + width)});
  await expect(record).toBeVisible();
  await button(record,'처리 완료로 표시').press('Enter');
  await expect(record.getByText('처리 완료',{exact:true})).toBeVisible();
  await record.getByText('삭제',{exact:true}).press('Enter');
  await button(record,'삭제 확인').press('Enter');
  await expect(record).toHaveCount(0);
}

async function main() {
  assert.equal(new URL(origin).hostname, '127.0.0.1');
  const browser = await chromium.launch({
    executablePath:process.env.BRIEF_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--disable-background-networking','--disable-component-update','--proxy-server=http://127.0.0.1:1',
      '--proxy-bypass-list=127.0.0.1','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try {
    for (const width of [1280,1440]) {
      const context = await browser.newContext({viewport:{width,height:950},colorScheme:'light',serviceWorkers:'block'});
      const external = [], errors = [];
      await context.route(/^https?:/,route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        external.push(route.request().url());
        return route.abort();
      });
      try {
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        page.setDefaultTimeout(7500);
        await page.goto(origin);
        if (stage === 'maker') await makeSite(page,width);
        else if (stage === 'app') await checkSite(page,width);
        else throw Error('지원하지 않는 시험 단계');
        assert.deepEqual(external, []);
        assert.deepEqual(errors, []);
        console.log(stage, width, 'PASS — loopback and isolated ZIP, Chrome', browser.version());
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
