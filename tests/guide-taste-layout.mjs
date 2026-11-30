import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { registerBrowserAccount } from './browser-account.ts';

// Point TASTE_SKILL_DIR at the installed Skill. No copy of Taste's measurement code is kept here.
const skill = process.env.TASTE_SKILL_DIR;
const baseURL = process.env.STUDIO_TEST_URL;
assert.ok(skill && baseURL, 'TASTE_SKILL_DIR과 격리 시험 서버 STUDIO_TEST_URL을 설정하세요.');
const output = process.env.STUDIO_LAYOUT_REPORT;
const article = 'article[aria-labelledby="guide-page-title"]';
const reader = `${article} > section`;
const chapter = `${reader} > section`;
const frame = '[data-taste-guide-frame]';

// Taste 2.5.1 describes a marketing page with a full-width main element. Translate its landmark
// selectors before evaluating it, without adding layout classes or changing the plugin on disk.
// A renamed upstream hook needs a new mapping before its results can be trusted.
function bindGuide(source) {
  const bindings = [
    ["document.querySelector('main :is(.wrap, .container)') || document.querySelector('.wrap, .container')",
      `document.querySelector('${article}')`],
    ['main section > :is(.wrap, .container) > *', `${chapter}, ${chapter} > *, ${article} > header > h1`],
    ['header.nav, .nav', `${article} > header`],
    ['.nav__logo', '#guide-page-title'],
    ['.nav__actions > *, .nav__toggle', '[aria-label="가이드 탐색"] > button'],
    ['.panel', `:is(.panel, ${frame})`],
    ['main > section, main > div.section', `${chapter} > ${frame}`],
    ["document.querySelector('main > section')", `document.querySelector('${chapter} > ${frame}')`],
    ["document.querySelectorAll('main :is(h1, h2, .hero__lead, .section-head > p)')",
      `document.querySelectorAll('${article} > header h1, ${reader} :is(h1, h2, .hero__lead, .section-head > p)')`],
    ["'main > *, body'", `'${chapter}, ${reader}, ${article}, body'`],
    ['main ', reader + ' '],
    ['/ 2 - vw / 2', '/ 2 - (L + R) / 2'],
    ['vw, vh, L: R1(L)', 'vw, vh, measuredBlocks: blocks.length, leftLines: lefts.map(R1), L: R1(L)'],
  ];
  for (const [original, replacement] of bindings) {
    assert.ok(source.includes(original), `Taste 선택자 변경을 확인하세요: ${original}`);
    source = source.replaceAll(original, replacement);
  }
  return source;
}

const source = bindGuide(await readFile(join(skill, 'assets/layout/layout-check.js'), 'utf8'));
// These rules all run. They describe full-screen promotional sections; the guide deliberately
// has a persistent workspace header and several compact, independently scrollable lessons.
const screenRules = new Set(['screen-short','screen-height','sparse','neighbour','neighbour-ground','hero-fold']);
const chapters = ['start', 'goals', 'menus', 'blocks', 'terms', 'help'];
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}
  : {channel:'chrome'});
const reports = [];
try {
  const context = await browser.newContext({baseURL, colorScheme:'light', reducedMotion:'reduce'});
  await registerBrowserAccount(context);
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  for (const width of [1440,1280,1024,800,390,320]) {
    await page.setViewportSize({width, height:900});
    for (const section of chapters) {
      await page.goto(`/?view=guide&section=${section}&step=1`);
      const guide = page.getByRole('article', {name:'Workflow 설계 가이드'});
      const heading = guide.getByRole('heading', {level:2}).first();
      await expect(heading).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.addScriptTag({content:source});
      async function measure(state) {
        // Taste measures the outside of a composite UI as one panel. Its controls and artwork
        // have their own internal axes. These attributes are test-only and have no CSS rules.
        const metrics = await page.evaluate(({chapter, frame}) => {
          const body = document.querySelector(chapter);
          const panels = [...body.children].filter(el =>
            el.matches('section, div, details, form, fieldset, nav, figure, table'));
          panels.forEach(el => el.setAttribute('data-taste-guide-frame',''));
          try {
            const result = window.lyCheck();
            const box = body.getBoundingClientRect();
            const round = n => Math.round(n * 10) / 10;
            const {L,R} = result;
            // A centered illustration can be inset. The open chapter itself shares the toolbar's
            // reading rails across navigation, including the chapters with centered artwork.
            for (const [rule, at, line] of [['chapter-left',box.left,L],['chapter-right',box.right,R]]) {
              if (Math.abs(at-line) > 1.5) result.findings.push({rule,where:stateLabel(body),detail:`x ${round(at)}, guide x ${line}`});
            }
            if (document.documentElement.scrollWidth > document.documentElement.clientWidth)
              result.findings.push({rule:'overflow-x',where:'page',detail:'문서가 옆으로 스크롤됩니다.'});
            return {...result, chapterBounds:[round(box.left),round(box.right)],
              panels:body.querySelectorAll(frame).length, heading:stateLabel(body)};
          } finally {
            panels.forEach(el => el.removeAttribute('data-taste-guide-frame'));
          }
          function stateLabel(el) { return el.querySelector('h2')?.textContent.trim() || ''; }
        }, {chapter, frame});
        assert.ok(Number.isFinite(metrics.L) && metrics.sections.length && metrics.heading && metrics.panels && metrics.measuredBlocks,
          `${section} 가이드의 본문과 시각 자료를 측정하지 못했습니다.`);
        const alignment = metrics.findings.filter(f => !screenRules.has(f.rule));
        const screen = metrics.findings.filter(f => screenRules.has(f.rule));
        reports.push({width, section, state, ...metrics, alignment, screen, findings:undefined});
        console.log(`${width} · ${section}/${state} · 정렬 ${alignment.length}개 · 화면 높이 등 ${screen.length}개`);
        if (output && section === 'blocks' && state === 'chapter' && width === 1440) {
          await mkdir(output, {recursive:true});
          await page.screenshot({path:join(output,'blocks-1440.png')});
        }
      }
      await measure('chapter');
      if (section === 'blocks') {
        await guide.getByRole('button',{name:'모든 블록과 자료 보기'}).click();
        await expect(guide.getByRole('heading',{name:'편집기에서 추가하는 블록'})).toBeVisible();
        await measure('catalogue');
      }
    }
  }
  assert.deepEqual(pageErrors, []);
  if (output) {
    await mkdir(output, {recursive:true});
    await writeFile(join(output,'taste-guide-layout.json'),JSON.stringify(reports,null,2)+'\n');
  }
  const failures = reports.flatMap(r => r.alignment.map(f => ({width:r.width, section:r.section,state:r.state,...f})));
  if (failures.length) {
    console.table(failures);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
