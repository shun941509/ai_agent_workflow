import {parseCsv} from './csv';
import {DomUtils,parseDocument} from 'htmlparser2';
import {compact,excerpt,tableCard,textCard} from './data-presentation-cards';
import {sqlCards} from './data-presentation-sql';
import type {PresentationCard} from './data-presentation';

const maxBytes = 12*1024*1024;
const maxText = 2*1024*1024;

function htmlCards(text:string,label:string) {
  const doc = parseDocument(text);
  const find = (tag:string) => DomUtils.getElementsByTagName(tag,doc.children);
  const heading = compact(DomUtils.textContent(find('h1')[0] || find('title')[0] || []));
  for (const el of DomUtils.findAll(el=>['script','style','noscript','template','head','nav','footer','iframe'].includes(el.name) || 'hidden' in el.attribs || el.attribs['aria-hidden']==='true',doc.children)) DomUtils.removeElement(el);
  const cards:PresentationCard[] = [];
  for (const [index,table] of find('table').entries()) {
    const grid = DomUtils.getElementsByTagName('tr',table.children).map(row => DomUtils.getElementsByTagName(el=>el==='td' || el==='th',row.children,false).map(cell=>compact(DomUtils.textContent(cell))));
    if (grid.length < 2 || !grid[0].length) continue;
    const title = compact(DomUtils.textContent(DomUtils.getElementsByTagName('caption',table.children)[0] || []));
    cards.push(tableCard(`${label} · 표 ${index+1}`,title || heading || `표 ${index+1}`,grid));
    DomUtils.removeElement(table);
  }
  const paragraphs = DomUtils.findAll(el=>['p','li','h2','h3'].includes(el.name),doc.children).map(el=>compact(DomUtils.textContent(el))).filter(Boolean);
  const body = paragraphs.join(' ') || compact(DomUtils.textContent(find('body')[0] || doc.children));
  if (body) cards.push(textCard(`${label} · 본문`,heading || excerpt(body,72),body));
  if (!cards.length) throw Error('페이지에서 표나 본문을 찾지 못했습니다. 브라우저에 표시된 내용을 붙여 넣으세요.');
  return cards;
}

function jsonCards(text:string,label:string) {
  let value:unknown;
  try { value = JSON.parse(text); } catch { throw Error('JSON 자료의 괄호와 따옴표를 확인하세요.'); }
  const record = (v:unknown):v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
  const cell = (v:unknown) => v == null ? '' : typeof v==='object' ? JSON.stringify(v) : String(v);
  const grids:Record<string,unknown[]> = Array.isArray(value) ? {[label]:value} : record(value) ? Object.fromEntries(Object.entries(value).filter((entry):entry is [string,unknown[]]=>Array.isArray(entry[1]))) : {};
  const cards:PresentationCard[] = [];
  for (const [key,records] of Object.entries(grids)) {
    const source = Array.isArray(value) ? label : `${label} · ${key}`;
    if (!records.length) continue;
    let grid:string[][];
    if (records.every(record)) {
      const headers = [...new Set(records.flatMap(r=>Object.keys(r)))];
      if (!headers.length) continue;
      if (headers.length * records.length > 1_000_000) throw Error('JSON 표의 분석 범위를 100만 셀 이하로 나눠 주세요.');
      grid = [headers,...records.map(r=>headers.map(h=>cell(r[h])))];
    } else if (records.every(Array.isArray)) grid = records.map(row=>row.map(cell));
    else grid = [['값'],...records.map(r=>[cell(r)])];
    if (grid.length > 1) cards.push(tableCard(source,key,grid));
  }
  if (cards.length) return cards;
  if (record(value) && Object.keys(value).length) return [tableCard(label,label,[['항목','값'],...Object.entries(value).map(([key,v])=>[key,cell(v)])])];
  throw Error('JSON에 분석할 레코드가 없습니다.');
}

function proseCards(text:string,label:string) {
  const parts = text.split(/\n(?=#{1,4}\s)/).filter(Boolean);
  return parts.map((part,i)=>{
    const lines = part.trim().split(/\r?\n/);
    const title = compact(lines[0].replace(/^#{1,6}\s+/,''));
    const body = lines.slice(1).join(' ').trim() || title;
    return textCard(`${label}${parts.length>1?' · 문단 '+(i+1):''}`,title,body);
  });
}

export function readPresentationText(text:string,label:string):PresentationCard[] {
  if (text.length > maxText) throw Error('텍스트는 2백만 자 이하로 나눠 주세요.');
  const clean = text.replace(/^\uFEFF/,'').trim();
  if (!clean) throw Error('분석할 자료가 비어 있습니다.');
  if (/\.html?$/i.test(label) || /^<(?:!doctype\s+html|html|head|body|table|article|main|section|div|h[1-6]|p)(?:\s|>)/i.test(clean)) return htmlCards(clean,label);
  if (/\.json$/i.test(label) || /^[\[{]/.test(clean) && /[\]}]$/.test(clean)) return jsonCards(clean,label);
  if (/\.sql$/i.test(label) || /^(?:insert\s+into|select\s|create\s+table|begin\s*;)/i.test(clean)) return sqlCards(clean,label);
  const first = clean.split(/\r?\n/,1)[0];
  const tsv = /\.tsv$/i.test(label) || first.includes('\t');
  const csv = /\.csv$/i.test(label);
  if (tsv) return [tableCard(label,label,parseCsv(clean,true,'\t'))];
  if (csv || first.includes(',') && clean.includes('\n')) {
    let grid:string[][] = [];
    try { grid = parseCsv(clean,true); } catch (err) { if (csv) throw err; }
    if (csv || grid.length > 1 && grid[0].length>1 && grid.every(row=>row.length===grid[0].length)) return [tableCard(label,label,grid)];
  }
  return proseCards(clean,label);
}

export async function readPresentationFile(file:File):Promise<PresentationCard[]> {
  if (file.size > maxBytes) throw Error('파일을 나눠 12 MiB 이하로 올려 주세요.');
  if (/\.(?:xlsx|pptx)$/i.test(file.name)) {
    const office = await import('./data-presentation-office');
    const buffer = await file.arrayBuffer();
    return /\.pptx$/i.test(file.name) ? office.powerpointCards(buffer,file.name) : office.workbookCards(buffer,file.name);
  }
  if (/\.(?:ppt|xls)$/i.test(file.name)) throw Error('PowerPoint 또는 Excel에서 PPTX 또는 XLSX 형식으로 저장한 뒤 선택하세요.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const bom = bytes[0]===255 && bytes[1]===254 ? 'utf-16le' : bytes[0]===254 && bytes[1]===255 ? 'utf-16be' : undefined;
  const charset = bom || /charset=["']?([\w.-]+)/i.exec(file.type)?.[1] || 'utf-8';
  if (!bom && bytes.includes(0) || /^(?:application\/pdf|image\/|audio\/|video\/)/.test(file.type) || /^%PDF-/.test(String.fromCharCode(...bytes.subarray(0,5)))) {
    throw Error('이 파일은 텍스트나 표를 추출해 붙여 넣거나 지원되는 문서 형식으로 저장하세요.');
  }
  let content:string;
  try { content = new TextDecoder(charset,{fatal:true}).decode(bytes); }
  catch { throw Error('텍스트 파일을 UTF-8로 저장하거나 읽을 부분을 붙여 넣으세요.'); }
  return readPresentationText(content,file.name);
}

export async function readPresentationUrl(input:string):Promise<PresentationCard[]> {
  let url:URL;
  try { url = new URL(input); } catch { throw Error('http:// 또는 https://로 시작하는 자료 주소를 입력하세요.'); }
  if (!['https:','http:'].includes(url.protocol) || url.username || url.password) throw Error('http(s) 자료 주소를 입력하세요.');
  let response:Response;
  try { response = await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)}); }
  catch { throw Error('웹 주소를 읽을 수 없습니다. 사이트가 외부 읽기를 제한하면 본문이나 표를 붙여 넣거나 파일로 추가하세요.'); }
  if (!response.ok || !response.body) throw Error(`웹 자료를 읽을 수 없습니다 (HTTP ${response.status}). 페이지 본문을 붙여 넣을 수 있습니다.`);
  if (Number(response.headers.get('content-length')) > maxBytes) { await response.body.cancel(); throw Error('12 MiB 이하로 나눈 자료를 사용하세요.'); }
  const reader = response.body.getReader(), chunks:ArrayBuffer[] = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw Error('12 MiB 이하로 나눈 자료를 사용하세요.'); }
      chunks.push(Uint8Array.from(value).buffer);
    }
  } finally { reader.releaseLock(); }
  const filename = url.pathname.split('/').at(-1) || '웹 자료';
  const cards = await readPresentationFile(new File(chunks,filename,{type:response.headers.get('content-type') || ''}));
  return cards.map(card=>({...card,source:`${url.href} · ${card.source}`}));
}
