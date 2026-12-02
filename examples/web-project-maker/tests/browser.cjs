// python tests/browser_run.py가 임시 서버 두 개의 수명과 압축 사본을 관리한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium, expect} = require('@playwright/test');

const [stage, origin, archive] = process.argv.slice(2);
const title = '회의실 비품';
const button = (page, name) => page.getByRole('button', {name, exact:true});
const label = (page, name) => page.getByLabel(name, {exact:true});

async function verifyLayout(page, width, themeStage) {
  for (const [size, zoom] of [[width, '100%'], [width / 2, '100%'], [width, '200%']]) {
    await page.setViewportSize({width:size, height:950});
    await page.evaluate(value => { document.documentElement.style.zoom = value; }, zoom);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '페이지 넘침 ' + size + '/' + zoom);
    const action = button(page, themeStage === 'maker' ? '새 설계' : '새 레코드');
    await action.focus();
    await expect(action).toBeFocused();
  }
  await page.evaluate(() => { document.documentElement.style.zoom = ''; });
  if (process.env.MAKER_SCREENSHOTS) {
    await fs.mkdir(process.env.MAKER_SCREENSHOTS, {recursive:true});
    await page.screenshot({path:path.join(process.env.MAKER_SCREENSHOTS, themeStage + '-' + width + '.png')});
  }
}

async function testMaker(page, width) {
  const project = label(page, '프로젝트 이름');
  const zip = button(page, '웹앱 ZIP 내려받기');
  await expect(button(page, '비품 대장')).toBeVisible();
  await button(page, '비품 대장').click();
  await expect(project).toHaveValue('비품 대장');
  await verifyLayout(page, width, 'maker');
  await button(page, '새 설계').press('Enter');
  await expect(project).toBeFocused();
  await project.fill(title);
  await label(page,'1번째 항목 이름').fill('비품명');
  await button(page, '항목 추가').click();
  await label(page,'2번째 항목 이름').fill('비품명');
  await button(page,'설계 저장').click();
  await expect(label(page,'2번째 항목 이름')).toBeFocused();
  await label(page,'2번째 항목 이름').fill('수량');
  await label(page,'2번째 항목 형식').selectOption('number');
  await button(page,'항목 추가').click();
  await label(page,'3번째 항목 이름').fill('점검일');
  await label(page,'3번째 항목 형식').selectOption('date');
  await label(page,'3번째 항목 필수').uncheck();
  const preview = page.getByRole('region', {name:'입력 화면 미리보기'});
  await expect(preview.getByRole('spinbutton')).toHaveCount(1);
  await expect(preview.locator('input[type=date]')).toHaveCount(1);
  await expect(zip).toBeDisabled();
  await button(page,'설계 저장').press('Enter');
  await expect(zip).toBeEnabled();
  await project.fill(title + ' 초안');
  await expect(zip).toBeDisabled();
  await project.fill(title);
  await expect(zip).toBeEnabled();
  await label(page,'설계 검색').fill('점검일');
  await label(page,'항목 형식 필터').selectOption('number');
  await expect(button(page,title)).toBeVisible();
  await expect(button(page,'독서 기록')).toHaveCount(0);
  const downloading = page.waitForEvent('download');
  await zip.press('Enter');
  const download = await downloading;
  assert.match(download.suggestedFilename(), /^web-project-\d+\.zip$/);
  await download.saveAs(archive);
  await button(page,'다크 모드로 전환').click();
  await page.reload();
  await expect(button(page,'라이트 모드로 전환')).toBeVisible();
  await button(page,title).click();
  await button(page,'설계 삭제').click();
  await page.getByRole('dialog').getByRole('button', {name:'취소'}).press('Enter');
  await expect(project).toHaveValue(title);
  await button(page,'설계 삭제').click();
  await button(page,'삭제 확인').press('Enter');
  await expect(button(page,title)).toHaveCount(0);
}

async function testGenerated(page, width) {
  await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await verifyLayout(page, width, 'app');
  await button(page,'새 레코드').press('Enter');
  const dialog = page.getByRole('dialog', {name:'새 레코드'});
  await expect(label(dialog,'비품명')).toBeFocused();
  await label(dialog,'비품명').fill('회의실 마이크');
  await button(dialog,'저장').click();
  await expect(label(dialog,'수량')).toBeFocused();
  await label(dialog,'수량').fill('2');
  await label(dialog,'점검일').fill('2026-12-02');
  await button(dialog,'저장').click();
  await expect(page.locator('tbody tr')).toHaveCount(3);
  await button(page,'다크 모드로 전환').press('Enter');
  await page.reload();
  await expect(button(page,'라이트 모드로 전환')).toBeVisible();
  await label(page,'검색 범위').selectOption({label:'비품명'});
  await label(page,'레코드 검색').fill('회의실 마이크');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody tr').getByRole('cell').nth(2)).toHaveText('2');
  await button(page,'편집').press('Enter');
  const longName = '📦'.repeat(120);
  await label(page,'비품명').fill(longName);
  await expect(label(page,'비품명')).toHaveValue(longName);
  await label(page,'수량').fill('0.00001');
  await button(page,'저장').press('Enter');
  await expect(page.locator('tbody tr')).toHaveCount(0);
  await label(page,'레코드 검색').fill(longName);
  await expect(label(page,'레코드 검색')).toHaveValue(longName);
  await expect(page.locator('tbody tr').getByRole('cell').nth(1)).toHaveText(longName);
  await label(page,'검색 범위').selectOption({label:'수량'});
  await label(page,'레코드 검색').fill('0.00001');
  await expect(page.locator('tbody tr').getByRole('cell').nth(2)).toHaveText('0.00001');
  await button(page,'편집').click();
  await button(page,'삭제').click();
  await button(page,'삭제 확인').press('Enter');
  await expect(page.locator('tbody tr')).toHaveCount(0);
}

async function main() {
  assert.equal(new URL(origin).hostname, '127.0.0.1');
  const browser = await chromium.launch({
    executablePath:process.env.MAKER_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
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
      const page = await context.newPage();
      page.setDefaultTimeout(6500);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(origin);
      if (stage === 'maker') await testMaker(page,width);
      else if (stage === 'app') await testGenerated(page,width);
      else throw Error('지원하지 않는 시험 단계');
      assert.deepEqual(external, []);
      assert.deepEqual(errors, []);
      console.log(stage, width, 'PASS — local requests only, Chrome', browser.version());
      await context.close();
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
