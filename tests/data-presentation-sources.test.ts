import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import ExcelJS from 'exceljs';
import PptxGenJS from 'pptxgenjs';
import {readPresentationFile,readPresentationText,readPresentationUrl} from '../src/domain/data-presentation-sources';

test('SQL 조회 결과를 붙여 넣으면 열과 행을 보존하고 인용한 수치의 출처를 남긴다', () => {
  const [card] = readPresentationText('분기\t매출(억원)\n1분기\t80\n2분기\t120', '분기별 SQL 조회 결과');
  assert.deepEqual(card.table, {headers:['분기','매출(억원)'], rows:[['1분기','80'],['2분기','120']]});
  assert.match(card.evidence, /120/);
  assert.match(card.source, /분기별 SQL 조회 결과/);
});

test('임의 이름의 Excel 시트와 실제 PowerPoint 표에서 근거를 가져온다', async () => {
  const values = [['월','참석자(명)'],['3월','25'],['4월','31']];
  const book = new ExcelJS.Workbook();
  book.addWorksheet('행사 집계').addRows(values);
  const [sheet] = await readPresentationFile(new File([new Uint8Array(await book.xlsx.writeBuffer())],'행사.xlsx'));
  assert.match(sheet.source,/행사.xlsx.*행사 집계/);
  assert.deepEqual(sheet.table?.rows, values.slice(1));
  const deck = new PptxGenJS();
  const slide = deck.addSlide();
  slide.addText('행사 참가 현황',{x:1,y:1,w:4,h:1});
  slide.addText('참석 인원은 월말 기준입니다.',{x:1,y:4,w:4,h:1});
  slide.addNotes('발표자만 읽는 메모');
  slide.addTable(values.map(row=>row.map(text=>({text}))),{x:1,y:2,w:4,h:2});
  const bytes = await deck.write({outputType:'uint8array'});
  assert.ok(bytes instanceof Uint8Array);
  const [page] = await readPresentationFile(new File([Uint8Array.from(bytes)],'지난 회의.pptx'));
  assert.match(page.source,/지난 회의.pptx.*1장/);
  assert.equal(page.title,'행사 참가 현황');
  assert.match(page.evidence,/월말 기준/);
  assert.doesNotMatch(JSON.stringify(page),/발표자만 읽는 메모/);
  assert.deepEqual(page.table?.rows,values.slice(1));
});

test('공개한 웹 표와 웹 본문에서 화면에 보이는 값만 뽑는다', () => {
  const cards = readPresentationText('<html><head><title>이용 통계</title><script>private draft</script></head><body><p>집계 기간은 4월입니다.</p><table><tr><th>지역</th><th>이용건수</th></tr><tr><td>동부</td><td>48</td></tr><tr><td>서부</td><td>65</td></tr></table></body></html>', 'https://data.example.org');
  assert.ok(cards.some(card=>card.table?.rows[1][1]==='65'));
  assert.ok(cards.some(card=>card.evidence.includes('집계 기간은 4월')));
  assert.ok(cards.every(card=>!JSON.stringify(card).includes('private draft')));
});

test('예제 월별실적 형식은 올린 통합문서의 출처를 가진 분석 26장으로 연다', async () => {
  const bytes = await readFile('public/report-examples/management/source.xlsx');
  const cards = await readPresentationFile(new File([Uint8Array.from(bytes)],'분석자료.xlsx'));
  assert.equal(cards.length,26);
  assert.ok(cards.every((c,i)=>c.report && c.reportIndex===i && c.source.includes('분석자료.xlsx')));
  assert.ok(cards.every(c=>!('notes' in c) && !('notes' in c.report!)));
});

test('SQL 덤프의 리터럴 행을 SQL 실행 없이 읽는다', () => {
  const sql = "BEGIN; CREATE TABLE sales(month TEXT, sales INTEGER); INSERT INTO sales VALUES ('3월', 50), ('4월', 70); COMMIT;";
  const [card] = readPresentationText(sql, '분기.sql');
  assert.match(card.source, /분기.sql.*sales/);
  assert.deepEqual(card.table, {headers:['month','sales'],rows:[['3월','50'],['4월','70']]});
  assert.throws(() => readPresentationText('SELECT value FROM sales;', '조회.sql'), /조회 결과/);
});

test('공개 웹 자료의 출처 주소와 JSON 행을 유지한다', async t => {
  t.mock.method(globalThis,'fetch',async()=>new Response('[{"분기":"1분기","실적":46},{"분기":"2분기","실적":58}]',{headers:{'content-type':'application/json'}}));
  const [card] = await readPresentationUrl('https://example.org/quarter');
  assert.deepEqual(card.table?.rows,[['1분기','46'],['2분기','58']]);
  assert.match(card.source,/https:\/\/example.org\/quarter/);
});

test('SQL 도구가 내보낸 UTF-16 TSV의 따옴표 셀 내부 줄바꿈과 탭을 보존한다', async () => {
  const content = '\uFEFF구분\t실적\r\n"서울\t본사"\t15\r\n"부산\n센터"\t20';
  const [card] = await readPresentationFile(new File([Uint8Array.from(Buffer.from(content,'utf16le'))],'SQL.tsv'));
  assert.deepEqual(card.table?.rows,[['서울\t본사','15'],['부산\n센터','20']]);
});
