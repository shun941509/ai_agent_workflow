import ExcelJS from 'exceljs';
import {reportColumns, reportDefinitions, validateReportRows, type ReportRow} from './management-report-input';

export const MAX_WORKBOOK_BYTES = 2 * 1024 * 1024;
const dataSheet = '월별실적';

function formatHeader(sheet: ExcelJS.Worksheet) {
  sheet.views = [{state:'frozen', xSplit:sheet.name === dataSheet ? 2 : 1, ySplit:1}];
  const row = sheet.getRow(1);
  row.height = 30;
  row.eachCell(cell => {
    cell.font = {name:'맑은 고딕', size:11, bold:true, color:{argb:'FFFFFFFF'}};
    cell.fill = {type:'pattern', pattern:'solid', fgColor:{argb:'FF173456'}};
    cell.alignment = {vertical:'middle', horizontal:'left', indent:1};
  });
}

export async function createReportWorkbook(rows: ReportRow[]) {
  const book = new ExcelJS.Workbook();
  book.creator = 'Workflow Studio';
  book.title = '경영 보고 · 가상 제조사 월별 실적';
  const values = book.addWorksheet(dataSheet);
  values.columns = reportColumns.map(c => ({header:c.label, key:c.key, width:Math.max(15,c.label.length * 2 + 4)}));
  for (const row of rows) values.addRow(row);
  for (const c of reportColumns) {
    const col = values.getColumn(c.key);
    col.numFmt = typeof rows[0][c.key] === 'number' ? '#,##0.##' : '@';
    values.getCell(1, col.number).note = c.description + ' (' + c.unit + ')';
  }
  values.autoFilter = {from:{row:1,column:1},to:{row:values.rowCount,column:reportColumns.length}};
  const schema = book.addWorksheet('입력 사전');
  schema.columns = [{header:'열 이름',width:22},{header:'단위·형식',width:18},{header:'입력 기준',width:84}];
  for (const col of reportColumns) schema.addRow([col.label, col.unit, col.description]);
  const definitions = book.addWorksheet('KPI 산식');
  definitions.columns = [{header:'지표',width:29},{header:'표시 단위',width:20},{header:'계산 기준',width:110}];
  for (const def of reportDefinitions) definitions.addRow([def.name,def.unit,def.formula]);
  const guide = book.addWorksheet('사용 안내');
  guide.columns = [{header:'구분',width:23},{header:'작업 방법',width:110}];
  guide.addRows([
    ['원본','가상 제조사의 교육용 예제입니다. 실제 보고에서는 원천과 마감 기준을 확인한 수치를 사용하세요.'],
    ['행 단위','한 행은 한 기준월의 한 사업부입니다. 동일한 1~4개 사업부의 연속 24개월을 모두 입력하세요.'],
    ['입력','월별실적의 첫 행과 열 이름을 유지하세요. 월은 YYYY-MM, 수치는 단위를 제외한 숫자 값으로 넣으세요.'],
    ['기간과 단위','가장 늦은 기준월이 보고 월입니다. 금액은 억원, 건당 회피비용은 만원, 감축 가정은 20을 20%로 읽습니다.'],
    ['재생성','경영 보고·발표 생성기에서 파일을 선택하고 보고 자료 만들기를 누르세요. 계산한 슬라이드와 발표 대본을 함께 받습니다.'],
    ['검토','내부 원가 기준과 계획 가정, 원인 가설을 발표 전에 담당자와 확인하세요.'],
  ]);
  book.eachSheet(formatHeader);
  return new Uint8Array(await book.xlsx.writeBuffer());
}

export async function readReportWorkbook(buffer: ArrayBuffer) {
  if (buffer.byteLength > MAX_WORKBOOK_BYTES) throw new Error('2 MB 이하의 XLSX 통합문서를 선택하세요.');
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(buffer);
  } catch {
    throw new Error('XLSX 파일을 읽을 수 없습니다. Excel 통합문서(.xlsx)로 저장해 주세요.');
  }
  const sheet = book.getWorksheet(dataSheet);
  if (!sheet) throw new Error('통합문서에서 월별실적 시트를 찾을 수 없습니다.');
  if (sheet.rowCount > 97) throw new Error('월별실적에는 머리글 아래 최대 96행까지 입력할 수 있습니다.');
  const columns = new Map<number, keyof ReportRow>();
  const known = new Map<string,keyof ReportRow>(reportColumns.flatMap(col => [[col.label,col.key],[col.key,col.key]] as const));
  const seen = new Set<keyof ReportRow>();
  sheet.getRow(1).eachCell((cell,index) => {
    const key = typeof cell.value === 'string' ? known.get(cell.value.trim()) : undefined;
    if (!key) return;
    if (seen.has(key)) throw new Error('월별실적에 같은 열 이름이 두 번 있습니다. ' + cell.text);
    columns.set(index,key);
    seen.add(key);
  });
  const missing = reportColumns.filter(c => !seen.has(c.key));
  if (missing.length) throw new Error('월별실적에 필요한 열이 없습니다. ' + missing.map(c => c.label).join(', '));
  const rows: Record<string,unknown>[] = [];
  for (let i = 2; i <= sheet.rowCount; i++) {
    const row = sheet.getRow(i);
    if (!row.hasValues && i === sheet.rowCount) continue;
    const values: Record<string,unknown> = {};
    for (const [number,key] of columns) {
      const cell = row.getCell(number);
      const value = cell.value;
      if (value instanceof Date && (key === 'month' || key === 'start')) {
        values[key] = value.toISOString().slice(0,7);
      } else if (value !== null && typeof value === 'object') {
        throw new Error(cell.address + ' 셀에는 수식이나 링크 대신 계산이 끝난 값을 붙여 넣으세요.');
      } else {
        values[key] = value;
      }
    }
    rows.push(values);
  }
  return validateReportRows(rows);
}
