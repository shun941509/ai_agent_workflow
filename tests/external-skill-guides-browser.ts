import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, expect, type Page } from '@playwright/test';
import { discoverSkillGuides } from '../src/server/skill-guide-discovery';
import { registerBrowserAccount } from './browser-account';

const baseURL = process.env.STUDIO_TEST_URL;
if (!baseURL) throw Error('격리 시험용 작업실 주소가 필요합니다.');
const screenshots = process.env.STUDIO_SCREENSHOTS;
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined),
});

const guideContent: Record<string, { title: RegExp; heading: string } | undefined> = {
  archify: { title: /Archify/, heading: '한눈에 보는 Archify' },
  hyperframes: { title: /HyperFrames/, heading: '영상 제작의 공통 계약' },
  ffmpeg: { title: /FFmpeg-Skill/, heading: '04 · 실전 조합: 인터뷰 → 쇼츠' },
};

async function verifyAtlas(page: Page) {
  await expect(page).toHaveTitle('Matt Pocock Skills — Skill Atlas');
  const atlas = page.frameLocator('iframe[title="Skill Atlas 가이드북"]');
  await expect(atlas.getByRole('heading', { name: /39개의 개발 도구/ })).toBeVisible();
  await atlas.locator('a[href="#grilling"]').click();
  await expect(page).toHaveURL(url => url.hash === '#grilling');
  await expect(page).toHaveTitle('grilling — Skill Atlas');
  await expect(atlas.getByRole('heading', { name: 'grilling', level: 1, exact: true })).toBeVisible();
  await atlas.getByRole('link', { name: '전체 스킬', exact: true }).click();
  await expect(page).toHaveURL(url => url.hash === '#home/catalog');
  await expect(atlas.getByRole('heading', { name: /39개의 개발 도구/ })).toBeVisible();
}

async function verifyGuide(page: Page, id: string) {
  const content = guideContent[id];
  if (id === 'matt-pocock') {
    await verifyAtlas(page);
  } else if (content) {
    await expect(page).toHaveTitle(content.title);
    await expect(page.getByRole('heading', { name: content.heading, exact: true })).toBeVisible();
  } else {
    await expect(page.locator('body')).toBeAttached();
  }
}

let scratch: string | undefined;
const savedFiles: string[] = [];
try {
  const guides = await discoverSkillGuides(join('docs', 'skill-books'));
  scratch = await mkdtemp(join(tmpdir(), 'studio-skill-guides-'));
  if (screenshots) await mkdir(screenshots, { recursive: true });
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
  const offlineContext = await browser.newContext({ offline: true, viewport: { width: 1440, height: 900 } });
  const offlinePage = await offlineContext.newPage();
  await registerBrowserAccount(context);
  const page = await context.newPage();
  await page.goto('/?view=skill-guides');
  const catalogURL = page.url();
  const main = page.getByRole('main');
  const heading = main.getByRole('heading', { name: '외부 Skill 추천', level: 1, exact: true });
  const articles = main.getByRole('article');

  for (const width of [1280, 800, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(heading).toBeVisible();
    await expect(articles).toHaveCount(guides.length);
    await expect(articles.getByRole('heading', { level: 2 })).toHaveText(guides.map(guide => guide.name));
    if (screenshots) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: join(screenshots, `external-skill-guides-${width}.png`) });
    }
    for (const [index, guide] of guides.entries()) {
      const article = articles.nth(index);
      if (guide.description) await expect(article).toContainText(guide.description);
      for (const name of [/가이드 열기/, /HTML 다운로드/]) {
        const link = article.getByRole('link', { name });
        await link.focus();
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport();
      }
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      `${width}px 창에서 추천 목록의 가로 넘침`);
  }

  for (const [index, guide] of guides.entries()) {
    const article = articles.nth(index);
    const open = article.getByRole('link', { name: /가이드 열기/ });
    const pendingPopup = page.waitForEvent('popup');
    await open.press('Enter');
    const popup = await pendingPopup;
    try {
      await expect(popup).toHaveURL(url => decodeURIComponent(url.pathname) === '/skill-books/' + guide.id && !url.searchParams.has('download'));
      await verifyGuide(popup, guide.id);
      await expect(page).toHaveURL(catalogURL);
    } finally {
      await popup.close();
    }

    const pendingDownload = page.waitForEvent('download');
    await article.getByRole('link', { name: /HTML 다운로드/ }).click();
    const download = await pendingDownload;
    assert.equal(download.suggestedFilename(), guide.fileName);
    const localPath = join(scratch, guide.fileName);
    savedFiles.push(localPath);
    await download.saveAs(localPath);
    const original = await readFile(join('docs', 'skill-books', guide.fileName));
    const downloaded = await readFile(localPath);
    assert.ok(downloaded.equals(original), `${guide.fileName} 다운로드와 원본의 바이트가 다릅니다.`);
    await offlinePage.goto(pathToFileURL(localPath).href);
    await verifyGuide(offlinePage, guide.id);
    await expect(page).toHaveURL(catalogURL);
    await expect(heading).toBeVisible();
  }
  console.log('PASS 외부 Skill 추천, 새 탭 가이드, 원본 HTML 다운로드와 오프라인 열기, Skill Atlas 장 이동');
} finally {
  try {
    await browser.close();
  } finally {
    if (scratch) {
      await Promise.all(savedFiles.map(file => rm(file, { force: true })));
      await rmdir(scratch);
    }
  }
}
