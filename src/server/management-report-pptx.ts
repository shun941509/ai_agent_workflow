import PptxGenJS from 'pptxgenjs';
import type {ReportSlide} from '../domain/management-report-data';

type Slide = PptxGenJS.Slide;
type ReportContent = Omit<ReportSlide,'notes'>;
type Chart = ReportSlide['charts'][number];
type Box = {x: number; y: number; w: number; h: number};

const font = 'Malgun Gothic';
const colors = {
  ink: '142D48', navy: '163954', blue: '1761A8', teal: '24776B', amber: '87570F',
  gray: '486079', rule: 'CBD8E1', mist: 'F1F6FA', paper: 'FFFFFF',
  tealLight: 'E0F1EB', amberLight: 'F8EDD5', blueLight: 'E2EFFC',
};
const left = 0.43;
const width = 12.47;
const gap = 0.32;
const master = '경영 보고';
const chartColors = [colors.blue, colors.teal, 'CB8842', '738CA9', 'A8CADD', '48627A'];

function text(slide: Slide, value: string, box: Box, options: PptxGenJS.TextPropsOptions = {}) {
  slide.addText(value, {
    ...box, margin: 0, fontFace: font, lang: 'ko-KR', fontSize: 11, color: colors.ink,
    fit: 'shrink', align: 'left', valign: 'middle', paraSpaceAfter: 0, ...options,
  });
}

function rect(slide: Slide, box: Box, color: string, name: string) {
  slide.addShape('rect', {...box, rectRadius: 0, fill: {color}, line: {color, transparency: 100}, objectName: name});
}

function rule(slide: Slide, x: number, y: number, w: number, color = colors.rule) {
  slide.addShape('line', {x, y, w, h: 0, line: {color, width: 0.65}});
}

function panelTitle(slide: Slide, title: string, box: Box, unit = '') {
  rule(slide, box.x, box.y, box.w, colors.navy);
  const unitWidth = unit ? Math.min(1.6, Math.max(0.55, unit.length * 0.13 + 0.22)) : 0;
  text(slide, title, {x: box.x, y: box.y + 0.045, w: box.w - unitWidth, h: 0.28},
    {fontSize: 13, bold: true, objectName: '영역 제목 · ' + title});
  if (unit) text(slide, unit, {x: box.x + box.w - unitWidth, y: box.y + 0.06, w: unitWidth, h: 0.23},
    {fontSize: 9.3, color: colors.gray, align: 'right'});
}

// Numeric zero has to survive both the native chart cache and its editable embedded workbook.
// PptxGenJS 4 writes a falsy number as an empty Excel cell; the numeric XML literal preserves it.
function chartValues(values: number[]) {
  return values.map(value => value === 0 ? '0' : value);
}

function addChart(slide: Slide, chart: Chart, box: Box, blank: boolean) {
  panelTitle(slide, chart.title, box, chart.unit);
  const missing = !chart.categories.length || !chart.series.some(series => series.values.length);
  const empty = blank || missing;
  const labels = empty ? ['항목 A', '항목 B', '항목 C'] : [...chart.categories];
  // Horizontal categories in Office are drawn bottom-up. Keep the first report row at the top.
  if (chart.kind === 'bar') labels.reverse();
  const source = chart.series.length ? chart.series : [{name: '실적', values: []}];
  const data = source.map(series => {
    const values = empty ? [] : chartValues(series.values);
    return {name: series.name, labels: [...labels], values: chart.kind === 'bar' ? values.reverse() : values};
  });
  const type = chart.kind === 'line' || chart.kind === 'doughnut' || chart.kind === 'area' ? chart.kind : 'bar';
  const directLabels = !empty && (chart.kind === 'bar' || chart.kind === 'column') && source.length === 1 && labels.length <= 4;
  const values = source.flatMap(series => series.values);
  const isCount = ['개', '건', '곳', '단계'].includes(chart.unit);
  const hasFraction = !isCount && values.some(value => !Number.isInteger(value));
  const smallRate = chart.unit === '%' && values.every(value => Math.abs(value) < 5);
  const distinct = new Set(values).size;
  const digits = smallRate ? 3 : [1, 2, 3].find(places => new Set(values.map(value => value.toFixed(places))).size === distinct) ?? 3;
  const labelFormat = hasFraction ? '#,##0.' + '0'.repeat(digits) : '#,##0';
  const cumulative = chart.title.includes('누적 점유율');
  slide.addChart(type, data, {
    x: box.x, y: box.y + 0.35, w: box.w, h: box.h - 0.37,
    objectName: '편집형 차트 · ' + chart.title, altText: chart.title + ' (' + chart.unit + ')', lang: 'ko-KR',
    chartColors: type === 'doughnut' ? [colors.blue, colors.teal, '8B591D', '54587D'] : source.length === 1 ? [colors.blue] : chartColors,
    showTitle: false, showLegend: (!missing || blank) && (source.length > 1 || type === 'doughnut'),
    legendPos: type === 'doughnut' ? 'r' : 'b', legendColor: colors.gray, legendFontFace: font, legendFontSize: 10,
    catAxisHidden: missing && !blank, valAxisHidden: missing && !blank, catAxisLineShow: true, catAxisLineColor: colors.rule,
    valAxisLineShow: false, catAxisLabelFontFace: font, valAxisLabelFontFace: font,
    catAxisLabelFontSize: 10, valAxisLabelFontSize: 10, catAxisLabelColor: colors.gray, valAxisLabelColor: colors.gray,
    catAxisLabelPos: 'low', valAxisLabelPos: 'low', catAxisMajorTickMark: 'none', valAxisMajorTickMark: 'none',
    ...(!empty && type === 'bar' && values.every(value => value >= 0) ? {valAxisMinVal: 0} : {}),
    ...(!empty && isCount && values.every(value => Number.isInteger(value) && value >= 0 && value <= 5) ? {valAxisMajorUnit: 1} : {}),
    ...(cumulative ? {valAxisMinVal: 0, valAxisMaxVal: 100, valAxisMajorUnit: 25} : {}),
    catGridLine: {style: 'none'}, valGridLine: {style: missing && !blank ? 'none' : 'solid', color: colors.rule, size: 0.4},
    barDir: chart.kind === 'bar' ? 'bar' : 'col', barGrouping: chart.kind === 'stack' ? 'stacked' : 'clustered',
    barGapWidthPct: 75, barOverlapPct: chart.kind === 'stack' ? 100 : 0,
    lineSize: 2.2, lineDataSymbol: 'circle', lineDataSymbolSize: 4, lineDataSymbolLineSize: 0,
    holeSize: 25, showPercent: !empty && type === 'doughnut', showValue: directLabels,
    // PowerPoint rejects an outside-end position on stacked bars, even when labels are hidden.
    ...(type === 'doughnut' ? {dataLabelPosition: 'ctr'} : directLabels ? {dataLabelPosition: 'outEnd'} : {}),
    dataLabelFormatCode: type === 'doughnut' ? '0.0%' : labelFormat,
    dataLabelFontFace: font, dataLabelFontSize: 10, dataLabelColor: type === 'doughnut' ? colors.paper : colors.ink,
    showCatAxisTitle: false, showValAxisTitle: false, displayBlanksAs: 'gap',
  });
  if (missing && !blank) text(slide, '비교 가능한 값 없음',
    {x: box.x + 0.12, y: box.y + box.h / 2, w: box.w - 0.24, h: 0.24},
    {align: 'center', fontSize: 10, color: colors.gray, objectName: '차트 입력 안내'});
}

function stateStyle(value: string): PptxGenJS.TableCellProps {
  if (/^(완료|달성|종료|충족)$/.test(value)) return {fill: {color: colors.tealLight}, color: colors.teal, bold: true};
  if (/^(진행|진행 중|종료월|종료 예정)$/.test(value)) return {fill: {color: colors.blueLight}, color: colors.blue, bold: true};
  if (/^(지연|미달|주의|높음|위험|이탈)$/.test(value)) return {fill: {color: colors.amberLight}, color: colors.amber, bold: true};
  return {};
}

function addTable(slide: Slide, table: ReportSlide['table'], box: Box, blank: boolean, title: string) {
  panelTitle(slide, title, box);
  const headers = blank ? table.headers.map((label, col) => {
    if (/^\d{2,4}-\d{2}$/.test(label)) return col === 1 ? '기준월' : `${col - 1}개월 후`;
    if (/^\d{2,4}년 \dQ$/.test(label)) return col === 1 ? '기준 분기' : `${col - 1}분기 후`;
    return label;
  }) : table.headers;
  const rows = [headers, ...table.rows];
  // Allocate native table columns by their content so long Korean names can wrap in the first column.
  const weights = table.headers.map((_, col) => {
    const length = Math.max(...rows.map(row => Array.from(row[col] || '').reduce((n, char) => n + (char.charCodeAt(0) > 255 ? 1 : 0.58), 0)));
    return Math.max(4, Math.min(col === 0 ? 15 : 12, length + 1));
  });
  const totalWeight = weights.reduce((total, weight) => total + weight, 0);
  const tableRows: PptxGenJS.TableRow[] = rows.map((row, i) => row.map((cell, j) => {
    const header = i === 0;
    const value = blank && !header ? (j === 0 ? '항목 입력' : '—') : cell;
    const numeric = /^[+−–-]?\s*\d/.test(value);
    return {text: value, options: {
      color: header ? colors.paper : colors.ink, bold: header || j === 0,
      align: (header || j === 0) ? 'left' : numeric ? 'right' : 'center',
      fill: {color: header ? colors.navy : i % 2 ? colors.mist : colors.paper},
      ...(!header && !blank ? stateStyle(value) : {}),
    }};
  }));
  slide.addTable(tableRows, {
    x: box.x, y: box.y + 0.36, w: box.w, h: box.h - 0.39,
    objectName: '편집형 표 · ' + title, colW: weights.map(weight => box.w * weight / totalWeight),
    rowH: Math.min(0.44, (box.h - 0.39) / rows.length),
    margin: [0.02, 0.065, 0.02, 0.065], autoPage: false, valign: 'middle',
    border: {type: 'solid', pt: 0.45, color: colors.paper}, fontSize: 10.5, fontFace: font, lang: 'ko-KR',
  });
}

function addReading(slide: Slide, data: ReportContent, box: Box, blank: boolean) {
  panelTitle(slide, '분석과 후속 조치', box);
  const lines = blank ? [
    ['관측', '수치와 비교 기준에서 확인한 변화를 적으세요.'],
    ['가설', '가능한 원인과 확인에 필요한 자료를 적으세요.'],
    ['실행', '담당자가 수행할 다음 조치와 기한을 적으세요.'],
  ] : [
    ['관측', data.facts.join(' ')], ['가설', data.hypothesis], ['실행', data.action],
  ];
  const rowH = (box.h - 0.37) / lines.length;
  lines.forEach(([label, value], index) => {
    const y = box.y + 0.34 + rowH * index;
    if (index > 0) rule(slide, box.x, y, box.w);
    text(slide, label, {x: box.x, y: y + 0.055, w: 0.47, h: 0.24},
      {fontSize: 10, bold: true, color: [colors.blue, colors.amber, colors.teal][index]});
    text(slide, value, {x: box.x + 0.53, y: y + 0.055, w: box.w - 0.54, h: rowH - 0.085},
      {fontSize: 10.8, valign: 'top', objectName: label});
  });
}

function sectionOf(index: number) {
  if (index < 5) return '경영실적';
  if (index < 10) return '사업·재무';
  if (index < 18) return '생산·운영';
  if (index < 24) return '개선·실행';
  return '전망·의사결정';
}

function bodyLayout(page: number) {
  const stackedCharts = [6, 9, 12, 14, 16, 18, 20, 23, 24].includes(page);
  const chartsOnRight = [9, 16, 20, 23, 24].includes(page);
  const leftW = stackedCharts ? chartsOnRight ? 6.33 : 6.04 : [4, 5, 11, 17, 25].includes(page) ? 7.16 : 6.30;
  const rightX = left + leftW + gap;
  const rightW = width - leftW - gap;
  const upper = 2.22, lower = 4.48, upperH = 2.12, lowerH = 2.09;
  const tl = {x: left, y: upper, w: leftW, h: upperH}, tr = {x: rightX, y: upper, w: rightW, h: upperH};
  const bl = {x: left, y: lower, w: leftW, h: lowerH}, br = {x: rightX, y: lower, w: rightW, h: lowerH};
  if (!stackedCharts) return {charts: [tl, tr], table: bl, reading: br};
  if (chartsOnRight) return {charts: [tr, br], table: tl, reading: bl};
  return {charts: [tl, bl], table: tr, reading: br};
}

type PageOptions = {layoutIndex:number; page:number; total:number; blank?:boolean};

export function drawReportPage(slide: Slide, data: ReportContent, {layoutIndex, page, total, blank = false}:PageOptions) {
  const layoutPage = layoutIndex + 1, family = sectionOf(layoutIndex);
  text(slide, `${family}   /   ${data.section}`, {x: left, y: 0.12, w: 9.5, h: 0.22},
    {fontSize: 10, bold: true, color: colors.blue, objectName: '보고 주제'});
  text(slide, blank ? '경영 보고  /  작성 양식' : '경영 보고  /  분석 자료', {x: 10.23, y: 0.12, w: 2.67, h: 0.22},
    {fontSize: 9.5, align: 'right', color: colors.gray});
  text(slide, blank ? `${data.section} — 핵심 판단을 입력하세요` : data.title,
    {x: left, y: 0.40, w: width, h: 0.48}, {fontSize: 25, bold: true, objectName: '결론형 제목'});
  text(slide, blank ? '분석 대상, 기준 기간과 비교 결과를 한 문장으로 요약하세요.' : data.summary,
    {x: left, y: 0.93, w: width, h: 0.29}, {fontSize: 12.4, color: colors.gray, objectName: '요약'});

  const kpiY = 1.32, kpiH = 0.76, kpiWidth = width / data.kpis.length;
  data.kpis.forEach((kpi, i) => {
    const x = left + i * kpiWidth;
    const first = i === 0;
    rect(slide, {x, y: kpiY, w: kpiWidth - 0.04, h: kpiH}, first ? colors.navy : colors.mist, 'KPI 배경');
    const color = first ? colors.paper : colors.ink;
    text(slide, kpi.label, {x: x + 0.13, y: kpiY + 0.055, w: kpiWidth - 0.30, h: 0.17}, {fontSize: 10.3, color, bold: true});
    text(slide, blank ? '—' : kpi.value, {x: x + 0.12, y: kpiY + 0.22, w: kpiWidth - 0.28, h: 0.33},
      {fontSize: 20.5, color: first ? colors.paper : colors.blue, bold: true, objectName: kpi.label + ' 값'});
    text(slide, blank ? '비교 기준 · 단위 입력' : kpi.detail, {x: x + 0.13, y: kpiY + 0.565, w: kpiWidth - 0.30, h: 0.16},
      {fontSize: 9.1, color: first ? 'D4E6F4' : colors.gray});
  });

  const layout = bodyLayout(layoutPage);
  data.charts.forEach((chart, i) => addChart(slide, chart, layout.charts[i], blank));
  addTable(slide, data.table, layout.table, blank,
    layoutPage === 23 ? '월별 실행 일정' : layoutPage === 24 ? '분기별 추진 로드맵' : '상세 비교표');
  addReading(slide, data, layout.reading, blank);

  rect(slide, {x: left, y: 6.70, w: width, h: 0.41}, colors.navy, '결론 배경');
  text(slide, '판단', {x: left + 0.13, y: 6.76, w: 0.50, h: 0.24}, {fontSize: 10.5, color: 'ABDEDB', bold: true});
  text(slide, blank ? '경영진의 결정 사항 또는 후속 확인 조건을 입력하세요.' : data.conclusion,
    {x: left + 0.69, y: 6.73, w: width - 0.84, h: 0.34}, {fontSize: 12, color: colors.paper, bold: true, objectName: '종합 판단'});
  text(slide, blank ? '출처 · 기준 기간 · 집계 단위를 입력하세요.' : data.source,
    {x: left, y: 7.21, w: width - 1.05, h: 0.17}, {fontSize: 9.2, color: colors.gray, objectName: '출처와 기간'});
  text(slide, `${String(page).padStart(2, '0')}  /  ${total}`, {x: left + width - 0.90, y: 7.20, w: 0.90, h: 0.19},
    {fontSize: 9.5, bold: true, align: 'right', color: colors.blue});
}

/** Generate the same native, editable PowerPoint in the Studio browser and in the sample builder. */
export async function renderManagementPptx(slides:ReportSlide[],blank = false,{includeNotes = true} = {}): Promise<Uint8Array<ArrayBuffer>> {
  const deck = new PptxGenJS();
  deck.layout = 'LAYOUT_WIDE';
  deck.author = 'Workflow Studio';
  deck.title = blank ? '데이터 기반 경영 보고 · 빈 양식' : '데이터 기반 경영 보고';
  deck.subject = '경영실적, 운영 성과와 의사결정';
  deck.theme = {headFontFace: font, bodyFontFace: font};
  deck.defineSlideMaster({title: master, background: {color: colors.paper}, objects: [
    {rect: {x: 0, y: 0, w: 13.333, h: 0.045, fill: {color: colors.navy}, line: {transparency: 100}}},
    {rect: {x: left, y: 0, w: 1.12, h: 0.045, fill: {color: colors.teal}, line: {transparency: 100}}},
  ]});
  slides.forEach((data, index) => {
    const sectionTitle = sectionOf(index);
    if (index === 0 || sectionTitle !== sectionOf(index - 1)) deck.addSection({title: sectionTitle});
    const slide = deck.addSlide({masterName: master, sectionTitle});
    drawReportPage(slide, data, {layoutIndex:index, page:index + 1, total:slides.length, blank});
    if (includeNotes) slide.addNotes(blank ? '발표 목적\n[이번 장에서 필요한 판단]\n\n발표 대본\n[실적과 기준을 말하고, 확인한 사실과 가설을 구분한 뒤 필요한 조치를 요청하세요.]'
      : `활용 목적\n${data.purpose}\n\n발표 대본\n${data.notes}\n\n확인한 사실\n${data.facts.join('\n')}\n\n검증할 가설\n${data.hypothesis}\n\n실행 및 판단\n${data.action}\n${data.conclusion}\n\n근거\n${data.source}`);
  });
  const bytes = await deck.write({outputType: 'uint8array', compression: true});
  if (!(bytes instanceof Uint8Array)) throw Error('PowerPoint 파일을 만들지 못했습니다.');
  return Uint8Array.from(bytes);
}
