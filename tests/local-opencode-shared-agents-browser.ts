import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium, expect, type Page} from '@playwright/test';
import {localOpenCodeExamples} from '../src/domain/local-opencode-examples';
import {registerBrowserAccount} from './browser-account';

const baseURL = process.env.STUDIO_TEST_URL;
assert.ok(baseURL && process.env.STUDIO_TEST_DATA_DIR, '격리된 Studio 시험 서버와 자료 폴더를 지정하세요.');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(baseURL).hostname), '로컬 Studio 시험 서버를 지정하세요.');

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined)});
const examples = Object.values(localOpenCodeExamples);
const dvc = localOpenCodeExamples['report-snapshot'];
const sampleResults = new Map<string, RegExp>([
  ['agent-answer-check', /새로 실패/],
  ['customer-inquiry-review', /Q-001/],
  ['order-csv-check', /ORD-1001/],
  ['image-lossless-optimize', /1,792,661/],
  ['guideline-flashcards', /확인 필요/],
  ['supply-impact', /휴대 센서/],
  ['receipt-reconcile', /미입고 2개/],
]);

function sharedRow(page: Page, title: string) {
  return page.locator('.project-item').filter({has:page.getByText(title, {exact:true})});
}

try {
  const context = await browser.newContext({baseURL, viewport:{width:1440,height:900}, acceptDownloads:true});
  await registerBrowserAccount(context);
  const page = await context.newPage();
  await page.goto('/?view=shared');
  await expect(page.getByRole('heading', {name:'공유 Agent',exact:true})).toBeVisible();

  const projectIds = new Map<string, string>();
  for (const example of examples) {
    const row = sharedRow(page, example.title);
    await expect(row).toHaveCount(1);
    await expect(row.getByText('모두에게 공개', {exact:true})).toBeVisible();
    await expect(row).toContainText('게시 v1');
    const id = await row.locator('[data-project-id]').getAttribute('data-project-id');
    assert.ok(id, example.title + ' 게시 Agent ID');
    projectIds.set(example.id, id);

    const use = row.getByRole('button', {name:'Agent 사용',exact:true});
    await use.press('Enter');
    const dialog = page.getByRole('dialog', {name:example.title,exact:true});
    const guide = dialog.getByRole('region', {name:'로컬 OpenCode 사용법',exact:true});
    await expect(guide).toBeVisible();
    await expect(guide.locator('code').filter({hasText:new RegExp('^/' + example.id + '(?:\\s|$)')}).first()).toBeVisible();
    await expect(guide.getByText(/ZIP에 동봉된 Skill과 실행기/)).toBeVisible();
    await expect(dialog.locator('input[type=file]')).toHaveCount(0);

    const sampleResult = sampleResults.get(example.id);
    if (sampleResult) {
      const table = guide.getByRole('table', {name:'샘플 입력과 결과',exact:true});
      await expect(table).toBeVisible();
      await expect(table).toContainText(sampleResult);
      const cells = await table.getByRole('columnheader').count();
      assert.ok(cells >= 2, example.title + '의 샘플 표에 입력과 결과 열이 있어야 합니다.');
      if (example.id === 'receipt-reconcile' || example.id === 'supply-impact') {
        const scroll = guide.getByRole('region', {name:'샘플 입력과 결과 스크롤',exact:true});
        for (const width of [1280, 640, 720]) {
          await page.setViewportSize({width,height:900});
          await expect(table).toBeVisible();
          const bounds = await scroll.boundingBox();
          assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width, '표 스크롤은 창 안에 있어야 합니다.');
        }
        await page.setViewportSize({width:1440,height:900});
      }
    }

    const link = dialog.getByRole('link', {name:example.downloadLabel,exact:true});
    await expect(link).toHaveAttribute('href', example.downloadHref);
    const [download] = await Promise.all([page.waitForEvent('download'),link.press('Enter')]);
    const fileName = example.downloadHref.slice(1);
    assert.equal(download.suggestedFilename(), fileName);
    assert.deepEqual(await readFile(await download.path()), await readFile(resolve('public', fileName)));

    await dialog.getByRole('button', {name:'닫기',exact:true}).press('Enter');
    await expect(dialog).toBeHidden();
    await expect(use).toBeFocused();
  }
  assert.equal(new Set(projectIds.values()).size, 8);

  const dvcId = projectIds.get(dvc.id);
  assert.ok(dvcId);
  await page.goto('/?agent=' + encodeURIComponent(dvcId));
  const dvcDialog = page.getByRole('dialog', {name:dvc.title,exact:true});
  const dvcGuide = dvcDialog.getByRole('region', {name:'로컬 OpenCode 사용법',exact:true});
  await expect(dvcDialog).toContainText('게시 버전 1 · 모두에게 공개');
  await expect(dvcGuide).toContainText('/report-snapshot save');
  await expect(dvcGuide).toContainText('/report-snapshot replay');
  await expect(dvcGuide).toContainText('DVC(Data Version Control)');
  await expect(dvcGuide).toContainText('특정 시점에 저장해 둔 데이터의 사본');
  await expect(dvcGuide).toContainText('파일 내용으로 만든 지문');
  await expect(dvcGuide).toContainText('SHA-256');
  const dvcTable = dvcGuide.getByRole('table');
  await expect(dvcTable.getByRole('columnheader')).toHaveText(['집계 항목', '수정한 작업 CSV', '이전 ZIP에 보관된 CSV']);
  const seoul = dvcTable.getByRole('row').filter({has:page.getByRole('cell', {name:'서울',exact:true})});
  await expect(seoul.getByRole('cell')).toHaveText(['서울', '100 + 51 = 151개', '100 + 40 = 140개']);
  const total = dvcTable.getByRole('row').filter({has:page.getByRole('cell', {name:'251개',exact:true})});
  await expect(total.getByRole('cell')).toHaveText([/합계/, '251개', '240개']);
  for (const width of [1280, 1440, 640, 720]) {
    await page.setViewportSize({width,height:900});
    await expect(dvcTable).toBeVisible();
    await expect(dvcDialog.getByRole('link', {name:dvc.downloadLabel,exact:true})).toBeVisible();
    await expect.poll(async () => {
      const bounds = await dvcDialog.boundingBox();
      const tableBounds = await dvcTable.boundingBox();
      return Boolean(bounds && tableBounds && bounds.x >= 0 && bounds.x + bounds.width <= width &&
        tableBounds.x >= bounds.x && tableBounds.x + tableBounds.width <= bounds.x + bounds.width);
    }).toBe(true);
  }

  console.log('PASS 별도 공개 Agent 8개 · 로컬 OpenCode 샘플 표 · ZIP 다운로드 · 공유 주소와 분할 창');
} finally {
  await browser.close();
}
