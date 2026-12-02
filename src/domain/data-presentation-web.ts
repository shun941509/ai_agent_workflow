import type {PresentationCard} from './data-presentation';
import {assertPresentationOutline} from './data-presentation-text';
import {escapeHtml,renderWebChart,webChartCss} from './data-presentation-web-chart';
import {presentationWebCss} from './data-presentation-web-style';
import type {ReportSlide} from './management-report-data';

function message(text:string) {
  return text.trim() ? `<p class="message">${escapeHtml(text)}</p>` : '';
}

function sourceTable(table:PresentationCard['table']) {
  if (!table?.headers.length) return '';
  const headers = table.headers.map(value=>`<th scope="col">${escapeHtml(value)}</th>`).join('');
  const rows = table.rows.map(row=>`<tr>${row.map(value=>`<td>${escapeHtml(value)}</td>`).join('')}</tr>`).join('');
  return `<figure class="table-scroll" tabindex="0" aria-label="원자료 표"><table class="source-table">
    <caption>원자료 표</caption><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody>
  </table></figure>`;
}

function metrics(kpis:ReportSlide['kpis']) {
  if (!kpis.length) return '';
  const items = kpis.map(kpi=>`<li><p class="metric-label">${escapeHtml(kpi.label)}</p>
    <strong>${escapeHtml(kpi.value)}</strong><p class="metric-detail">${escapeHtml(kpi.detail)}</p></li>`).join('');
  return `<ul class="kpis" aria-label="핵심 지표">${items}</ul>`;
}

function analysis(card:PresentationCard) {
  const points = [
    ['분석 근거',card.evidence,'evidence'],
    ['원인 가설',card.report?.hypothesis,'hypothesis'],
    ['실행 제안',card.report?.action,'action'],
    ['결론',card.report?.conclusion,'conclusion'],
  ];
  const items = points.map(([label,value,field]) => value?.trim()
    ? `<dt>${label}</dt><dd class="${field}">${escapeHtml(value)}</dd>` : '').join('');
  return items ? `<dl class="analysis">${items}</dl>` : '';
}

function contentSlide(card:PresentationCard,page:number,total:number) {
  const report = card.report;
  const charts = report?.charts.map((chart,index)=>renderWebChart(chart,`slide-${page}-chart-${index+1}`)).join('');
  const label = report?.section.trim() ? ' · '+escapeHtml(report.section) : '';
  return `<section class="slide" id="slide-${page}" tabindex="-1" aria-labelledby="title-${page}">
    <header><p class="folio">${page} / ${total}${label}</p>
    <h2 id="title-${page}">${escapeHtml(card.title)}</h2>${message(card.message)}</header>
    ${report ? metrics(report.kpis) : ''}
    ${charts ? `<section class="chart-grid" aria-label="분석 차트">${charts}</section>` : ''}
    ${sourceTable(card.table ?? report?.table)}
    ${analysis(card)}
    ${card.source.trim() ? `<footer><b>자료 출처</b><p class="source">${escapeHtml(card.source)}</p></footer>` : ''}
    <a class="back" href="#contents">목차로 돌아가기</a>
  </section>`;
}

/** A self-contained document generated from the confirmed outline. */
export function renderPresentationWeb(title:string,cards:PresentationCard[],coverText?:{message:string}):string {
  assertPresentationOutline(title,cards);
  const total = cards.length+1;
  const links = [title,...cards.map(card=>card.title)].map((label,i)=>
    `<li><a href="#slide-${i+1}">${escapeHtml(label)}</a></li>`).join('');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escapeHtml(title)}</title><style>${presentationWebCss}\n${webChartCss}</style></head>
    <body><a class="skip" href="#slide-1">발표 본문으로 건너뛰기</a>
    <nav id="contents" tabindex="-1" aria-label="발표 목차"><p class="toc-title">발표 목차</p><ol>${links}</ol></nav>
    <main><header class="cover" id="slide-1" tabindex="-1" aria-labelledby="title-1">
      <p class="cover-type">데이터 분석 · 발표 자료</p><h1 id="title-1">${escapeHtml(title)}</h1>
      ${message(coverText?.message ?? '')}<p class="extent">표지 포함 ${total}장</p>
      <a class="start" href="#slide-2">첫 본문으로 이동 <b aria-hidden="true">↓</b></a></header>
    ${cards.map((card,index)=>contentSlide(card,index+2,total)).join('\n')}
    </main></body></html>`;
}
