import {strFromU8,unzipSync} from 'fflate';
import {DomUtils,parseDocument} from 'htmlparser2';
import {compact,excerpt,tableCard,textCard} from './data-presentation-cards';
import type {PresentationCard} from './data-presentation';
import type ExcelJS from 'exceljs';
import {reportColumns} from './management-report-input';

const zipBudget = 64*1024*1024;
function officeParts(buffer:ArrayBuffer, keep:(name:string)=>boolean) {
  let total = 0, entries = 0;
  return unzipSync(new Uint8Array(buffer), {filter({name,originalSize}) {
    total += originalSize;
    if (++entries > 8000 || total > zipBudget) throw Error('압축을 푼 문서가 너무 큽니다. 분석할 시트나 슬라이드만 새 파일에 저장해 주세요.');
    return keep(name);
  }});
}

function excelText(cell:ExcelJS.Cell) {
  const original = cell.value;
  const value = original && typeof original === 'object' && ('formula' in original || 'sharedFormula' in original) ? original.result : original;
  if (value == null) return '';
  if (value instanceof Date) return value.toISOString().slice(0,10);
  if (typeof value === 'number' && cell.numFmt?.includes('%')) return Number((100*value).toPrecision(12))+'%';
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map(run=>run.text).join('');
    if ('text' in value) return value.text;
    if ('error' in value) return value.error;
  }
  return String(value);
}

export async function workbookCards(buffer:ArrayBuffer,label:string) {
  officeParts(buffer,()=>false);
  const {default:Excel} = await import('exceljs');
  const book = new Excel.Workbook();
  await book.xlsx.load(buffer);
  const monthly = book.getWorksheet('월별실적');
  if (monthly && monthly.state === 'visible') {
    const headers = new Set<string>();
    monthly.getRow(1).eachCell(cell=>headers.add(cell.text.trim()));
    if (reportColumns.every(c=>headers.has(c.label) || headers.has(c.key))) {
      const [{readReportWorkbook},{buildManagementReport},{presentationCardsFromReport}] = await Promise.all([
        import('./management-report-workbook'),import('./management-report-data'),import('./data-presentation'),
      ]);
      return presentationCardsFromReport(buildManagementReport(await readReportWorkbook(buffer),label));
    }
  }
  const cards:PresentationCard[] = [];
  for (const sheet of book.worksheets) {
    if (sheet.state === 'hidden' || sheet.state === 'veryHidden') continue;
    if (sheet.columnCount * sheet.actualRowCount > 1_000_000) throw Error(`${sheet.name}의 분석 범위를 100만 셀 이하로 나눠 주세요.`);
    const grid:string[][] = [];
    sheet.eachRow(row => {
      const cells:string[] = [];
      row.eachCell((cell,i) => { cells[i-1] = excelText(cell); });
      const values = Array.from(cells,s=>s || '');
      if (values.some(Boolean)) grid.push(values);
    });
    const source = `${label} · ${sheet.name}`;
    if (grid.length > 1) cards.push(tableCard(source,sheet.name,grid));
    if (grid.length === 1) cards.push(textCard(source,sheet.name,grid[0].filter(Boolean).join(' · ')));
  }
  if (!cards.length) throw Error('표시할 수 있는 시트에서 값이 입력된 셀을 찾지 못했습니다.');
  return cards;
}

type Nodes = ReturnType<typeof parseDocument>['children'];
const tags = (nodes:Nodes, name:string) => DomUtils.findAll(el=>el.name === name,nodes);
const xml = (bytes:Uint8Array) => parseDocument(strFromU8(bytes),{xmlMode:true}).children;
function paragraphs(nodes:Nodes) {
  return tags(nodes,'a:p').map(p=>compact(tags(p.children,'a:t').map(el=>DomUtils.textContent(el)).join(''))).filter(Boolean);
}
function resolvePart(parent:string, target:string) {
  const base = new URL(parent,'https://office.invalid/');
  return decodeURI(new URL(target,base).pathname).replace(/^\//,'');
}
function relationships(files:Record<string,Uint8Array>, part:string) {
  const path = part.replace(/([^/]+)$/, '_rels/$1.rels');
  const entries = files[path] ? tags(xml(files[path]),'Relationship') : [];
  return new Map(entries.filter(el=>el.attribs.TargetMode !== 'External').map(el=>[el.attribs.Id,resolvePart(part,el.attribs.Target)]));
}

function chartGrid(nodes:Nodes) {
  const series = tags(nodes,'c:ser');
  if (!series.length) return undefined;
  const categories = tags(tags(series[0].children,'c:cat')[0]?.children || [],'c:pt');
  if (!categories.length) return undefined;
  const values = series.map(s=>new Map(tags(tags(s.children,'c:val')[0]?.children || [],'c:pt').map(pt=>[pt.attribs.idx,DomUtils.textContent(pt)])));
  return [['항목',...series.map((s,i)=>DomUtils.textContent(tags(tags(s.children,'c:tx')[0]?.children || [],'c:v')[0]?.children || []) || `계열 ${i+1}`)],
    ...categories.map(pt=>[DomUtils.textContent(pt),...values.map(v=>v.get(pt.attribs.idx) || '')])];
}

export function powerpointCards(buffer:ArrayBuffer,label:string) {
  const files = officeParts(buffer, name=>/^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|slides\/(?:slide\d+\.xml|_rels\/slide\d+\.xml\.rels)|charts\/chart\d+\.xml)$/.test(name));
  if (!files['ppt/presentation.xml']) throw Error('PowerPoint 프레젠테이션 본문을 찾지 못했습니다.');
  const rels = relationships(files,'ppt/presentation.xml');
  const order = tags(xml(files['ppt/presentation.xml']),'p:sldId').map(el=>rels.get(el.attribs['r:id']));
  const skipped:number[] = [], cards:PresentationCard[] = [];
  order.forEach((part,index)=>{
    const page = index+1, source = `${label} · ${page}장`;
    if (!part || !files[part]) throw Error(`${page}장 슬라이드 파일을 읽을 수 없습니다.`);
    const nodes = xml(files[part]);
    const shapes = tags(nodes,'p:sp');
    const namedTitle = shapes.find(s=>tags(s.children,'p:ph').some(p=>['title','ctrTitle'].includes(p.attribs.type)));
    const lines = shapes.flatMap(shape=>paragraphs(shape.children));
    const title = namedTitle && paragraphs(namedTitle.children).join(' ') || lines[0];
    const grids = tags(nodes,'a:tbl').map(tbl=>tags(tbl.children,'a:tr').map(row=>tags(row.children,'a:tc').map(cell=>paragraphs(cell.children).join(' '))));
    const parts = relationships(files,part);
    for (const chart of tags(nodes,'c:chart')) {
      const path = parts.get(chart.attribs['r:id']);
      const data = path && files[path] ? chartGrid(xml(files[path])) : undefined;
      if (data) grids.push(data);
    }
    const tables = grids.filter(grid=>grid.length>1 && grid.some(row=>row.some(Boolean)));
    if (!tables.length && !lines.length) { skipped.push(page); return; }
    const body = lines.filter(line=>line!==title).join(' ');
    if (!tables.length) { cards.push(textCard(source,title || `${page}장`,body || title || '')); return; }
    tables.forEach((grid,i)=>{
      const location = tables.length > 1 ? `${source} · 표/차트 ${i+1}` : source;
      const card = tableCard(location,title || `슬라이드 ${page}`,grid);
      if (title) card.title = excerpt(title,120);
      if (body) card.evidence = excerpt(card.evidence+' · '+body,500);
      cards.push(card);
    });
  });
  if (!cards.length) throw Error('PowerPoint에서 읽을 수 있는 텍스트·표·차트 데이터를 찾지 못했습니다. 이미지 속 내용은 텍스트로 붙여 넣으세요.');
  if (skipped.length) cards[0].source += ` · 읽을 텍스트·표·차트가 없는 ${skipped.join(', ')}장 제외`;
  return cards;
}
