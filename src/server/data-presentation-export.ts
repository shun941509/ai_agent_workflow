import PptxGenJS from 'pptxgenjs';
import type {PresentationCard} from '../domain/data-presentation';
import {assertPresentationOutline} from '../domain/data-presentation-text';
import {drawReportPage} from './management-report-pptx';

const ink = '142D48', navy = '163954', blue = '1761A8', muted = '486079', paper = 'FFFFFF';
const font = 'Malgun Gothic';

function text(slide:PptxGenJS.Slide, value:string, options:PptxGenJS.TextPropsOptions) {
  slide.addText(value, {margin:0, fontFace:font, fontSize:14, lang:'ko-KR', color:ink,
    valign:'middle', fit:'shrink', paraSpaceAfter:0, ...options});
}

function addCover(deck:PptxGenJS, title:string, count:number, message:string) {
  const slide = deck.addSlide();
  slide.background = {color:navy};
  text(slide, '데이터 분석 · 발표 자료', {x:.72, y:.63, w:11.9, h:.46, color:'ADDBF3', fontSize:16, bold:true});
  text(slide, title, {x:.72, y:1.65, w:11.85, h:3.08, color:paper, fontSize:36, bold:true, objectName:'표지 제목'});
  if (message.trim()) text(slide,message,{x:.72, y:4.85, w:11.85, h:1.1, color:paper, fontSize:20, objectName:'표지 핵심 메시지'});
  text(slide, `분석 자료 ${count}장`, {x:.72, y:6.35, w:11.8, h:.42, color:'D4E6F4', fontSize:14});
}

function addEvidenceSlide(deck:PptxGenJS, card:PresentationCard, page:number, total:number) {
  const slide = deck.addSlide();
  const table = card.table;
  const hasTable = table && table.headers.length > 0;
  text(slide, card.title, {x:.54, y:.36, w:12.14, h:.84, fontSize:25, bold:true, objectName:'결론형 제목'});
  const distinctMessage = Boolean(card.message.trim()) && card.message !== card.title && card.message !== card.evidence;
  if (distinctMessage) text(slide, card.message, {x:.54, y:1.33, w:12.14, h:.82, fontSize:16, color:navy});
  const top = distinctMessage ? 2.37 : 1.38;
  slide.addShape('line', {x:.54, y:top, w:12.14, h:0, line:{color:'CBD8E1',width:1}});
  const evidenceWidth = hasTable ? 4.30 : 12.14;
  text(slide, '분석 근거', {x:.54, y:top+.23, w:evidenceWidth, h:.34, fontSize:14, color:blue, bold:true});
  text(slide, card.evidence, {x:.54, y:top+.69, w:evidenceWidth, h:5.82-top, fontSize:15, valign:'top', objectName:'분석 근거'});
  if (hasTable) {
    const tableW = 7.58, tableH = 5.80-top;
    // Desktop PowerPoint expands native rows to fit their contents. Budget full-width Korean characters per cell.
    const charsPerLine = Math.max(1,Math.floor((tableW*72/table.headers.length-9)/12));
    const linesPerCell = Math.max(1,Math.floor((tableH*72/(table.rows.length+1)-6)/15));
    const limit = charsPerLine * linesPerCell;
    let clipped = false;
    const rows = [table.headers, ...table.rows].map((row, i) => row.map(cell => {
      const chars = Array.from(cell.replace(/\s+/g,' ').trim());
      if (chars.length > limit) clipped = true;
      return {text:chars.length > limit ? chars.slice(0,limit-1).join('')+'…' : chars.join(''),
        options:{color:i === 0 ? paper : ink, bold:i === 0, fill:{color:i === 0 ? navy : i % 2 ? 'F1F6FA' : paper}}};
    }));
    text(slide, clipped ? '원자료 표 · 긴 셀은 앞부분만 표시' : '원자료 표',
      {x:5.1, y:top+.23, w:tableW, h:.34, fontSize:14, color:blue, bold:true});
    slide.addTable(rows, {x:5.1, y:top+.65, w:tableW, h:tableH, autoPage:false, fontFace:font, fontSize:10,
      lang:'ko-KR', margin:.04, valign:'middle', border:{type:'solid', pt:.5, color:paper}, objectName:'원자료 표'});
  }
  text(slide, card.source, {x:.54, y:6.68, w:10.87, h:.49, fontSize:10, color:muted, objectName:'자료 출처'});
  text(slide, `${page} / ${total}`, {x:11.59, y:6.68, w:1.1, h:.49, fontSize:10, color:muted, align:'right'});
}

export async function createPresentationFile(title:string,cards:PresentationCard[],coverText?:{message:string}):Promise<Uint8Array<ArrayBuffer>> {
  assertPresentationOutline(title,cards);
  const deck = new PptxGenJS();
  deck.layout = 'LAYOUT_WIDE';
  deck.author = 'Workflow Studio';
  deck.title = title;
  deck.theme = {headFontFace:font, bodyFontFace:font};
  addCover(deck,title,cards.length,coverText?.message ?? '');
  cards.forEach((card, index) => {
    const page = index + 2;
    if (card.report) {
      drawReportPage(deck.addSlide(), {...card.report, title:card.title, summary:card.message,
        facts:[card.evidence], source:card.source}, {layoutIndex:card.reportIndex ?? 0,
        page, total:cards.length + 1});
    } else {
      addEvidenceSlide(deck, card, page, cards.length + 1);
    }
  });
  const bytes = await deck.write({outputType:'uint8array', compression:true});
  if (!(bytes instanceof Uint8Array)) throw Error('PowerPoint 파일을 만들지 못했습니다.');
  return Uint8Array.from(bytes);
}
