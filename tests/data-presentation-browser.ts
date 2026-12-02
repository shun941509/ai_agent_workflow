import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdtemp, rmdir, unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium, expect, type Locator, type Page} from '@playwright/test';
import {strFromU8, unzipSync} from 'fflate';
import {DomUtils, parseDocument} from 'htmlparser2';
import {samplePresentationCards, sampleQuestion} from '../src/domain/data-presentation';
import {registerBrowserAccount} from './browser-account';

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined)});
const baseURL = process.env.STUDIO_TEST_URL ?? 'http://127.0.0.1:3100';

async function downloadDeck(link:Locator) {
  const [item] = await Promise.all([link.page().waitForEvent('download'),link.press('Enter')]);
  assert.match(item.suggestedFilename(),/\.pptx$/i);
  const stream = await item.createReadStream();
  assert.ok(stream);
  const chunks:Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const parts = unzipSync(Buffer.concat(chunks));
  for (const [path,xml] of Object.entries(parts)) {
    if (!/^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(path)) continue;
    const document = parseDocument(strFromU8(xml),{xmlMode:true});
    for (const shape of DomUtils.getElementsByTagName('p:sp',document.children)) {
      const placeholder = DomUtils.getElementsByTagName('p:ph',shape.children)[0];
      if (placeholder?.attribs.type==='sldNum') continue;
      assert.ok(DomUtils.getElementsByTagName('a:t',shape.children).every(node=>!DomUtils.textContent(node).trim()),
        path+'에 발표자 문구가 남았습니다.');
    }
  }
  return parts;
}

type SlideText = {title:string; message:string};

interface ExpectedWebReport {
  cover:SlideText;
  titles:string[];
  first:SlideText;
  source:string;
  evidence:string;
  table:string[][];
  chartCount:number;
}

async function checkOfflineWeb(link:Locator, width:number, expected:ExpectedWebReport) {
  const [file] = await Promise.all([link.page().waitForEvent('download'),link.press('Enter')]);
  assert.equal(file.suggestedFilename(),'index.html');
  const directory = await mkdtemp(join(tmpdir(),'presentation-web-'));
  const path = join(directory,'index.html');
  const context = await browser.newContext({javaScriptEnabled:false,offline:true,viewport:{width,height:900}});
  try {
    await file.saveAs(path);
    const page = await context.newPage();
    const requests:string[] = [];
    page.on('request',request=>{if (/^https?:/.test(request.url())) requests.push(request.url());});
    await page.goto(pathToFileURL(path).href);
    await expect(page.getByRole('heading',{level:1})).toHaveText(expected.cover.title);
    await expect(page.getByRole('heading',{level:2})).toHaveText(expected.titles);
    const contents = page.getByRole('navigation',{name:'발표 목차'}).getByRole('link');
    await expect(contents).toHaveCount(expected.titles.length+1);
    for (const [i,title] of [expected.cover.title,...expected.titles].entries()) {
      await expect(contents.nth(i)).toContainText(title);
      await expect(contents.nth(i)).toHaveAttribute('href',`#slide-${i+1}`);
    }
    for (const [i,edit] of [expected.cover,expected.first].entries()) {
      const slide = page.locator(`#slide-${i+1}`);
      await expect(slide.getByText(edit.message,{exact:true}).first()).toBeVisible();
    }
    await expect(page.locator('details.notes, summary').filter({hasText:'발표 대본'})).toHaveCount(0);
    const first = page.locator('#slide-2');
    await expect(first).toContainText(expected.source);
    await expect(first).toContainText(expected.evidence);
    const table = first.getByRole('table',{name:'원자료 표'}).getByRole('row');
    assert.deepEqual(await table.evaluateAll(rows=>rows.map(row=>
      Array.from(row.querySelectorAll('th,td'),cell=>cell.textContent))),expected.table);
    await expect(page.locator('figure svg')).toHaveCount(expected.chartCount);
    for (const viewport of [width,width/2]) {
      await page.setViewportSize({width:viewport,height:900});
      await contents.nth(1).press('Enter');
      await expect(page).toHaveURL(/#slide-2$/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),
        `오프라인 HTML ${viewport}px 문서 가로 넘침`);
      await contents.first().press('Enter');
      await expect(page).toHaveURL(/#slide-1$/);
    }
    assert.deepEqual(requests,[],'정적 웹이 외부 서버에 요청했습니다.');
  } finally {
    await context.close();
    if (existsSync(path)) await unlink(path);
    await rmdir(directory);
  }
}

async function editSlide(page:Page, number:number, text:SlideText) {
  const toggle = page.locator(`summary[aria-label="${number}장 내용 편집"]`);
  const editor = page.locator('details').filter({has:toggle});
  await toggle.press('Enter');
  await editor.getByRole('textbox',{name:/^장 제목/}).fill(text.title);
  await editor.getByRole('textbox',{name:'핵심 메시지',exact:true}).fill(text.message);
  await expect(editor.getByRole('textbox')).toHaveCount(2);
  await toggle.press('Enter');
}

function officeText(bytes:Uint8Array) {
  const document = parseDocument(strFromU8(bytes),{xmlMode:true});
  return DomUtils.getElementsByTagName('a:t',document.children).map(node=>DomUtils.textContent(node)).join('\n').replaceAll('\r\n','\n');
}

function checkEditedPage(parts:ReturnType<typeof unzipSync>, number:number, edit:SlideText) {
  const slide = officeText(parts[`ppt/slides/slide${number}.xml`]);
  assert.ok(slide.includes(edit.title), `PPT ${number}장 제목`);
  assert.ok(slide.includes(edit.message), `PPT ${number}장 핵심 메시지`);
}

try {
  for (const width of [1280,1440]) {
    const context = await browser.newContext({baseURL,viewport:{width,height:900}});
    try {
      await registerBrowserAccount(context);
      const catalog = await context.newPage();
      await catalog.goto('/?view=templates',{waitUntil:'domcontentloaded',timeout:90_000});
      await catalog.getByRole('combobox',{name:'실습 주제'}).selectOption({label:'업무 글쓰기'});
      await catalog.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'고급'});
      await catalog.locator('[data-lesson-trigger="data-presentation"]').press('Enter');
      const [page] = await Promise.all([catalog.waitForEvent('popup'),catalog.getByRole('link',{name:/발표 자료 만들기 열기/}).press('Enter')]);
      await expect(page.getByRole('heading',{level:1,name:'데이터를 분석하고 발표 자료를 만들기'})).toBeVisible();
      const rows = page.getByRole('table',{name:'슬라이드 구성안'}).locator('tbody tr');
      await expect(rows).toHaveCount(26);
      const [a,b,...rest] = samplePresentationCards();
      await expect(rows.nth(1)).toContainText(b.evidence);
      const move = rows.nth(1).getByRole('button',{name:/위로$/});
      await expect(move).toBeEnabled({timeout:30_000});
      await expect(page.getByRole('textbox',{name:'발표 질문'})).toHaveValue(sampleQuestion);
      const blank = await downloadDeck(page.getByRole('link',{name:'빈 발표 양식'}));
      assert.ok(blank['ppt/slides/slide26.xml']);
      const coverEdit = {title:'이번 분기에는 무엇이 달라졌을까?',message:'세 가지 지표를 함께 살펴봅니다.'};
      const bodyEdit = {title:'생산과 납기의 격차를 살펴봅니다',message:'생산 목표 달성과 납기 준수는 별개의 지표입니다.'};
      await editSlide(page,1,coverEdit);
      await editSlide(page,3,bodyEdit);
      const ordered = [{...b,...bodyEdit},a,...rest];
      if (width===1280) await move.press('Enter'); else await move.click();
      await expect(rows.first()).toContainText(bodyEdit.title);
      await expect(rows.first()).toContainText(bodyEdit.message);
      await expect(rows.first()).toContainText(b.source);
      await expect(page.getByText('발표 대본 미리보기',{exact:true})).toHaveCount(0);
      await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true});});
      await page.getByRole('button',{name:'구성안 복사'}).click();
      const copied = await page.getByRole('textbox',{name:'복사할 구성안'}).inputValue();
      assert.ok(copied.startsWith(`1. 표지 · ${coverEdit.title}\n${coverEdit.message}\n\n2. ${bodyEdit.title}\n${bodyEdit.message}\n근거 · ${b.evidence}\n출처 · ${b.source}`));
      assert.doesNotMatch(copied,/발표 대본/);
      await page.setViewportSize({width:width/2,height:900});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
      const webButton = page.getByRole('button',{name:'정적 웹 만들기'});
      const html = page.getByRole('link',{name:'HTML 다운로드'});
      const webPreview = page.getByRole('link',{name:'웹 미리보기 (새 창)'});
      const deck = page.getByRole('link',{name:'PowerPoint 다운로드'});
      const pptButton = page.getByRole('button',{name:'PPT 만들기',exact:true});
      await webButton.press('Enter');
      await expect(html).toBeVisible();
      await expect(deck).toHaveCount(0);
      const [web] = await Promise.all([page.waitForEvent('popup'),webPreview.press('Enter')]);
      await expect(web.getByRole('heading',{level:1})).toHaveText(coverEdit.title);
      await web.close();
      assert.ok(b.report);
      await checkOfflineWeb(html,width,{cover:coverEdit,titles:ordered.map(card=>card.title),first:bodyEdit,
        source:b.source,evidence:b.evidence,table:[b.report.table.headers,...b.report.table.rows],
        chartCount:ordered.reduce((count,card)=>count+(card.report?.charts.length ?? 0),0)});
      const webUrl = await html.getAttribute('href');
      await pptButton.press('Enter');
      await expect(deck).toBeVisible({timeout:60_000});
      await expect(page.locator('a[download$=".md"]')).toHaveCount(0);
      assert.equal(await html.getAttribute('href'),webUrl);
      const zip = await downloadDeck(deck);
      assert.equal(Object.keys(zip).filter(key=>/^ppt\/slides\/slide\d+\.xml$/.test(key)).length,27);
      checkEditedPage(zip,1,coverEdit);
      checkEditedPage(zip,2,bodyEdit);
      for (const [i,card] of ordered.entries()) {
        assert.ok(officeText(zip[`ppt/slides/slide${i+2}.xml`]).includes(card.title));
      }
      const revision = {...bodyEdit,message:'생산 달성률과 납기 준수율을 사업부별로 비교합니다.'};
      await editSlide(page,2,revision);
      await expect(deck).toHaveCount(0);
      await expect(html).toHaveCount(0);
      await expect(webPreview).toHaveCount(0);
      await webButton.press('Enter');
      await expect(html).toBeVisible();
      await rows.nth(1).getByRole('button',{name:/위로$/}).press('Enter');
      await expect(html).toHaveCount(0);
      await pptButton.click();
      checkEditedPage(await downloadDeck(deck),3,revision);
      await webButton.press('Enter');
      await expect(html).toBeVisible();
      await page.getByText('내 자료 가져오기',{exact:true}).click();
      await page.locator('input[type=file]').setInputFiles({name:'지점-집계.csv',mimeType:'text/csv',
        buffer:Buffer.from('지점,직원수\n강남,12명\n강북,18명')});
      await page.getByLabel('표 또는 본문 붙여넣기').fill('월\t방문자수\n4월\t800명\n5월\t1000명');
      await page.getByRole('button',{name:'자료 읽기'}).click();
      await expect(rows).toHaveCount(2);
      await expect(deck).toHaveCount(0);
      await expect(html).toHaveCount(0);
      await expect(webPreview).toHaveCount(0);
      await expect(rows.nth(1)).toContainText('1000명');
      await expect(rows.first()).not.toContainText(a.title);
      await page.getByRole('combobox',{name:'제목 형식'}).click();
      await page.getByRole('option',{name:'결론형'}).click();
      const imported = {title:'두 지점의 인력 규모는 여섯 명 차이입니다',message:'같은 기준월에 강남 12명, 강북 18명입니다.'};
      await editSlide(page,2,imported);
      await pptButton.click();
      const ownDeck = await downloadDeck(deck);
      assert.ok(officeText(ownDeck['ppt/slides/slide1.xml']).includes(imported.title));
      checkEditedPage(ownDeck,2,imported);
      assert.ok(officeText(ownDeck['ppt/slides/slide2.xml']).includes('지점-집계.csv'));
      const customCover = {title:'두 지점의 인력 현황',message:'이번 달 직원 수 집계입니다.'};
      await editSlide(page,1,customCover);
      const renamed = {...imported,title:'강북 지점의 인원이 여섯 명 더 많습니다'};
      await editSlide(page,2,renamed);
      await pptButton.click();
      checkEditedPage(await downloadDeck(deck),1,customCover);
      const deckUrl = await deck.getAttribute('href');
      await webButton.press('Enter');
      await expect(html).toBeVisible();
      assert.equal(await deck.getAttribute('href'),deckUrl);
      await checkOfflineWeb(html,width,{cover:customCover,first:renamed,titles:[renamed.title,'방문자수 값은 800명에서 1000명 사이입니다.'],
        source:'지점-집계.csv',evidence:'직원수 최솟값 강남 12명 · 최댓값 강북 18명',
        table:[['지점','직원수'],['강남','12명'],['강북','18명']],chartCount:0});
      console.log(`PASS ${width}px 및 분할 창 · 구성안 편집·복사·재정렬, 대본 없는 빈 양식·PPTX·오프라인 HTML, CSV 수정 및 재생성`);
    } finally {await context.close();}
  }
} finally {await browser.close();}
