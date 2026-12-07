import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, expect } from '@playwright/test';

const [, , htmlPath, previewPath] = process.argv;
assert.ok(htmlPath, 'node --import tsx tests/flow-poster-browser.ts <poster.html> [previewPath]');
const url = pathToFileURL(await realpath(htmlPath)).href;
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined),
});

try {
  const context = await browser.newContext({ offline: true, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const dependencyRequests: string[] = [];
  const pageErrors: string[] = [];
  page.on('request', request => {
    const address = request.url();
    if (address !== url && /^(?:file|https?):\/\//u.test(address)) dependencyRequests.push(address);
  });
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(url);

  const canvas = page.locator('#poster-canvas');
  const status = page.locator('#poster-status');
  const seed = page.locator('#seed');
  const density = page.locator('#density');
  const curl = page.locator('#curl');
  const palette = page.locator('#palette');
  const button = (name: string) => page.getByRole('button', { name, exact: true });

  async function hashFrame() {
    return canvas.evaluate(element => {
      const artwork = element as HTMLCanvasElement;
      const drawing = artwork.getContext('2d')!;
      const { data } = drawing.getImageData(0, 0, artwork.width, artwork.height);
      const pixels = new Uint32Array(data.buffer);
      if (pixels.every(pixel => pixel === pixels[0])) return null;
      return crypto.subtle.digest('SHA-256', data.slice().buffer)
        .then(hash => Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join(''));
    });
  }

  async function changedFrom(previous: string) {
    await expect.poll(async () => {
      const hash = await hashFrame();
      return hash !== null && hash !== previous;
    }).toBe(true);
    const hash = await hashFrame();
    assert.ok(hash);
    return hash;
  }

  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('width', '1200');
  await expect(canvas).toHaveAttribute('height', '900');
  await expect.poll(hashFrame).not.toBeNull();
  const original = await hashFrame();
  assert.ok(original);
  await expect(seed).toHaveValue('314159');
  await expect(density).toHaveValue('520');
  await expect(curl).toHaveValue('58');
  await expect(palette).toHaveValue('tide');
  if (previewPath) await page.screenshot({ path: resolve(previewPath), animations: 'disabled' });

  for (const width of [1280, 1440, 640, 720]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    const bounds = await canvas.boundingBox();
    assert.ok(bounds && bounds.x >= -1 && bounds.x + bounds.width <= width + 1, `${width}px 창의 포스터가 가로로 잘렸습니다.`);
    const next = button('다음 시드');
    await next.focus();
    await expect(next).toBeFocused();
    await next.press('Enter');
    await expect(seed).toHaveValue('314160');
    await changedFrom(original);
    await button('이전 시드').press('Enter');
    await expect(seed).toHaveValue('314159');
    await expect.poll(hashFrame).toBe(original);
  }

  await seed.fill('42');
  await page.keyboard.press('Tab');
  await expect(button('시드 적용')).toBeFocused();
  await page.keyboard.press('Enter');
  const anotherSeed = await changedFrom(original);
  await density.press('Home');
  await expect(density).toHaveValue('160');
  const lowerDensity = await changedFrom(anotherSeed);
  await curl.press('End');
  await expect(curl).toHaveValue('100');
  const sharper = await changedFrom(lowerDensity);
  await palette.selectOption('copper');
  await changedFrom(sharper);
  await button('무작위 시드').press('Enter');
  const randomSeed = Number(await seed.inputValue());
  assert.ok(Number.isInteger(randomSeed) && randomSeed >= 1 && randomSeed <= 999999);

  await button('초기화').press('Enter');
  await expect(seed).toHaveValue('314159');
  await expect(density).toHaveValue('520');
  await expect(curl).toHaveValue('58');
  await expect(palette).toHaveValue('tide');
  await expect.poll(hashFrame).toBe(original);
  await button('다시 그리기').press('Enter');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await hashFrame(), original);
  await expect(status).not.toBeEmpty();

  const download = page.waitForEvent('download');
  await button('PNG 내려받기').press('Enter');
  const png = await download;
  assert.equal(png.suggestedFilename(), 'flow-poster-314159.png');
  const bytes = await readFile(await png.path());
  assert.deepEqual(bytes.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.equal(bytes.toString('ascii', 12, 16), 'IHDR');
  assert.equal(bytes.readUInt32BE(16), 1200);
  assert.equal(bytes.readUInt32BE(20), 900);

  assert.deepEqual(dependencyRequests, [], '포스터 HTML이 별도 파일 또는 네트워크에 의존합니다.');
  assert.deepEqual(pageErrors, [], '포스터 브라우저 오류가 발생했습니다.');
  console.log('PASS 흐름무늬 포스터의 오프라인 실행, 키보드 조작, 시드 재현, 네 가지 창 너비와 PNG 다운로드');
} finally {
  await browser.close();
}
