import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium, expect, type Locator, type Page} from '@playwright/test';
import ExcelJS from 'exceljs';
import {strFromU8, unzipSync} from 'fflate';
import {registerBrowserAccount} from './browser-account';

const baseURL = process.env.STUDIO_TEST_URL ?? 'http://127.0.0.1:3000';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined)});
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

async function download(page:Page, link:Locator) {
  const [item] = await Promise.all([page.waitForEvent('download'), link.press('Enter')]);
  const stream = await item.createReadStream();
  assert.ok(stream, item.suggestedFilename());
  const chunks:Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

async function openGenerator(page:Page, width:number) {
  await page.goto('/?view=templates');
  await page.getByRole('combobox',{name:'실습 주제'}).selectOption({label:'업무 글쓰기'});
  await page.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'고급'});
  await page.locator('[data-lesson-trigger="management-report"]').press('Enter');
  const dialog = page.getByRole('dialog',{name:'경영 실적을 어떤 차트와 결론으로 보고할까?'});
  await expect(dialog.getByRole('region',{name:'연결된 Skill'}).locator('dt')).toHaveCount(6);
  const link = dialog.getByRole('link',{name:/경영 보고·발표 생성기 열기/});
  await page.setViewportSize({width:width/2,height:900});
  await link.focus();
  await expect(link).toBeInViewport();
  const [generator] = await Promise.all([page.waitForEvent('popup'), link.press('Enter')]);
  await expect(generator).toHaveURL(/\/examples\/management-report$/);
  await expect(generator.getByRole('heading',{name:'경영 보고·발표 생성기'})).toBeVisible();
  // 브라우저 창을 나눈 상태에서도 본문은 뷰포트 안에서 줄바꿈한다.
  const fits = () => generator.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  await generator.setViewportSize({width:width/2,height:900});
  assert.ok(await fits(), width/2 + 'px에서 화면 전체가 가로로 넘칩니다.');
  await generator.setViewportSize({width,height:900});
  assert.ok(await fits(), width + 'px에서 화면 전체가 가로로 넘칩니다.');
  return generator;
}

function deckParts(bytes:Buffer) {
  const files = unzipSync(bytes);
  assert.equal(Object.keys(files).filter(path => /^ppt\/slides\/slide\d+\.xml$/.test(path)).length,26);
  assert.equal(Object.keys(files).filter(path => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(path)).length,26);
  assert.ok(Object.keys(files).filter(path => /^ppt\/charts\/chart\d+\.xml$/.test(path)).length >= 52);
  const slide = strFromU8(files['ppt/slides/slide1.xml']);
  assert.match(slide, /<a:tbl>/);
  return {slide, chart:strFromU8(files['ppt/charts/chart1.xml']), notes:strFromU8(files['ppt/notesSlides/notesSlide1.xml'])};
}

async function exercise(page:Page, width:number) {
  const bundle = unzipSync(await download(page,page.getByRole('link',{name:'전체 자료 ZIP 받기'})));
  assert.deepEqual(Object.keys(bundle).sort(),['blank.pptx','presenter.html','preview.pdf','sample.pptx','source.xlsx']);
  const cover = page.getByRole('img',{name:/실제 보고서 첫 장/});
  await expect.poll(() => cover.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(900);
  const previewLink = page.getByRole('link',{name:'26장 미리보기'});
  const href = await previewLink.getAttribute('href');
  assert.ok(href);
  const pdf = await page.request.get(href);
  assert.equal(pdf.status(),200);
  const pdfBytes = (await pdf.body()).toString('latin1');
  assert.ok(pdfBytes.startsWith('%PDF-'));
  assert.match(pdfBytes, /\/Count\s+26\b/);
  await page.getByRole('link',{name:'발표자 수첩',exact:true}).press('Enter');
  await expect(page.getByRole('heading',{name:'경영 보고 발표자 수첩',exact:true})).toBeVisible();
  const topics = page.locator('nav#contents a');
  await expect(topics).toHaveCount(26);
  await topics.last().press('Enter');
  const page26 = page.locator('section#page-26');
  await page26.getByText('작업실에 복사할 보고 근거',{exact:true}).press('Enter');
  await expect(page26.locator('pre')).toContainText('결론');
  await page.goto('/examples/management-report');
  const sample = deckParts(await download(page,page.getByRole('link',{name:'완성형 보고서',exact:true})));
  const blank = deckParts(await download(page,page.getByRole('link',{name:'빈 발표 양식',exact:true})));
  assert.doesNotMatch(blank.slide, /173\.6억/);
  assert.match(sample.slide, /173\.6억/);
  const excel = await download(page,page.getByRole('link',{name:'예제 Excel',exact:true}));
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(new Uint8Array(excel).buffer);
  const sheet = book.getWorksheet('월별실적')!;
  const headers = sheet.getRow(1).values as string[];
  const cell = sheet.getRow(sheet.rowCount).getCell(headers.indexOf('매출'));
  assert.equal(typeof cell.value, 'number');
  cell.value = Number(cell.value) + 50;
  const modified = Buffer.from(await book.xlsx.writeBuffer());
  const form = page.locator('input[type=file]');
  const generate = page.getByRole('button',{name:'보고 자료 만들기'});
  await expect(generate).toBeDisabled();
  const mutations:string[] = [];
  page.on('request',req=>{if (req.method() === 'POST') mutations.push(req.url());});
  await form.setInputFiles({name:'손상.xlsx',mimeType:mime,buffer:Buffer.from('워크북이 아닌 예제')});
  await generate.press('Enter');
  const error = page.getByRole('alert').filter({hasText:'XLSX 파일을 읽을 수 없습니다.'});
  await expect(error).toBeVisible();
  await page.setViewportSize({width:width/2, height:900});
  await form.setInputFiles({name:'수정실적.xlsx',mimeType:mime,buffer:modified});
  await expect(error).toHaveCount(0);
  await generate.scrollIntoViewIfNeeded();
  await generate.focus();
  await expect(generate).toBeInViewport();
  await generate.press('Enter');
  await expect(page.getByRole('heading',{name:/2025-12 보고서 · 26장/})).toBeVisible({timeout:60_000});
  const generated = await download(page,page.getByRole('link',{name:'새 PowerPoint 다운로드'}));
  const latest = deckParts(generated);
  assert.match(latest.slide, /223\.6억/);
  assert.match(sample.chart, /<c:v>173\.56<\/c:v>/);
  assert.match(latest.chart, /<c:v>223\.56<\/c:v>/);
  assert.match(latest.notes, /223\.6억/);
  const guide = (await download(page,page.getByRole('link',{name:'새 발표자 수첩 다운로드'}))).toString('utf8');
  assert.match(guide, /223\.6억/);
  assert.match(guide, /사용자 통합문서/);
  assert.equal((guide.match(/작업실에 복사할 보고 근거/g) ?? []).length,26);
  assert.equal((guide.match(/<section id="page-\d+"/g) ?? []).length,26);
  assert.deepEqual(mutations,[]);
  if (width === 1440 && process.env.STUDIO_REPORT_QA === '1') {
    const dir = join(process.cwd(),'.local');
    await mkdir(dir,{recursive:true});
    await writeFile(join(dir,'management-report-browser-regenerated.pptx'),generated);
    await page.setViewportSize({width,height:900});
    await page.screenshot({path:join(dir,'management-report-browser-1440.png'),fullPage:true});
  }
}

try {
  for (const width of [1280,1440]) {
    const context = await browser.newContext({baseURL, viewport:{width,height:900}});
    try {
      await registerBrowserAccount(context);
      const catalog = await context.newPage();
      const page = await openGenerator(catalog,width);
      await exercise(page,width);
      console.log('PASS '+width+'/'+width/2+'px · 예제·미리보기와 원자료 교체, 입력 오류 복구 및 PPTX·발표 수첩 다운로드');
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
