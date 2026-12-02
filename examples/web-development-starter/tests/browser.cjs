// 선택 시험. 이미 로컬에 설치된 @playwright/test와 Windows Chrome을 사용한다.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const { createServer } = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { chromium, expect } = require('@playwright/test');

async function availablePort() {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  return port;
}

async function checkLayout(page, width) {
  await page.setViewportSize({ width, height: 900 });
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  assert.ok(fits, '페이지가 창보다 넓습니다. 폭 ' + width);
  await page.getByRole('button', { name: '새 작업' }).press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByLabel(/작업명/)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: '새 작업' })).toBeFocused();
}

async function checkTasks(context, page, base, width) {
  const name = '릴리스 점검 ' + width;
  const button = label => page.getByRole('button', { name: label, exact: true });
  const rows = page.locator('tbody tr');
  await page.goto(base);
  await expect(rows).toHaveCount(6);
  await checkLayout(page, width);

  if (process.env.STARTER_SCREENSHOTS) {
    await fs.mkdir(process.env.STARTER_SCREENSHOTS, { recursive: true });
    await page.screenshot({ path: path.join(process.env.STARTER_SCREENSHOTS, 'tasks-' + width + '.png') });
  }
  await button('새 작업').press('Enter');
  await page.getByLabel(/작업명/).fill('   ');
  await button('저장').press('Enter');
  assert.equal(await page.getByLabel(/작업명/).evaluate(input => input.validity.valid), false);
  await page.getByLabel(/작업명/).fill(name);
  await page.getByLabel('설명', { exact: true }).fill('검색할 설명 문구');
  await page.getByRole('dialog').getByLabel('상태').selectOption('doing');
  await page.getByRole('dialog').getByLabel('우선순위').selectOption('high');
  await button('저장').press('Enter');
  await expect(rows).toHaveCount(7);
  await page.getByRole('button', { name: /^진행 중/ }).click();
  await page.getByRole('search').getByLabel('우선순위').selectOption('high');
  await page.getByRole('searchbox').fill('검색할 설명');
  await expect(rows).toHaveCount(1);
  await expect(button(name)).toBeVisible();
  await page.getByRole('searchbox').fill('일치하는 작업 없음');
  await button('필터 초기화').press('Enter');
  await expect(rows).toHaveCount(7);

  const second = await context.newPage();
  await second.goto(base);
  await second.getByRole('button', { name, exact: true }).click();
  await button(name).click();
  await page.getByLabel(/작업명/).fill(name + ' 수정');
  await button('저장').click();
  await expect(button(name + ' 수정')).toBeVisible();
  await second.getByRole('button', { name: '저장', exact: true }).click();
  await second.getByRole('button', { name: '서버에 저장된 내용 열기' }).click();
  await expect(second.getByLabel(/작업명/)).toHaveValue(name + ' 수정');
  await second.close();

  await button('다크 모드로 전환').press('Enter');
  await page.reload();
  await expect(button('라이트 모드로 전환')).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.zoom = '200%'; });
  await checkLayout(page, width);
  await page.evaluate(() => { document.documentElement.style.zoom = ''; });
  await checkLayout(page, width / 2);
  if (process.env.STARTER_SCREENSHOTS) {
    await page.screenshot({ path: path.join(process.env.STARTER_SCREENSHOTS, 'dark-split-' + width + '.png') });
  }
  await button(name + ' 수정').press('Enter');
  await button('삭제').click();
  await button('취소').press('Enter');
  await expect(page.getByLabel(/작업명/)).toHaveValue(name + ' 수정');
  await button('삭제').click();
  await button('삭제 확인').press('Enter');
  await expect(rows).toHaveCount(6);

  // 실제 DB에 손대지 않고 목록 요청의 지연과 실패를 재현한다.
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  const failOnce = async route => {
    await hold;
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"잠시 후 다시 시도하세요."}' });
  };
  await page.route('**/api/tasks', failOnce);
  await button('새로고침').click();
  await expect(page.getByText('작업을 불러오는 중입니다.')).toBeVisible();
  release();
  await expect(button('다시 시도')).toBeVisible();
  await page.unroute('**/api/tasks', failOnce);
  await button('다시 시도').click();
  await expect(rows).toHaveCount(6);
}

async function main() {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'starter-browser-'));
  const db = path.join(folder, 'test.sqlite3');
  const port = await availablePort();
  const base = 'http://127.0.0.1:' + port;
  const server = spawn(process.env.STARTER_PYTHON || 'python', ['run.py', '--port', String(port), '--db', db], {
    cwd: path.resolve(__dirname, '..'), windowsHide: true, stdio: ['ignore', 'pipe', 'inherit']
  });
  let browser;
  try {
    await once(server, 'spawn');
    await expect.poll(async () => {
      if (server.exitCode !== null) throw new Error('시험 서버 종료 ' + server.exitCode);
      return fetch(base + '/api/tasks').then(r => r.status).catch(() => 0);
    }).toBe(200);
    browser = await chromium.launch({
      executablePath: process.env.STARTER_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      args: ['--disable-background-networking', '--disable-component-update', '--no-proxy-server',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
    });
    for (const width of [1280, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: 'light', serviceWorkers: 'block' });
      const external = [], errors = [];
      context.on('page', p => p.on('pageerror', error => errors.push(error.message)));
      await context.route('**/*', route => {
        if (new URL(route.request().url()).origin === base) return route.continue();
        external.push(route.request().url());
        return route.abort();
      });
      const page = await context.newPage();
      await checkTasks(context, page, base, width);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      await context.close();
      console.log(width + 'px / ' + width / 2 + 'px: CRUD, filters, theme, keyboard, conflict, retry, local requests OK');
    }
    console.log('Chrome ' + browser.version());
  } finally {
    if (browser) await browser.close();
    if (server.pid && server.exitCode === null && server.signalCode === null) {
      const stopped = once(server, 'exit');
      server.kill();
      await stopped;
    }
    await fs.rm(db, { force: true });
    await fs.rmdir(folder);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
