import type {PresentationCard} from './data-presentation';

const shownRows = 6;
const shownCols = 6;
export const compact = (text:string) => text.replace(/\s+/g,' ').trim();
export const excerpt = (text:string, max:number) => text.length <= max ? text : text.slice(0,max-1) + '…';

function comparable(value:string) {
  const match = /^([+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?)\s*(%|억\s?원|만\s?원|원|건|개|명|시간|일)?$/.exec(value.trim());
  if (!match) return;
  const number = Number(match[1].replaceAll(',',''));
  if (Number.isSafeInteger(number) || Number.isFinite(number) && !Number.isInteger(number)) return {number, unit:match[2] || ''};
}

export function tableCard(source:string, name:string, grid:string[][]):PresentationCard {
  const [first, ...rows] = grid.filter(row => row.some(cell => cell.trim()));
  if (!first || !rows.length) throw Error(`${source}에서 머리글과 데이터 행을 함께 찾을 수 없습니다.`);
  const columns = rows.reduce((max,row) => Math.max(max,row.length),first.length);
  if (columns * rows.length > 1_000_000) throw Error('표의 분석 범위를 100만 셀 이하로 나눠 주세요.');
  const headers = Array.from({length:columns}, (_,i) => compact(first[i] || '') || `열 ${i+1}`);
  let message = `${name}에서 데이터 ${rows.length}행을 확인했습니다.`;
  let evidence = '';
  const labelCol = headers.findIndex((_,i) => rows.some(row => row[i] && !comparable(row[i])));
  for (let col=0; col<columns; col++) {
    if (/(코드|번호|년도|연도|날짜|날짜키|^id$|_id$|^year$|^date$)/i.test(headers[col])) continue;
    let low: {number:number; row:string[]} | undefined;
    let high: typeof low;
    let unit:string | undefined;
    let valid = true, count = 0;
    for (const row of rows) {
      if (!row[col]?.trim()) continue;
      const value = comparable(row[col]);
      if (!value || unit !== undefined && value.unit !== unit) { valid = false; break; }
      unit = value.unit; count++;
      if (!low || value.number < low.number) low = {number:value.number,row};
      if (!high || value.number > high.number) high = {number:value.number,row};
    }
    if (!valid || !low || !high || count < 2 || low.number === high.number) continue;
    const describe = (row:string[]) => labelCol >= 0 && row[labelCol] ? `${row[labelCol]} ${row[col]}` : row[col];
    message = `${headers[col]} 값은 ${low.row[col]}에서 ${high.row[col]} 사이입니다.`;
    evidence = `${headers[col]} 최솟값 ${describe(low.row)} · 최댓값 ${describe(high.row)} · 수치가 있는 ${count}행 비교`;
    break;
  }
  if (!evidence) evidence = headers.slice(0,shownCols).map((h,i) => `${h} ${rows[0][i] || '—'}`).join(' · ');
  const truncated = columns > shownCols || rows.length > shownRows;
  const sourceNote = truncated ? ` · 표는 전체 ${rows.length}행 ${columns}열 중 앞 ${Math.min(shownRows,rows.length)}행 ${Math.min(shownCols,columns)}열 발췌` : '';
  return {id:source, title:excerpt(message,120), message:excerpt(message,280), evidence:excerpt(evidence,500), source:source+sourceNote,
    table:{headers:headers.slice(0,shownCols).map(h=>excerpt(h,100)), rows:rows.slice(0,shownRows).map(row=>headers.slice(0,shownCols).map((_,i)=>excerpt(row[i] || '',100)))}};
}

export function textCard(source:string, title:string, body:string):PresentationCard {
  const content = compact(body);
  const message = excerpt(content || title,280);
  return {id:source,title:excerpt(compact(title),120),message,evidence:excerpt(content || title,500),
    source:source+(content.length>500?' · 근거는 본문 앞 500자 발췌':'')};
}
