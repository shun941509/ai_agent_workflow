import type {ReportChart} from './management-report-data';

const colors = ['#17698b','#bf5d24','#428459','#845c9d','#bc3f56','#656a36','#417ea5','#946340'];
const color = (index:number) => colors[index % colors.length];
const entities:Record<string,string> = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};

export function escapeHtml(text:string):string {
  return text.replace(/[&<>"']/g, character => entities[character]);
}

export const webChartCss = `
.web-chart{min-width:0;margin:0;break-inside:avoid}
.web-chart figcaption{font-weight:700}
.web-chart-unit{font-size:.85em;font-weight:400}
.web-chart-plot,.web-chart-data{max-width:100%;overflow-x:auto}
.web-chart svg{display:block;margin:.5em auto;width:100%;height:auto;color:#263949}
.web-chart svg text{fill:currentColor;font:13px system-ui,sans-serif}
.web-chart .grid{stroke:#d4dde1;stroke-width:1}
.web-chart .zero{stroke:#6c7e86;stroke-width:1.5}
.web-chart-rings{display:flex;flex-wrap:wrap;justify-content:center;gap:1em;margin:.4em 0;text-align:center}
.web-chart-rings>div{width:9rem;max-width:100%;overflow-wrap:anywhere}
.web-chart-rings svg{margin:.25em auto}
.web-chart-legend{display:flex;flex-wrap:wrap;gap:.25em 1em;padding:0;margin:.3em 0 .65em;list-style:none;font-size:.88em}
.web-chart-legend li{overflow-wrap:anywhere}
.web-chart-swatch{display:inline-block;width:.8em;height:.8em;border-radius:.15em;margin-right:.35em}
.web-chart summary{cursor:pointer}
.web-chart-data table{border-collapse:collapse;margin:.5em 0;width:100%}
.web-chart-data th,.web-chart-data td{padding:.35em .6em;text-align:right;border-bottom:1px solid #d4dde1}
.web-chart-data th:first-child{text-align:left}
`;

function dataTable(chart:ReportChart) {
  const headers = chart.series.map(series => `<th scope="col">${escapeHtml(series.name)}</th>`).join('');
  const rows = chart.categories.map((category,index) => {
    const cells = chart.series.map(series => {
      const value = series.values[index];
      return `<td>${Number.isFinite(value) ? String(value) : '—'}</td>`;
    }).join('');
    return `<tr><th scope="row">${escapeHtml(category)}</th>${cells}</tr>`;
  }).join('');
  return `<details><summary>차트 데이터 보기</summary><div class="web-chart-data"><table><thead><tr><th scope="col">항목</th>${headers}</tr></thead><tbody>${rows}</tbody></table></div></details>`;
}

function legend(labels:string[]) {
  return `<ul class="web-chart-legend">${labels.map((name,i) => `<li><span class="web-chart-swatch" style="background:${color(i)}"></span>${escapeHtml(name)}</li>`).join('')}</ul>`;
}

function frame(width:number,height:number,body:string) {
  return `<div class="web-chart-plot"><svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 ${width} ${height}" style="min-width:${width * .76}px">${body}</svg></div>`;
}

const coordinate = (value:number) => Number(value.toFixed(4));
const tickFormat = new Intl.NumberFormat('ko-KR',{maximumSignificantDigits:4});
function tickLabel(tick:number,magnitude:number) {
  const value = tick * magnitude;
  if (!Number.isFinite(value)) return `${tick.toPrecision(3)} × ${magnitude.toExponential(2)}`;
  if (Math.abs(value) >= 1e8 || (value && Math.abs(value) < .001)) return value.toExponential(1);
  return tickFormat.format(value);
}
const axisLabel = (x:number,y:number,text:string,anchor:'end'|'middle') =>
  `<text x="${coordinate(x)}" y="${coordinate(y)}" text-anchor="${anchor}">${escapeHtml(text)}</text>`;

function trend(chart:ReportChart,x:(index:number)=>number,y:(value:number)=>number) {
  const lines:string[] = [], dots:string[] = [];
  chart.series.forEach((series,s) => {
    let run:{x:number;y:number}[] = [];
    function finishRun() {
      if (run.length > 1) {
        const points = run.map(point => `${point.x},${point.y}`).join(' ');
        if (chart.kind === 'area') {
          const baseline = coordinate(y(0));
          lines.push(`<polygon points="${run[0].x},${baseline} ${points} ${run[run.length-1].x},${baseline}" fill="${color(s)}" opacity=".18"/>`);
        }
        lines.push(`<polyline points="${points}" fill="none" stroke="${color(s)}" stroke-width="2.5"/>`);
      }
      run = [];
    }
    chart.categories.forEach((category,i) => {
      const value = series.values[i];
      if (!Number.isFinite(value)) {
        finishRun();
        return;
      }
      const point = {x:coordinate(x(i)),y:coordinate(y(value))};
      run.push(point);
      dots.push(`<circle cx="${point.x}" cy="${point.y}" r="3.4" fill="${color(s)}"><title>${escapeHtml(category)} · ${escapeHtml(series.name)} · ${value} ${escapeHtml(chart.unit)}</title></circle>`);
    });
    finishRun();
  });
  return lines.join('') + dots.join('');
}

function cartesian(chart:ReportChart) {
  const horizontal = chart.kind === 'bar';
  const stacked = chart.kind === 'stack';
  const isTrend = chart.kind === 'line' || chart.kind === 'area';
  const groups = chart.categories.length;
  const seriesCount = chart.series.length;
  const categorySize = Math.max(42,seriesCount * 15 + 12);
  const longest = chart.categories.reduce((n,label) => Math.max(n,Array.from(label).length),0);
  const left = horizontal ? Math.max(44,Math.min(longest,15) * 13 + 12) : 88;
  const top = 18;
  const plotWidth = horizontal ? 370 : Math.max(300,groups * Math.max(56,Math.min(longest,15) * 13 + 12,categorySize));
  const plotHeight = horizontal ? Math.max(48,groups * categorySize) : 165;
  const width = left + plotWidth + (horizontal ? 44 : 12);
  const height = top + plotHeight + 32;

  let min = 0, max = 0;
  for (const series of chart.series) {
    for (const value of series.values.slice(0,groups)) {
      if (Number.isFinite(value)) {
        min = Math.min(min,value);
        max = Math.max(max,value);
      }
    }
  }
  const magnitude = Math.max(-min,max) || 1;
  // Scaling first keeps a domain spanning both signs finite even at Number.MAX_VALUE.
  let low = min / magnitude, high = max / magnitude;
  if (stacked) {
    chart.categories.forEach((_,index) => {
      let positive = 0, negative = 0;
      for (const series of chart.series) {
        const value = series.values[index] / magnitude;
        if (Number.isFinite(value)) {
          positive += Math.max(0,value);
          negative += Math.min(0,value);
        }
      }
      high = Math.max(positive,high);
      low = Math.min(negative,low);
    });
  }
  const position = (normalized:number) => {
    const fraction = (normalized - low) / (high - low || 1);
    return horizontal ? left + fraction * plotWidth : top + (1 - fraction) * plotHeight;
  };
  const interval = (horizontal ? plotHeight : plotWidth) / Math.max(1,groups);
  const center = (index:number) => (horizontal ? top : left) + (index + .5) * interval;
  const content:string[] = [];
  const ticks = low < 0 && high > 0 ? [low,0,high] : low < 0 ? [low,low/2,0] : [0,high/2,high];
  for (const tick of new Set(ticks)) {
    const p = coordinate(position(tick));
    const line = horizontal ? `x1="${p}" x2="${p}" y1="${top}" y2="${top + plotHeight}"`
      : `x1="${left}" x2="${left+plotWidth}" y1="${p}" y2="${p}"`;
    content.push(`<line class="${tick === 0 ? 'zero' : 'grid'}" ${line}/>`, horizontal
      ? axisLabel(p,top + plotHeight + 20,tickLabel(tick,magnitude),'middle')
      : axisLabel(left-8,p+4,tickLabel(tick,magnitude),'end'));
  }
  chart.categories.forEach((category,index) => {
    const chars = Array.from(category);
    const label = chars.length > 15 ? `${chars.slice(0,14).join('')}…` : category;
    const c = center(index);
    content.push(horizontal ? axisLabel(left-8,c+4,label,'end') : axisLabel(c,top+plotHeight+20,label,'middle'));
    if (isTrend) return;
    const band = interval * .72;
    const size = stacked ? band : band / Math.max(1,seriesCount);
    let above = 0, below = 0;
    chart.series.forEach((series,s) => {
      const value = series.values[index];
      if (!Number.isFinite(value)) return;
      const offset = stacked ? (value < 0 ? below : above) : 0;
      const total = offset + value / magnitude;
      if (stacked && value < 0) below = total;
      if (stacked && value >= 0) above = total;
      const start = position(offset), end = position(total);
      const along = coordinate(Math.min(start,end));
      const length = coordinate(Math.abs(end-start));
      const cross = coordinate(c - band/2 + (stacked ? 0 : s*size));
      const thickness = coordinate(size * .92);
      const shape = horizontal ? `x="${along}" y="${cross}" width="${length}" height="${thickness}"`
        : `x="${cross}" y="${along}" width="${thickness}" height="${length}"`;
      content.push(`<rect ${shape} fill="${color(s)}"><title>${escapeHtml(category)} · ${escapeHtml(series.name)} · ${value} ${escapeHtml(chart.unit)}</title></rect>`);
    });
  });
  if (isTrend) content.push(trend(chart,center,value => position(value/magnitude)));
  return frame(width,height,content.join('')) + legend(chart.series.map(series => series.name));
}

export function renderWebChart(chart:ReportChart,id:string):string {
  const caption = `<figcaption id="${escapeHtml(id)}">${escapeHtml(chart.title)} <span class="web-chart-unit">${escapeHtml(chart.unit)}</span></figcaption>`;
  const plot = chart.kind === 'doughnut' ? doughnut(chart) : cartesian(chart);
  return `<figure class="web-chart" aria-labelledby="${escapeHtml(id)}">${caption}${plot}${dataTable(chart)}</figure>`;
}

function doughnut(chart:ReportChart) {
  if (chart.series.some(series => chart.categories.some((_,i) => Number.isFinite(series.values[i]) && series.values[i] < 0))) {
    return '<p>음수 금액을 비교할 수 있도록 가로 막대로 표시했습니다.</p>' + cartesian({...chart,kind:'bar'});
  }
  const rings = chart.series.map(series => {
    const values = chart.categories.map((_,index) => series.values[index]);
    const magnitude = values.reduce((max,v) => Number.isFinite(v) ? Math.max(v,max) : max,0) || 1;
    const sum = values.reduce((total,v) => Number.isFinite(v) ? total + v / magnitude : total,0);
    let offset = 0;
    const arcs = values.map((value,i) => {
      if (!Number.isFinite(value) || value <= 0) return '';
      const percent = 100 * (value / magnitude) / sum;
      const dash = `stroke-dasharray="${coordinate(percent)} ${coordinate(100-percent)}" stroke-dashoffset="${coordinate(-offset)}"`;
      offset += percent;
      return `<circle cx="64" cy="64" r="47" fill="none" stroke="${color(i)}" stroke-width="17" pathLength="100" ${dash} transform="rotate(-90 64 64)"><title>${escapeHtml(chart.categories[i])} · ${value} ${escapeHtml(chart.unit)}</title></circle>`;
    }).join('');
    const total = values.some(Number.isFinite) ? `합계 ${tickLabel(sum,magnitude)}` : '자료 없음';
    return `<div><strong>${escapeHtml(series.name)}</strong><svg aria-hidden="true" viewBox="0 0 128 128"><circle cx="64" cy="64" r="47" fill="none" stroke="#e2e7e9" stroke-width="17"/>${arcs}${axisLabel(64,68,total,'middle')}</svg></div>`;
  }).join('');
  return `<div class="web-chart-rings">${rings}</div>${legend(chart.categories)}`;
}
