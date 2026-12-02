import assert from 'node:assert/strict';
import test from 'node:test';
import {DomUtils,parseDocument} from 'htmlparser2';
import {renderWebChart} from '../src/domain/data-presentation-web-chart';
import {buildManagementReport,sampleReportRows,type ReportChart} from '../src/domain/management-report-data';

function render(kind:ReportChart['kind'], values:number[], second?:number[]) {
  const series = [{name:'기준',values}];
  if (second) series.push({name:'비교',values:second});
  return parseDocument(renderWebChart({kind,title:'월별 <실적>',unit:'억원',categories:['1월','2월','3월'],series},'그림-1'));
}

test('가로 막대의 길이와 위치는 부호를 포함한 금액에 비례하고 표의 원자료와 일치한다', () => {
  const doc = render('bar',[-2,4,8]);
  const [negative,small,large] = DomUtils.getElementsByTagName('rect',doc);
  assert.equal(Number(negative.attribs.x) + Number(negative.attribs.width),Number(small.attribs.x));
  assert.equal(Number(large.attribs.x),Number(small.attribs.x));
  assert.equal(Number(large.attribs.width),2 * Number(small.attribs.width));
  assert.equal(Number(large.attribs.width),4 * Number(negative.attribs.width));
  assert.deepEqual(DomUtils.getElementsByTagName('td',doc).map(el => DomUtils.textContent(el)),['-2','4','8']);
  assert.match(DomUtils.textContent(doc),/월별 <실적>/);
  assert.match(DomUtils.textContent(doc),/억원/);
});

test('누적 막대는 같은 범주의 시리즈를 동일한 열에 쌓고 양수·음수 모두 합산한다', () => {
  const doc = render('stack',[-2,2,0],[-4,4,0]);
  const [first,second,third,fourth] = DomUtils.getElementsByTagName('rect',doc).map(el =>
    Object.fromEntries(['x','y','height'].map(key => [key,Number(el.attribs[key])])));
  assert.equal(first.x,second.x);
  assert.equal(third.x,fourth.x);
  assert.equal(first.y+first.height,second.y);
  assert.equal(fourth.y+fourth.height,third.y);
  assert.equal(second.height,2*first.height);
  assert.equal(first.y,third.y+third.height);
});

test('꺾은선과 영역은 값이 있는 지점만 연결하고 누락된 구간을 건너뛰지 않는다', () => {
  for (const kind of ['line','area'] as const) {
    const doc = render(kind,[4,NaN,2],[-1,0,3]);
    assert.equal(DomUtils.getElementsByTagName('circle',doc).length,5);
    const [line] = DomUtils.getElementsByTagName('polyline',doc);
    const points = line.attribs.points.split(' ').map(point => point.split(',').map(Number));
    assert.equal(points.length,3);
    assert.ok(points[0][1] > points[1][1] && points[1][1] > points[2][1]);
    assert.equal(DomUtils.getElementsByTagName('polygon',doc).length,kind === 'area' ? 1 : 0);
    assert.ok(DomUtils.getElementsByTagName('td',doc).some(el => DomUtils.textContent(el) === '—'));
  }
});

test('도넛의 각 시리즈에서 구성비를 계산하고 합계 0과 음수 금액도 설명한다', () => {
  const doc = render('doughnut',[1,3,0],[0,0,0]);
  const arcs = DomUtils.getElementsByTagName('circle',doc).filter(el => 'stroke-dasharray' in el.attribs);
  assert.deepEqual(arcs.map(el => el.attribs['stroke-dasharray']),['25 75','75 25']);
  assert.deepEqual(arcs.map(el => Number(el.attribs['stroke-dashoffset'])),[0,-25]);
  assert.match(DomUtils.textContent(doc),/합계\s*0/);
  const signed = render('doughnut',[1,-2,4]);
  assert.match(DomUtils.textContent(signed),/음수/);
  assert.equal(DomUtils.getElementsByTagName('rect',signed).length,3);
});

test('예제 보고서 모든 차트의 범주·시리즈·원래 수치가 데이터 표의 같은 위치에 표시된다', () => {
  const charts = buildManagementReport(sampleReportRows()).flatMap(slide => slide.charts);
  assert.ok(charts.length >= 26);
  for (const [i,chart] of charts.entries()) {
    const doc = parseDocument(renderWebChart(chart,'chart-'+i));
    const rows = DomUtils.getElementsByTagName('tr',doc)
      .map(row => DomUtils.getChildren(row).map(cell => DomUtils.textContent(cell)));
    assert.deepEqual(rows.shift(),['항목',...chart.series.map(s => s.name)],chart.title);
    assert.deepEqual(rows,chart.categories.map((category,index) =>
      [category,...chart.series.map(series => String(series.values[index]))]),chart.title);
  }
});

test('차트에 인용한 HTML·속성·주소는 텍스트로 남는다', () => {
  const label = '\"><img src=x onerror=alert(1)>&';
  for (const kind of ['bar','column','line','area','stack','doughnut'] as const) {
    const chart = {kind,title:label,unit:label,categories:[label,'둘'],series:[{name:label,values:[1,2]}]};
    const doc = parseDocument(renderWebChart(chart,label));
    assert.deepEqual(DomUtils.getElementsByTagName('img',doc),[]);
    assert.match(DomUtils.textContent(doc),/<img src=x onerror=alert\(1\)>/);
    assert.equal(DomUtils.getElementsByTagName('figcaption',doc)[0].attribs.id,label);
    assert.deepEqual(DomUtils.findAll(el => 'onerror' in el.attribs || 'src' in el.attribs,doc.children),[]);
  }
});
