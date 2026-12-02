const assert = require('node:assert/strict');
const {expect} = require('@playwright/test');

const button = (scope, name) => scope.getByRole('button', {name, exact: true});
const link = (scope, name) => scope.getByRole('link', {name, exact: true});
const label = (scope, name) => scope.getByLabel(name, {exact: true});

async function verifyLayout(page, action, description) {
  for (const [width, zoom] of [[1280, 1], [640, 1], [1440, 1], [720, 1], [1280, 2], [1440, 2]]) {
    await page.setViewportSize({width, height: 900});
    await page.evaluate(value => { document.documentElement.style.zoom = String(value); }, zoom);
    await action.focus();
    await expect(action).toBeFocused();
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    assert.ok(fits, `${description} scrolls horizontally at ${width}px, ${zoom * 100}%`);
  }
  await page.evaluate(() => { document.documentElement.style.zoom = ''; });
  await page.evaluate(() => window.scrollTo(0, 0));
  console.log(`${description}: layout and focused controls at 1280/1440px, split widths and 200%`);
}

async function preview(page) {
  const [opened] = await Promise.all([page.context().waitForEvent('page'), link(page, '미리보기').click()]);
  await opened.waitForLoadState('domcontentloaded');
  return opened;
}

async function download(page, action, file) {
  const [response] = await Promise.all([page.waitForEvent('download'), action.click()]);
  assert.match(response.suggestedFilename(), /\.zip$/i);
  await response.saveAs(file);
}

async function screenshot(page, output) {
  if (!output) return;
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({path: output, animations: 'disabled'});
}

const guideTitle = '사내 장비 반납 업무 가이드';
const officeChapters = ['반납 준비', '반납 접수', '인계 및 완료 확인'];

async function guideOrder(page, titles) {
  const outline = page.getByRole('navigation', {name: '가이드 목차', exact: true});
  await expect(outline.getByRole('link')).toContainText(titles);
}

async function searchGuide(page) {
  const search = label(page, '가이드 검색');
  await search.fill('충전기');
  await button(page, '검색').press('Enter');
  const results = page.getByRole('region').filter({has: page.getByRole('heading', {name: '검색 결과', exact: true})});
  await expect(link(results, '반납 준비')).toBeVisible();
  const faq = link(results, '충전기가 없으면 어떻게 하나요?');
  await expect(faq).toHaveAttribute('href', /^#/);
  await faq.click();
  await expect(page).toHaveURL(/#.+$/);
  await search.fill('없는단어');
  await button(page, '검색').press('Enter');
  await expect(results).toContainText(/0\s*건|결과가 없습니다/);
}

const guide = {
  makerAction: page => button(page, '샘플 불러오기'),
  siteAction: page => label(page, '가이드 검색'),
  async make(page, file, output) {
    await button(page, '샘플 불러오기').click();
    await expect(label(page, '가이드 제목')).toHaveValue(guideTitle);
    if (output) {
      await button(page, '가이드 저장').click();
      const sample = await preview(page);
      await guideOrder(sample, officeChapters);
      await screenshot(sample, output);
      await sample.close();
    }
    await button(page, '반납 접수 앞으로 이동').press('Enter');
    await button(page, '가이드 저장').click();
    const saved = await preview(page);
    await expect(saved.getByRole('heading', {name: guideTitle, exact: true})).toBeVisible();
    await guideOrder(saved, [officeChapters[1], officeChapters[0], officeChapters[2]]);
    await searchGuide(saved);
    await saved.close();
    await download(page, link(page, '완성 사이트 ZIP 내려받기'), file);
  },
  async read(page) {
    await expect(page.getByRole('heading', {name: guideTitle, exact: true})).toBeVisible();
    await guideOrder(page, [officeChapters[1], officeChapters[0], officeChapters[2]]);
    await searchGuide(page);
    const checkbox = label(page, '노트북·충전기·지급품 확인');
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();
    await expect(label(page, '체크리스트 진행 상황')).toHaveText('1/3');
    await page.reload();
    await expect(checkbox).toBeChecked();
  },
  async reopen(page) {
    await expect(label(page, '노트북·충전기·지급품 확인')).not.toBeChecked();
    await expect(label(page, '체크리스트 진행 상황')).toHaveText('0/3');
  },
  async restart(page) {
    await expect(label(page, '노트북·충전기·지급품 확인')).toBeChecked();
    await expect(label(page, '체크리스트 진행 상황')).toHaveText('1/3');
  },
};

const dashboardTitle = '주간 주문 운영 현황';
const fullOrderIds = ['O-001', 'O-002', 'O-003', 'O-004', 'O-005', 'O-006'];
const weekOrderIds = ['O-004', 'O-005', 'O-006'];
const busanOrderIds = ['O-004', 'O-006'];
const replacementColumns = ['지점', '상태', '금액', '주문일', '주문 ID'];

async function checkOrders(page, count, amount, ids) {
  await expect(page.getByRole('article', {name: '주문 건수', exact: true})).toContainText(new RegExp(`(?:^|[^0-9,])${count}건`));
  await expect(page.getByRole('article', {name: '취소 제외 주문액', exact: true})).toContainText(new RegExp(`(?:^|[^0-9,])${amount}원`));
  const table = page.getByRole('table', {name: '주문 상세 표', exact: true});
  const orderCells = table.getByRole('cell', {name: /^O-\d+$/});
  await expect(orderCells).toHaveCount(ids.length);
  if (ids.length) await expect(orderCells).toHaveText(ids);
  await expect(page.getByRole('figure', {name: '일별 주문액 추이', exact: true})).toBeVisible();
  await expect(page.getByRole('figure', {name: '상태별 주문 건수', exact: true})).toBeVisible();
}

async function filterOrders(page, start, end, branch = '') {
  const filters = page.getByRole('form', {name: '대시보드 필터', exact: true});
  await label(filters, '시작일').fill(start);
  await label(filters, '종료일').fill(end);
  await filters.getByRole('combobox', {name: '지점', exact: true}).selectOption(branch);
  await button(filters, '필터 적용').press('Enter');
}

async function checkBusanCharts(page) {
  const amounts = page.getByRole('figure', {name: '일별 주문액 추이', exact: true});
  const statuses = page.getByRole('figure', {name: '상태별 주문 건수', exact: true});
  for (const figure of [amounts, statuses]) await figure.getByText('차트 데이터 보기', {exact: true}).press('Enter');
  const amountRows = amounts.getByRole('table').locator('tbody tr');
  await expect(amountRows).toHaveCount(1);
  await expect(amountRows).toContainText('40,000');
  const statusRows = statuses.getByRole('table').locator('tbody tr');
  await expect(statusRows).toHaveCount(2);
  for (const status of ['취소', '출고']) {
    await expect(statusRows.filter({hasText: status}).locator('td').last()).toHaveText(/^1(?:건)?$/);
  }
}

async function replaceData(page, name, csv) {
  await label(page, '교체할 CSV').setInputFiles({name, mimeType: 'text/csv', buffer: Buffer.from(csv)});
  await button(page, '데이터 교체').click();
}

async function verifyAlternateHeaders(page) {
  const csv = '\ufeff식별,접수날짜,센터,진행,합계\r\nO-101,2026-11-10,"서부",출고,70000\r\nO-102,2026-11-11,"동부",취소,11000\r\n';
  await label(page, '가져올 CSV').setInputFiles({name: '다른 열 이름.csv', mimeType: 'text/csv', buffer: Buffer.from(csv)});
  await expect(page.getByRole('table', {name: 'CSV 앞부분', exact: true}).getByRole('cell', {name: '서부', exact: true})).toBeVisible();
  const columns = page.getByRole('region', {name: 'CSV 열 연결', exact: true});
  for (const [field, column] of [['날짜 열', '접수날짜'], ['지점 열', '센터'], ['상태 열', '진행'], ['금액 열', '합계']]) {
    await columns.getByRole('combobox', {name: field, exact: true}).selectOption(column);
  }
  await button(page, '이 데이터 적용').click();
  await checkOrders(page, 2, '70,000', ['O-101', 'O-102']);
  await button(page, '샘플 데이터 열기').click();
  await checkOrders(page, 6, '240,000', fullOrderIds);
}

async function verifyPointerResize(page) {
  const chart = page.getByRole('figure', {name: '상태별 주문 건수', exact: true});
  const handle = button(chart, '상태별 주문 건수 끌어서 크기 조절');
  await handle.scrollIntoViewIfNeeded();
  const start = await handle.boundingBox();
  const initial = await chart.boundingBox();
  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 48, y, {steps: 6});
  await page.mouse.up();
  await expect.poll(async () => (await chart.boundingBox()).width).toBeGreaterThan(initial.width * 1.5);
  await button(chart, '상태별 주문 건수 너비 변경').press('Enter');
  await expect.poll(async () => (await chart.boundingBox()).width).toBeLessThan(initial.width * 1.25);
}

async function checkReplacement(page) {
  await checkOrders(page, 2, '50,000', ['O-101', 'O-102']);
  const table = page.getByRole('table', {name: '주문 상세 표', exact: true});
  await expect(table.getByRole('columnheader')).toHaveText(replacementColumns);
}

const dashboard = {
  makerAction: page => button(page, '샘플 데이터 열기'),
  siteAction: page => button(page, '필터 적용'),
  async make(page, file) {
    await expect(page.getByRole('heading', {name: dashboardTitle, exact: true})).toBeVisible();
    await checkOrders(page, 6, '240,000', fullOrderIds);
    await verifyAlternateHeaders(page);
    await button(page, '상태별 주문 건수 앞으로 이동').press('Enter');
    await expect(page.getByRole('figure').first()).toHaveAccessibleName('상태별 주문 건수');
    await verifyPointerResize(page);
    await filterOrders(page, '2026-11-09', '2026-11-15');
    await checkOrders(page, 3, '95,000', weekOrderIds);
    await filterOrders(page, '2026-11-09', '2026-11-15', '부산');
    await checkOrders(page, 2, '40,000', busanOrderIds);
    await checkBusanCharts(page);
    await button(page, '기본 필터로 저장').click();
    await expect(page.getByText('설계를 저장했습니다. 미리보기와 ZIP에 이 판을 사용합니다.', {exact: true})).toBeVisible();
    const saved = await preview(page);
    await checkOrders(saved, 2, '40,000', busanOrderIds);
    await checkBusanCharts(saved);
    await expect(saved.getByRole('figure').first()).toHaveAccessibleName('상태별 주문 건수');
    await saved.close();
    await button(page, '완성 사이트 ZIP 내려받기').click();
    const exportDialog = page.getByRole('dialog', {name: '완성 사이트 ZIP 내려받기'});
    await expect(exportDialog).toContainText('sample-orders.csv');
    await expect(exportDialog).toContainText(/(?:^|[^0-9])6\s*(?:행|건)/);
    await download(page, button(exportDialog, 'ZIP 내려받기'), file);
  },
  async read(page, output) {
    await expect(page.getByRole('heading', {name: dashboardTitle, exact: true})).toBeVisible();
    await checkOrders(page, 2, '40,000', busanOrderIds);
    await checkBusanCharts(page);
    await expect(page.getByRole('figure').first()).toHaveAccessibleName('상태별 주문 건수');
    await filterOrders(page, '2026-11-09', '2026-11-15');
    await checkOrders(page, 3, '95,000', weekOrderIds);
    await filterOrders(page, '', '');
    await checkOrders(page, 6, '240,000', fullOrderIds);
    await screenshot(page, output);
    await filterOrders(page, '2026-12-01', '2026-12-02');
    await checkOrders(page, 0, '0', []);
    await button(page, '기본 필터로 복원').click();
    await checkOrders(page, 2, '40,000', busanOrderIds);
    const header = '주문 ID,주문일,지점,상태,금액\r\n';
    await page.getByText('사용 중인 CSV 교체', {exact: true}).click();
    await replaceData(page, '잘못된 주문.csv', `${header}O-101,2026-11-10,부산,출고,문자\r\n`);
    await expect(page.getByText(/^2행 '금액' 열:/)).toBeVisible();
    await checkOrders(page, 2, '40,000', busanOrderIds);
    await replaceData(page, '교체 주문.csv', `\ufeff${replacementColumns.join(',')}\r\n부산,출고,50000,2026-11-10,O-101\r\n부산,취소,12345,2026-11-11,O-102\r\n`);
    await expect(page.getByText('CSV를 교체했습니다.', {exact: true})).toBeVisible();
    await checkReplacement(page);
    await page.reload();
    await checkReplacement(page);
  },
  async restart(page) {
    await checkReplacement(page);
  },
};

module.exports = {dashboard, guide, verifyLayout};
