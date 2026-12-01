import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import {sampleReportRows, validateReportRows} from '../src/domain/management-report-input';
import {buildManagementReport} from '../src/domain/management-report-data';
import {managementPresenterGuide} from '../src/domain/management-report-guide';
import {createReportWorkbook, readReportWorkbook} from '../src/domain/management-report-workbook';

const arrayBuffer = (bytes: Uint8Array) => Uint8Array.from(bytes).buffer;
test('an edited source workbook drives the report and its presenter handout', async () => {
  const source = sampleReportRows();
  const bytes = await createReportWorkbook(source);
  assert.deepEqual(await readReportWorkbook(arrayBuffer(bytes)),validateReportRows(source));
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(arrayBuffer(bytes));
  const sheet = book.getWorksheet('월별실적')!;
  const sales = (sheet.getRow(1).values as string[]).indexOf('매출');
  const cell = sheet.getCell(sheet.rowCount,sales);
  cell.value = Number(cell.value) + 100;
  const rows = await readReportWorkbook(await book.xlsx.writeBuffer());
  const before = buildManagementReport(source);
  const after = buildManagementReport(rows,'사용자 통합문서');
  assert.notEqual(before[0].kpis[0].value, after[0].kpis[0].value);
  const guide = managementPresenterGuide(after);
  assert.ok(guide.includes(after[0].kpis[0].value));
  assert.ok(guide.includes('사용자 통합문서'));
  assert.equal((guide.match(/<section id="page-/g) || []).length,26);
  assert.equal((guide.match(/작업실에 복사할 보고 근거/g) || []).length,26);
  cell.value = {formula:'1+99',result:100};
  await assert.rejects(readReportWorkbook(await book.xlsx.writeBuffer()),/값을 붙여/);
  sheet.getRow(1).getCell(sales).value = '잘못된 매출 열';
  await assert.rejects(readReportWorkbook(await book.xlsx.writeBuffer()),/필요한 열/);
});

test('rejects malformed workbooks and escapes user-supplied text in the downloadable guide',async () => {
  await assert.rejects(readReportWorkbook(new ArrayBuffer(0)),/읽을 수 없습니다|시트를 찾을/);
  const book = new ExcelJS.Workbook();
  book.addWorksheet('다른시트');
  await assert.rejects(readReportWorkbook(await book.xlsx.writeBuffer()),/월별실적 시트/);
  const slides = buildManagementReport(sampleReportRows());
  slides[0].title = '<script>untrusted</script>';
  const guide = managementPresenterGuide(slides);
  assert.ok(guide.includes('&lt;script&gt;untrusted&lt;/script&gt;'));
  assert.ok(!guide.includes('<script>'));
});
