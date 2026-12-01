import {defects, monthIndex, monthName, validateReportRows, type NumberKey, type ReportRow} from './management-report-input';
export {REPORT_SAMPLE_PERIOD, reportColumns, reportDefinitions, reportQuestions, sampleReportRows, validateReportRows, type ReportRow} from './management-report-input';

export interface ReportChart {
  kind: 'bar' | 'column' | 'line' | 'stack' | 'area' | 'doughnut';
  title: string;
  unit: string;
  categories: string[];
  series: {name:string; values:number[]}[];
}

export interface ReportSlide {
  section:string;
  title:string;
  summary:string;
  kpis:{label:string; value:string; detail:string}[];
  charts:ReportChart[];
  table:{headers:string[]; rows:string[][]};
  facts:string[];
  hypothesis:string;
  action:string;
  conclusion:string;
  source:string;
  notes:string;
  purpose:string;
}

type Value = number | null;
type Rows = ReportRow[];
type Metric = (rows:Rows) => Value;
const decimal = new Intl.NumberFormat('ko-KR', {minimumFractionDigits:1, maximumFractionDigits:1});
const integer = new Intl.NumberFormat('ko-KR', {maximumFractionDigits:0});
const small = new Intl.NumberFormat('ko-KR', {minimumFractionDigits:2, maximumFractionDigits:3});
function fmt(n:Value, unit='', places=1):string { return n === null ? '산출 불가' : (places ? decimal : integer).format(n) + unit; }
function signed(n:Value, unit:string):string {
  if (n === null) return '산출 불가';
  const magnitude = Math.abs(n);
  const format = unit === '개' || unit === '건' ? integer : (magnitude > 0 && magnitude < .05 ? small : decimal);
  if (magnitude && magnitude < .0005) return '0.001'+unit+' 미만 '+(n>0?'증가':'감소');
  return (n > 0 ? '+' : '') + format.format(n) + unit;
}
function divide(x:number,y:number):Value { return y === 0 ? null : x / y; }
function pct(x:number,y:number):Value { return divide(x * 100,y); }
function change(x:number,y:number):Value { return pct(x-y,y); }
function delta(x:Value,y:Value):Value { return x === null || y === null ? null : x-y; }
function sum(rows:Rows,key:NumberKey):number { return rows.reduce((v,r) => v+r[key],0); }
function bad(rows:Rows):number { return rows.reduce((v,r) => v+defects(r),0); }
function profit(rows:Rows):number { return sum(rows,'sales')-sum(rows,'material')-sum(rows,'labor')-sum(rows,'other'); }
function margin(rows:Rows):Value { return pct(profit(rows),sum(rows,'sales')); }
function ratio(a:NumberKey,b:NumberKey):Metric { return rows => pct(sum(rows,a),sum(rows,b)); }
function total(key:NumberKey) { return (rows:Rows):number => sum(rows,key); }
const attainment = ratio('sales','salesTarget'), yieldLoss:Metric = rows => pct(bad(rows),sum(rows,'units'));
const productive:Metric = rows => divide(sum(rows,'units'),sum(rows,'workHours')), utilization = ratio('running','scheduled');
const delivery = ratio('onTime','orders'), invest = ratio('spend','budget'), progress = ratio('done','steps');
const lead:Metric = rows => divide(sum(rows,'leadDays'),sum(rows,'closed'));
const a = (n:Value) => fmt(n,'억');
const p = (n:Value) => fmt(n,'%');
const count = (n:Value, unit='개') => fmt(n,unit,0);
function group(rows:Rows, key:'month'|'division'|'product'|'customer'|'region') {
  const groups = new Map<string,Rows>();
  for (const r of rows) {
    if (!groups.has(r[key])) groups.set(r[key],[]);
    groups.get(r[key])!.push(r);
  }
  return [...groups].map(([name,records]) => ({name,records}));
}
const k = (label:string,value:string,detail:string) => ({label,value,detail});
const t = (headers:string[],rows:string[][]) => ({headers,rows});
const s = (name:string,values:Value[]) => ({name,values});
function chart(kind:ReportChart['kind'],title:string,unit:string,categories:string[],...series:ReturnType<typeof s>[]):ReportChart {
  const valid = categories.map((_,i)=>i).filter(i => series.every(item => item.values[i] != null));
  return {kind,title,unit,categories:valid.map(i=>categories[i]),series:series.map(item=>({name:item.name,values:valid.map(i=>Number(item.values[i]!.toFixed(4)))}))};
}
type Bucket = {name:string;records:Rows};
function compare(kind:ReportChart['kind'],title:string,unit:string,groups:Bucket[],...metrics:[string,Metric][]):ReportChart {
  return chart(kind,title,unit,groups.map(g=>g.name),...metrics.map(([name,get]) => s(name,groups.map(g=>get(g.records)))));
}
const defectKeys = [['치수','sizeDefect'],['표면','surfaceDefect'],['조립','assemblyDefect'],['기타','otherDefect']] as const;
const costKeys = [['재료비','material'],['인건비','labor'],['기타비용','other']] as const;
function defectRank(rows:Rows) {return defectKeys.map(([label,key]) => ({label,key,value:sum(rows,key)})).sort((x,y)=>y.value-x.value);}

/** One observation per division and month. Ratios are recomputed from aggregate numerators and denominators. */
export function buildManagementReport(raw:ReportRow[], sourceLabel = '가상 제조사 예제 데이터'):ReportSlide[] {
  const rows = validateReportRows(raw);
  const months = group(rows,'month'), current = months.at(-1)!, previous = months.at(-2)!, lastYear = months.at(-13)!;
  const m = current.records, pm = previous.records, py = lastYear.records;
  const currentMonth = current.name, monthNo = monthIndex(currentMonth);
  const last6 = months.slice(-6).map(g=>({...g,name:g.name.slice(2)}));
  const latest3 = months.slice(-3).flatMap(g=>g.records), before3 = months.slice(-6,-3).flatMap(g=>g.records);
  const this12 = months.slice(-12).flatMap(g=>g.records), prior12 = months.slice(0,12).flatMap(g=>g.records);
  const groups = group(m,'division'), currentNames = m.map(r=>r.division);
  const latestLabel = months.at(-3)!.name + '∼' + currentMonth, beforeLabel = months.at(-6)!.name + '∼' + months.at(-4)!.name;
  const sales = sum(m,'sales'), target = sum(m,'salesTarget'), units = sum(m,'units'), budget = sum(m,'budget'), spent = sum(m,'spend');
  const divRank = [...m].sort((x,y)=>y.sales-x.sales), top = divRank[0];
  const gapRank = [...m].sort((x,y) => (x.sales-x.salesTarget) - (y.sales-y.salesTarget));
  const bottom = gapRank[0], salesGap = sales-target;
  const ranked = defectRank(m), major = ranked[0], cc = defectRank(latest3);
  const newBad = bad(latest3), oldBad = bad(before3);
  const bestRate = [...m].sort((x,y)=>(yieldLoss([y]) ?? -1)-(yieldLoss([x]) ?? -1))[0];
  const titleBad = bad(m) ? major.label : '해당 없음';
  const portfolio = m.map(r => {
    const basis = latest3.filter(v=>v.division===r.division);
    const avoided = bad(basis) * 4 * r.reduction / 100, benefit = avoided * r.unitLoss / 10000;
    return {r,avoided,benefit,net:benefit-r.cost,payback:divide(r.cost * 12,benefit),end:monthIndex(r.start) + r.duration-1};
  });
  const benefit = portfolio.reduce((v,x)=>v+x.benefit,0), investment = sum(m,'cost'), net = benefit-investment;
  const best = [...portfolio].sort((x,y)=>y.net-x.net)[0], delayed = m.filter(r=>r.done < r.planned).length;
  const scenario = [.95,1,1.05].map(factor => {
    const revenue = sum(latest3,'sales')/3*factor, variable = sum(latest3,'material')/3*factor;
    const earning = revenue-variable-(sum(latest3,'labor')+sum(latest3,'other'))/3;
    return {revenue,earning,rate:pct(earning,revenue)};
  });
  const quarterName = (index:number) => String(Math.floor(index/12)).slice(-2) + '년 ' + (Math.floor((index%12)/3)+1) + 'Q';
  const quarterGroups:Bucket[] = [];
  for (const item of months.slice(-12)) {
    const name = quarterName(monthIndex(item.name));
    if (quarterGroups.at(-1)?.name !== name) quarterGroups.push({name,records:[]});
    quarterGroups.at(-1)!.records.push(...item.records);
  }
  const quarterly = quarterGroups.map(g => ({...g,name:g.name+'('+group(g.records,'month').length+'개월)'}));
  const plan = (r:ReportRow) => pct(r.planned,r.steps);
  const groupsFor = (list:Rows,key:'product'|'customer'|'region') => group(list,key).sort((x,y)=>sum(y.records,'sales')-sum(x.records,'sales'));
  const totalCost = (r:Rows) => sum(r,'sales')-profit(r);
  const chartSales = () => compare('line','최근 6개월 매출과 목표','억원',last6,['매출',total('sales')],['목표',total('salesTarget')]);
  const chartProfit = () => compare('column','사업부 영업이익','억원',groups,['영업이익',profit]);
  const levelNet = () => chart('bar','과제별 첫해 순효과','억원',portfolio.map(x=>x.r.project),s('순효과',portfolio.map(x=>x.net)));
  const effect = () => chart('column','연간 편익과 일회성 비용','억원',portfolio.map(x=>x.r.project),s('예상 편익',portfolio.map(x=>x.benefit)),s('소요액',portfolio.map(x=>x.r.cost)));
  const projectChart = () => chart('bar','과제별 계획·실제 진척','%',m.map(r=>r.project),s('계획',m.map(plan)),s('실제',m.map(r=>progress([r]))));
  const standard = [
    k('당월 매출',a(sales),'목표 '+a(target)),k('목표 달성률',p(attainment(m)),'실적 ÷ 목표'),
    k('영업이익',a(profit(m)),'영업비용 차감 후'),k('영업이익률',p(margin(m)),'전월 차 '+signed(delta(margin(m),margin(pm)),'%p')),
  ];
  const salesTable = t(['사업부','실적','목표','차이','달성률'],m.map(r=>[r.division,a(r.sales),a(r.salesTarget),signed(r.sales-r.salesTarget,'억'),p(attainment([r]))]));
  const qualityTable = t(['사업부','생산수량','불량품','불량률','전월 차'],m.map(r=>[r.division,count(r.units),count(defects(r)),p(yieldLoss([r])),signed(delta(yieldLoss([r]),yieldLoss(pm.filter(x=>x.division===r.division))),'%p')]));
  const coreMetrics:[string,Metric][] = [['매출 달성',attainment],['생산 달성',ratio('units','unitsTarget')],['납기 준수',delivery],['불량률',yieldLoss]];
  const rollingPeriods:[string,Rows][] = [['직전 12개월',prior12],['최근 12개월',this12],['최근 3개월',latest3],['당월',m]];
  const incomeAccounts:[string,(r:Rows)=>number][] = [['매출',total('sales')],['영업비용',totalCost],['영업이익',profit]];
  const out:ReportSlide[] = [];
  const add = (section:string,title:string,summary:string,kpis:ReportSlide['kpis'],charts:ReportChart[],table:ReportSlide['table'],
    facts:string[],hypothesis:string,action:string,conclusion:string,purpose:string,period = currentMonth) => {
    const source = sourceLabel+' · 월별실적 | 기준 '+period;
    const notes = [purpose,summary,...facts,'검증할 가정은 다음과 같습니다. '+hypothesis,'회의에서 제안할 조치입니다. '+action,conclusion].join(' ');
    out.push({section,title,summary,kpis,charts,table,facts,hypothesis,action,conclusion,source,notes,purpose});
  };

  add('경영실적 종합','매출 목표 달성률 '+p(attainment(m))+', 영업이익률 '+p(margin(m)),
    '당월 매출은 '+a(sales)+'이며, '+bottom.division+'의 목표 대비 차이는 '+signed(bottom.sales-bottom.salesTarget,'억')+'입니다.',standard,[chartSales(),chartProfit()],salesTable,
    ['전년 동월 매출 대비 '+signed(change(sales,sum(py,'sales')),'%')+'입니다.','당월 영업비용은 '+a(totalCost(m))+'입니다.'],
    '매출 차이에는 단가와 출하량이 함께 작용할 수 있습니다.',bottom.division+'의 목표 산정표와 출하 마감을 영업팀이 대조합니다.',
    '경영회의에서 '+bottom.division+'의 차이 원인과 다음 주문 일정을 확인합니다.','전사 실적을 요약하고 상세 검토할 사업부를 선정합니다.');

  add('핵심 KPI','생산 달성률 '+p(ratio('units','unitsTarget')(m))+', 납기 준수율 '+p(delivery(m)),
    '매출·생산·납기·품질의 분자와 분모를 전사 기준으로 합산했습니다.',
    [standard[1],k('생산 달성률',p(ratio('units','unitsTarget')(m)),'생산량 ÷ 계획'),k('납기 준수율',p(delivery(m)),count(sum(m,'orders'),'건')+' 도래'),k('불량률',p(yieldLoss(m)),count(bad(m))+' 불량')],
    [compare('column','사업부별 목표 달성률','%',groups,['매출',attainment],['생산',ratio('units','unitsTarget')]),compare('line','납기 준수율 추이','%',last6,['납기 준수율',delivery])],
    t(['지표','전년 동월','전월','당월','전월 차'],coreMetrics.map(([name,metric])=>[name,p(metric(py)),p(metric(pm)),p(metric(m)),signed(delta(metric(m),metric(pm)),'%p')])),
    ['납기 지연은 '+count(sum(m,'orders')-sum(m,'onTime'),'건')+'입니다.','생산량은 목표와 '+signed(units-sum(m,'unitsTarget'),'개')+' 차이가 납니다.'],
    '납기 지연은 재공품과 출하 대기에서 발생할 수 있습니다.','생산·물류 담당이 지연 주문을 공정별로 분류합니다.',
    '다음 마감에서 지연 주문 수와 불량률을 함께 추적합니다.','서로 다른 단위의 지표를 동일한 마감 기준으로 비교합니다.');

  add('목표 대비 실적','당월 매출 목표 대비 '+signed(salesGap,'억'),
    bottom.division+'의 실적은 목표 대비 '+signed(bottom.sales-bottom.salesTarget,'억')+'입니다.',
    [standard[0],k('당월 목표',a(target),'승인 계획'),k('목표 차이',signed(salesGap,'억'),'실적 − 목표'),standard[1]],
    [compare('column','사업부 실적과 목표','억원',groups,['실적',total('sales')],['목표',total('salesTarget')]),compare('bar','목표 차이 기여액','억원',groups,['차이',r=>sum(r,'sales')-sum(r,'salesTarget')])],salesTable,
    ['목표에 도달한 사업부는 '+m.filter(r=>r.sales>=r.salesTarget).length+'곳입니다.','월 목표 합계는 '+a(target)+'입니다.'],
    '인도 예정일 변경이 개별 사업부의 목표 차이에 영향을 줄 수 있습니다.','목표 미달 사업부는 예정 주문과 확정 주문을 나눠 확인합니다.',
    '목표와의 차이를 사업부별 주문 단위로 설명할 수 있도록 준비합니다.','목표 차이가 발생한 위치를 금액 기준으로 찾습니다.');

  add('기간별 추세','최근 12개월 매출은 직전 12개월보다 '+signed(change(sum(this12,'sales'),sum(prior12,'sales')),'%'),
    '월·달력분기·연속 12개월로 집계해 단기 변화와 연간 규모를 함께 봅니다.',
    [k('최근 12개월',a(sum(this12,'sales')),'직전 '+a(sum(prior12,'sales'))),k('12개월 이익',a(profit(this12)),'영업이익 합계'),k('최근 3개월',a(sum(latest3,'sales')),'비교 '+a(sum(before3,'sales'))),k('당월 매출',a(sales),currentMonth)],
    [chartSales(),compare('column','달력분기별 매출','억원',quarterly,['매출',total('sales')])],
    t(['기간','월 수','매출','영업이익','이익률'],rollingPeriods.map(([name,r])=>[name,String(group(r,'month').length),a(sum(r,'sales')),a(profit(r)),p(margin(r))])),
    ['최근 12개월 이익률은 '+p(margin(this12))+'입니다.','분기 차트의 괄호는 각 분기에 포함된 월 수입니다.'],
    '특정 월의 매출 집중은 고객 결산이나 납품 일정에 영향을 받을 수 있습니다.','영업기획이 월별 수주·인식 시점을 대조합니다.',
    '부분 분기에 대해서는 같은 월 수의 실적을 확보한 뒤 비교합니다.','기간의 길이와 집계 범위를 확인한 뒤 추세를 설명합니다.',months[0].name+'∼'+currentMonth);

  add('전월·전년 비교','매출은 전월 대비 '+signed(change(sales,sum(pm,'sales')),'%')+', 전년 대비 '+signed(change(sales,sum(py,'sales')),'%'),
    '전월과 전년 동월을 나눠 단기 변화와 계절 반복을 함께 확인합니다.',
    [k('전월 대비',signed(change(sales,sum(pm,'sales')),'%'),previous.name),k('전년 대비',signed(change(sales,sum(py,'sales')),'%'),lastYear.name),k('월 매출 차',signed(sales-sum(pm,'sales'),'억'),'당월 − 전월'),k('연 매출 차',signed(sales-sum(py,'sales'),'억'),'당월 − 전년 동월')],
    [compare('column','세 기준월 실적','억원',[lastYear,previous,current],['매출',total('sales')],['이익',profit]),chart('bar','전년 동월 매출 차이','억원',currentNames,s('차이',m.map(r=>r.sales-sum(py.filter(v=>v.division===r.division),'sales'))))],
    t(['지표','전년 동월','전월','당월','전월 차'],[['매출',a(sum(py,'sales')),a(sum(pm,'sales')),a(sales),signed(sales-sum(pm,'sales'),'억')],['영업이익',a(profit(py)),a(profit(pm)),a(profit(m)),signed(profit(m)-profit(pm),'억')],['이익률',p(margin(py)),p(margin(pm)),p(margin(m)),signed(delta(margin(m),margin(pm)),'%p')]]),
    ['전년 동월 이익은 '+a(profit(py))+'입니다.','당월 이익률의 전년 차이는 '+signed(delta(margin(m),margin(py)),'%p')+'입니다.'],
    '달력상 영업일 수가 다르면 월간 실적 차이가 커질 수 있습니다.','일별 매출과 영업일 수로 보정한 후 변동 요인을 재검토합니다.',
    '월간 변동과 연간 변동을 같은 기준으로 분해합니다.','비교 기준 선택에 따라 성과 해석이 달라지는지 확인합니다.');

  add('사업부 성과',top.division+' 사업부의 매출 비중 '+p(pct(top.sales,sales)),
    '사업부별 매출 규모와 이익 기여를 따로 비교합니다.',
    [k('매출 1위',top.division,a(top.sales)),k('1위 구성비',p(pct(top.sales,sales)),'전사 매출 기준'),k('사업부 수',count(m.length,'곳'),'당월 기준'),k('전사 이익률',p(margin(m)),'매출 가중 기준')],
    [compare('bar','사업부별 매출','억원',groups,['매출',total('sales')]),compare('column','사업부별 이익률','%',groups,['이익률',margin])],
    t(['사업부','매출','구성비','영업이익','이익률'],divRank.map(r=>[r.division,a(r.sales),p(pct(r.sales,sales)),a(profit([r])),p(margin([r]))])),
    ['최대·최소 사업부 매출 차이는 '+a(top.sales-divRank.at(-1)!.sales)+'입니다.','전사 영업이익은 '+a(profit(m))+'입니다.'],
    '사업부별 원가 구조와 고객 구성이 마진 격차에 영향을 줄 수 있습니다.','사업부장이 거래별 공헌이익과 가격 정책을 확인합니다.',
    '인력·영업 자원 배분에는 매출 규모와 영업이익을 함께 반영합니다.','운영 책임 단위별 수익 규모와 성과 차이를 확인합니다.');

  const segments = (['product','customer','region'] as const).map(key=>groupsFor(m,key));
  add('제품·고객·지역',segments[0][0].name+' 제품군의 당월 매출이 '+a(sum(segments[0][0].records,'sales')),
    '동일 매출을 제품·고객·지역 세 방향으로 재집계했습니다. 세 분류의 금액은 서로 더할 수 없습니다.',
    [k('최대 제품군',segments[0][0].name,'매출 기준'),k('최대 고객군',segments[1][0].name,'매출 기준'),k('최대 지역',segments[2][0].name,'매출 기준'),k('최대 고객 비중',p(pct(sum(segments[1][0].records,'sales'),sales)),'전사 매출 대비')],
    [compare('bar','제품군 매출','억원',segments[0],['매출',total('sales')]),compare('column','지역별 매출','억원',segments[2],['매출',total('sales')])],
    t(['고객군','매출','구성비','이익률'],segments[1].map(g=>[g.name,a(sum(g.records,'sales')),p(pct(sum(g.records,'sales'),sales)),p(margin(g.records))])),
    ['당월 제품군은 '+segments[0].length+'개입니다.','가장 큰 지역은 매출의 '+p(pct(sum(segments[2][0].records,'sales'),sales))+'입니다.'],
    '고객 집중이 계약 갱신 시점에 실적 변동을 키울 수 있습니다.','최대 고객군의 주문 만기와 제품별 대체 수요를 검토합니다.',
    '고객·지역 구성비를 주문 전망과 함께 영업 계획에 반영합니다.','제품·고객·지역 구성별 매출 집중도를 점검합니다.');

  add('매출 및 수익성','영업이익 '+a(profit(m))+', 전월 이익률 차이 '+signed(delta(margin(m),margin(pm)),'%p'),
    '매출에서 재료비·인건비·기타 영업비용을 차감해 영업이익을 산출했습니다.',standard,
    [compare('line','영업이익과 영업비용','억원',last6,['영업이익',profit],['영업비용',totalCost]),compare('column','사업부 수익성','%',groups,['이익률',margin])],
    t(['손익 항목','전월','당월','차이'],incomeAccounts.map(([name,metric])=>[name,a(metric(pm)),a(metric(m)),signed(metric(m)-metric(pm),'억')])),
    ['매출 변동액은 '+signed(sales-sum(pm,'sales'),'억')+'입니다.','영업비용 변동액은 '+signed(totalCost(m)-totalCost(pm),'억')+'입니다.'],
    '재료 단가나 제품 구성이 손익에 영향을 줄 수 있습니다.','재경팀이 매출 변동분과 각 비용 변동분을 결산 장부에 대조합니다.',
    '영업이익의 변동을 매출과 비용 항목별로 설명합니다.','매출 변동이 영업이익으로 이어지는 정도를 평가합니다.');

  const costs = costKeys.map(([label,key])=>({label,key,v:sum(m,key)})).sort((x,y)=>y.v-x.v);
  add('원가·비용 구조','최대 비용 항목인 '+costs[0].label+'의 비중 '+p(pct(costs[0].v,totalCost(m))),
    '당월 비용 '+a(totalCost(m))+' 중 금액이 큰 항목부터 검토합니다.',
    [k('영업비용',a(totalCost(m)),'매출 대비 '+p(pct(totalCost(m),sales))),...costs.map(x=>k(x.label,a(x.v),'비용 중 '+p(pct(x.v,totalCost(m)))))],
    [chart('doughnut','당월 비용 구성','억원',costs.map(x=>x.label),s('금액',costs.map(x=>x.v))),compare('stack','비용 구성 변화','억원',last6,...costKeys.map(([label,key])=>[label,total(key)] as [string,Metric]))],
    t(['항목','전월','당월','차이','비중'],costs.map(x=>[x.label,a(sum(pm,x.key)),a(x.v),signed(x.v-sum(pm,x.key),'억'),p(pct(x.v,totalCost(m)))])),
    ['당월 최대 항목은 '+costs[0].label+'입니다.','매출 대비 비용률은 '+p(pct(totalCost(m),sales))+'입니다.'],
    '비용 증감은 투입량과 단가 변화가 결합된 결과일 수 있습니다.',costs[0].label+'의 수량·단가별 내역을 구매·재경팀이 점검합니다.',
    '가장 큰 비용 항목의 월별 변동 근거를 다음 결산에 첨부합니다.','비용 절감 검토를 시작할 계정을 고릅니다.');

  add('예산·투자 집행','당월 투자 예산 집행률 '+p(invest(m))+', 잔액 '+a(budget-spent),
    '당월과 최근 12개월의 투자 집행을 승인 한도에 대조했습니다.',
    [k('승인 예산',a(budget),'당월 한도'),k('집행액',a(spent),'당월 지출'),k('예산 잔액',a(budget-spent),'예산 − 집행'),k('누적 집행률',p(invest(this12)),'최근 12개월')],
    [compare('column','사업부 예산·집행','억원',groups,['예산',total('budget')],['집행',total('spend')]),compare('line','월별 투자 집행률','%',last6,['집행률',invest])],
    t(['사업부','예산','집행','잔액','집행률'],m.map(r=>[r.division,a(r.budget),a(r.spend),a(r.budget-r.spend),p(invest([r]))])),
    ['당월 예산 초과 사업부는 '+m.filter(r=>r.spend>r.budget).length+'곳입니다.','최근 12개월 집행액은 '+a(sum(this12,'spend'))+'입니다.'],
    '투자 인도·검수 시점 변경은 월별 예산 차이를 만들 수 있습니다.','투자 담당자가 초과 집행의 승인·검수 일자를 확인합니다.',
    '차기 집행안에는 월별 잔액과 개별 사업부 초과 사유를 명시합니다.','운영 손익과 구분하여 투자 집행의 통제 상태를 확인합니다.');

  add('생산·생산성','생산 '+count(units)+', 직접 작업 '+fmt(productive(m),'개/인시'),
    '계획 수량 대비 생산량과 직접 작업시간당 산출량을 비교했습니다.',
    [k('생산량',count(units),'전월 '+count(sum(pm,'units'))),k('계획 달성률',p(ratio('units','unitsTarget')(m)),'목표 '+count(sum(m,'unitsTarget'))),k('작업시간',count(sum(m,'workHours'),'인시'),'직접 투입'),k('생산성',fmt(productive(m),'개/인시'),'생산량 ÷ 작업시간')],
    [compare('column','사업부 생산과 계획','개',groups,['생산',total('units')],['계획',total('unitsTarget')]),compare('line','작업시간당 생산량','개/인시',last6,['생산성',productive])],
    t(['사업부','생산량','목표','달성률','개/인시'],m.map(r=>[r.division,count(r.units),count(r.unitsTarget),p(ratio('units','unitsTarget')([r])),fmt(productive([r]))])),
    ['생산량 전월 차이는 '+signed(units-sum(pm,'units'),'개')+'입니다.','작업시간은 전년 동월 '+count(sum(py,'workHours'),'인시')+'였습니다.'],
    '품목별 난이도 차이는 단순 수량 생산성에 영향을 줍니다.','제조팀이 표준 공수와 실제 인시를 품목별로 대조합니다.',
    '생산 목표와 직접 작업시간을 함께 조정할 사업부를 정합니다.','생산 미달과 투입시간 변화를 분리해 검토합니다.');

  add('설비 가동','계획시간 중 '+p(utilization(m))+'를 가동, 비가동 '+count(sum(m,'scheduled')-sum(m,'running'),'시간'),
    '설비별 예정 시간의 합계로 나누어 전사 가동률을 계산했습니다.',
    [k('계획시간',count(sum(m,'scheduled'),'시간'),'예정 설비시간'),k('실가동',count(sum(m,'running'),'시간'),'가동 기록'),k('가동률',p(utilization(m)),'전월 '+p(utilization(pm))),k('비가동',count(sum(m,'scheduled')-sum(m,'running'),'시간'),'계획 − 가동')],
    [compare('stack','사업부 가동·비가동','시간',groups,['가동',total('running')],['비가동',r=>sum(r,'scheduled')-sum(r,'running')]),compare('line','가동률 추이','%',last6,['가동률',utilization])],
    t(['사업부','계획시간','가동시간','비가동','가동률'],m.map(r=>[r.division,count(r.scheduled,'h'),count(r.running,'h'),count(r.scheduled-r.running,'h'),p(utilization([r]))])),
    ['전월 가동률 차이는 '+signed(delta(utilization(m),utilization(pm)),'%p')+'입니다.','생산실적은 '+count(units)+'입니다.'],
    '비가동에는 준비 교체와 계획 정비가 포함될 수 있습니다.','설비팀이 정지 시간 기록을 사유별로 나눠 확인합니다.',
    '회복 가능한 비가동 시간을 확인한 뒤 설비 개선안을 확정합니다.','계획 설비시간 중 손실 규모를 확인합니다.');

  add('품질·불량률','당월 불량품 '+count(bad(m))+', 전수 생산 대비 '+p(yieldLoss(m)),
    '완성품에 대표 불량 유형을 하나씩 부여해 불량품 수를 집계했습니다.',
    [k('검사 대상',count(units),'완성품 전수'),k('불량품',count(bad(m)),'대표 유형 합계'),k('불량률',p(yieldLoss(m)),'전월 '+p(yieldLoss(pm))),k('최다 유형',titleBad,count(major.value))],
    [compare('line','월별 불량률','%',last6,['불량률',yieldLoss]),compare('bar','사업부 불량률','%',groups,['불량률',yieldLoss])],qualityTable,
    ['전월 불량률 대비 '+signed(delta(yieldLoss(m),yieldLoss(pm)),'%p')+'입니다.','가장 많은 불량 유형의 건수는 '+count(major.value)+'입니다.'],
    '생산량·제품 구성 변화로 전사 불량률이 달라질 수 있습니다.','품질팀이 고불량 사업부의 검사 기준과 표본 구성을 확인합니다.',
    '사업부 불량률과 대표 유형을 함께 보고 검증 대상을 좁힙니다.','불량률 변화가 어느 사업부에서 발생했는지 확인합니다.');

  let cumulative = 0;
  const pareto = ranked.map(item=>({...item,share:pct(item.value,bad(m)),cum:pct(cumulative+=item.value,bad(m))}));
  add('파레토 분석','상위 두 불량 유형이 전체의 '+p(pct(ranked[0].value+ranked[1].value,bad(m)))+'를 차지',
    '발생 수로 정렬한 유형의 개별 건수와 누적 비중을 같이 읽습니다.',
    [k('불량품',count(bad(m)),'당월 전사'),k('1위 유형',titleBad,count(major.value)),k('1위 비중',p(pareto[0].share),'전체 불량 기준'),k('2위까지 누적',p(pareto[1].cum),'상위 두 유형')],
    [chart('bar','유형별 불량품 수','개',pareto.map(v=>v.label),s('불량품',pareto.map(v=>v.value))),chart('line','동일 순위 누적 점유율','%',pareto.map(v=>v.label),s('누적',pareto.map(v=>v.cum)))],
    t(['유형','건수','구성비','누적 비중'],pareto.map(v=>[v.label,count(v.value),p(v.share),p(v.cum)])),
    ['최근 3개월 최다 유형은 '+(newBad ? cc[0].label : '해당 없음')+'입니다.','당월 1위 비중은 '+p(pareto[0].share)+'입니다.'],
    '다빈도 유형이 손실 금액 기준으로도 1위인지는 추가 자료가 필요합니다.','상위 두 유형의 재작업·폐기 단가를 품질팀이 수집합니다.',
    '건수 순위에 손실 비용과 재발 빈도를 더해 대응 순서를 결정합니다.','최소한의 유형으로 포괄할 수 있는 불량 범위를 찾습니다.');

  add('원인 검증',titleBad+' 유형 '+count(major.value)+', 사업부별 발생 위치 확인',
    '최다 유형의 위치를 특정하고 실제 원인을 확인할 관찰 항목을 제시합니다.',
    [k('집중 유형',titleBad,'당월 건수 순위'),k('유형 건수',count(major.value),'전월 '+count(sum(pm,major.key))),k('유형 점유율',p(pct(major.value,bad(m))),'당월 전체 불량'),k('최대 불량률',p(yieldLoss([bestRate])),bestRate.division)],
    [compare('bar',major.label+' 유형의 사업부 분포','개',groups,[major.label,total(major.key)]),compare('line',major.label+' 발생 추이','개',last6,[major.label,total(major.key)])],
    t(['사업부',major.label+' 건수','사업부 내 비중','검증 자료'],m.map(r=>[r.division,count(r[major.key]),p(pct(r[major.key],defects(r))),'설비·LOT 기록'])),
    ['가장 높은 사업부 불량률은 '+p(yieldLoss([bestRate]))+'입니다.','유형 건수의 전월 차이는 '+signed(major.value-sum(pm,major.key),'개')+'입니다.'],
    '설비 조건, 자재 LOT 또는 검사 기준 변경이 원인 후보입니다.','동일 제품·교대의 정상 LOT와 불량 LOT에서 작업조건을 비교합니다.',
    '원인 확정은 비교 기록과 재현 결과를 확보한 후에 판단합니다.','현상과 원인 가설을 구분하고 검증할 증거를 지정합니다.');

  const checks = [
    {name:'매출 미달',test:(r:ReportRow)=>r.sales<r.salesTarget},
    {name:'예산 초과',test:(r:ReportRow)=>r.spend>r.budget},
    {name:'진척 지연',test:(r:ReportRow)=>r.done<r.planned},
  ];
  const risks = checks.map(check => ({...check,now:m.filter(check.test).length,three:latest3.filter(check.test).length}));
  const exposure = risks.reduce((v,x)=>v+x.now,0);
  add('리스크 및 이슈','매출·예산·일정 점검에서 당월 '+count(exposure,'건')+'이 기준 이탈',
    '사업부와 점검 항목의 조합을 한 건으로 집계했습니다. 한 사업부에 여러 이슈가 있을 수 있습니다.',
    [k('당월 이슈',count(exposure,'건'),'사업부 × 항목'),...risks.map(x=>k(x.name,count(x.now,'곳'),'최근 3개월 '+count(x.three,'건')))],
    [chart('column','당월 이슈 사업부 수','곳',risks.map(x=>x.name),s('사업부',risks.map(x=>x.now))),chart('bar','최근 3개월 발생 횟수','건',risks.map(x=>x.name),s('월·사업부',risks.map(x=>x.three)))],
    t(['사업부',...risks.map(x=>x.name),'이슈 수'],m.map(r=>[r.division,...risks.map(x=>x.test(r)?'이탈':'충족'),count(risks.filter(x=>x.test(r)).length,'건')])),
    ['한 가지 이상 이슈가 있는 사업부는 '+m.filter(r=>risks.some(x=>x.test(r))).length+'곳입니다.','이슈 발생 수에는 영향 금액 가중치를 적용하지 않았습니다.'],
    '여러 지표의 동시 이탈에 공통 원인이 있을 수 있습니다.','담당 조직은 반복 발생 항목의 노출액과 남은 완화조치를 확인합니다.',
    '발생 빈도와 별도로 실제 손실 가능 금액을 검토해 대응 수준을 정합니다.','설정한 경보 기준을 여러 사업부에 일관되게 적용합니다.');

  const netRequests = (r:Rows) => sum(r,'requests')-sum(r,'closed');
  add('업무 프로세스','당월 요청 '+count(sum(m,'requests'),'건')+' 접수, '+count(sum(m,'closed'),'건')+' 처리',
    '기존 이월분까지 포함한 처리 실적과 완료 건의 평균 소요일을 함께 봅니다.',
    [k('신규 접수',count(sum(m,'requests'),'건'),'당월 유입'),k('처리 완료',count(sum(m,'closed'),'건'),'이월분 포함'),k('요청 순증',signed(netRequests(m),'건'),'접수 − 처리'),k('처리 소요일',fmt(lead(m),'일'),'완료 건 가중평균')],
    [compare('column','월별 유입·처리','건',last6,['접수',total('requests')],['처리',total('closed')]),compare('bar','사업부 평균 소요일','일',groups,['소요일',lead])],
    t(['사업부','접수','처리','순증','소요일'],m.map(r=>[r.division,count(r.requests,'건'),count(r.closed,'건'),signed(r.requests-r.closed,'건'),fmt(lead([r]),'일')])),
    ['최근 3개월 요청 순증은 '+signed(netRequests(latest3),'건')+'입니다.','정시 납품률은 같은 기간 '+p(delivery(latest3))+'입니다.'],
    '승인 대기와 담당자 부하가 처리 기간에 영향을 줄 수 있습니다.','업무 접수부터 처리 완료까지 상태별 체류시간을 수집합니다.',
    '기초 미결량을 확보하면 월말 미결 재고까지 관리할 수 있습니다.','접수·처리의 흐름에서 이월 업무가 쌓일 가능성을 살핍니다.');

  const projectNames = m.map(r=>r.project), totalSteps = sum(m,'steps'), doneSteps = sum(m,'done'), plannedSteps = sum(m,'planned');
  add('프로젝트 진척','검수 완료 '+count(doneSteps,'단계')+', 계획보다 낮은 과제 '+count(delayed,'건'),
    '단계 수를 합산한 진척률과 과제별 목표 진척률을 비교했습니다.',
    [k('전체 단계',count(totalSteps,'개'),'월말 스냅숏'),k('완료 단계',count(doneSteps,'개'),'누적 검수'),k('종합 진척',p(progress(m)),'계획 '+p(pct(plannedSteps,totalSteps))),k('지연 과제',count(delayed,'개'),'완료 < 계획')],
    [projectChart(),chart('column','과제별 남은 단계','단계',projectNames,s('잔여',m.map(r=>r.steps-r.done)))],
    t(['과제','책임 조직','완료/전체','계획 진척','실제 진척'],m.map(r=>[r.project,r.owner,r.done+'/'+r.steps,p(plan(r)),p(progress([r]))])),
    ['전사 계획 단계는 '+count(plannedSteps,'개')+'입니다.','아직 검수되지 않은 단계는 '+count(totalSteps-doneSteps,'개')+'입니다.'],
    '단계별 작업량이 다르면 단계 수와 공수 진척률이 다를 수 있습니다.','과제 담당이 미검수 단계의 완료 조건과 남은 공수를 확인합니다.',
    '지연 과제의 재검수 일정을 책임 조직과 합의합니다.','과제별 단계 검수와 계획 대비 지연을 확인합니다.');

  add('개선 전략','예상 첫해 순효과 1위는 '+best.r.project+' ('+a(best.net)+')',
    '최근 불량 발생량에 사업부별 감축 가정을 적용해 개선안의 규모를 비교했습니다.',
    [k('비교 과제',count(portfolio.length,'개'),'사업부별 대표 과제'),k('최근 불량',count(newBad),'최근 3개월'),k('연간 감축 추정',count(portfolio.reduce((v,x)=>v+x.avoided,0)),'현 물량 유지 가정'),k('예상 편익',a(benefit),'연간 회피비용')],
    [effect(),chart('bar','과제별 연간 감축 수량','개',projectNames,s('추정 수량',portfolio.map(x=>x.avoided)))],
    t(['과제','책임 조직','감축 가정','연간 감축','예상 편익'],portfolio.map(x=>[x.r.project,x.r.owner,p(x.r.reduction),count(x.avoided),a(x.benefit)])),
    ['추정 기준은 최근 3개월 불량품 수입니다.','일회성 개선 소요액 합계는 '+a(investment)+'입니다.'],
    '생산량·불량 믹스와 건당 회피비용이 향후 1년에도 유지된다고 가정합니다.',
    best.r.project+'의 담당 조직에서 시범 적용 범위와 단가 근거를 검증합니다.',
    '감축률과 회피비용을 실측한 후 투자 판단에 반영합니다.','품질 개선 후보를 연간 감축 수량과 회피비용으로 비교합니다.');

  const priority = [...portfolio].sort((x,y)=>y.net-x.net);
  add('개선 우선순위','첫해 순효과 기준 우선 검토 과제는 '+best.r.project,
    '회피 가능한 연간 비용에서 일회성 개선 소요액을 뺀 값으로 정렬했습니다.',
    [k('검토 1순위',best.r.project,best.r.owner),k('1순위 순효과',a(best.net),'편익 − 소요액'),k('예상 회수기간',fmt(best.payback,'개월'),'1순위 기준'),k('양의 순효과',count(portfolio.filter(x=>x.net>0).length,'개'),'비교 과제 중')],
    [levelNet(),chart('bar','과제별 추정 회수기간','개월',projectNames,s('회수기간',portfolio.map(x=>x.payback)))],
    t(['순위·과제','소요액','순효과','회수기간'],priority.map((x,i)=>[(i+1)+'. '+x.r.project,a(x.r.cost),a(x.net),fmt(x.payback,'개월')])),
    ['1순위 개선 소요액은 '+a(best.r.cost)+'입니다.','가장 낮은 순효과는 '+a(priority.at(-1)!.net)+'입니다.'],
    '순효과 순위는 감축률과 회피비용 추정 오차에 따라 바뀔 수 있습니다.',
    '재경팀이 우선 후보의 회피비용 산정 근거와 집행 가능 예산을 검토합니다.',
    best.net>0 ? '우선 후보를 시범 검증하고 차순위 안의 보완 조건을 기록합니다.' : '모든 후보의 첫해 순효과가 0 이하이므로 조건을 재검토합니다.',
    '검토 순서를 경제적 가정에 따라 투명하게 정합니다.');

  const periods = [{name:'직전 3개월',records:before3},{name:'최근 3개월',records:latest3}];
  add('개선 전·후 비교','최근 3개월 불량률이 직전 구간보다 '+signed(delta(yieldLoss(latest3),yieldLoss(before3)),'%p')+' 변화',
    '동일 길이 두 구간의 실적 차이입니다. 과제 효과를 판별하려면 별도의 비교군이 필요합니다.',
    [k('직전 불량률',p(yieldLoss(before3)),beforeLabel),k('최근 불량률',p(yieldLoss(latest3)),latestLabel),k('불량품 차이',signed(newBad-oldBad,'개'),'각 구간 합계'),k('생산성 변화',signed(delta(productive(latest3),productive(before3)),'개/인시'),'가중평균 차')],
    [compare('column','두 구간의 불량률','%',periods,['불량률',yieldLoss]),compare('column','두 구간의 생산성','개/인시',periods,['생산성',productive])],
    t(['비교 지표','직전 3개월','최근 3개월','차이'],[['생산수량',count(sum(before3,'units')),count(sum(latest3,'units')),signed(sum(latest3,'units')-sum(before3,'units'),'개')],['불량품',count(oldBad),count(newBad),signed(newBad-oldBad,'개')],['가동률',p(utilization(before3)),p(utilization(latest3)),signed(delta(utilization(latest3),utilization(before3)),'%p')]]),
    ['직전 구간은 '+beforeLabel+'입니다.','최근 구간 생산량은 '+count(sum(latest3,'units'))+'입니다.'],
    '제품 믹스나 설비 가동시간 차이가 구간 비교를 왜곡할 수 있습니다.',
    '제품·설비별 동일 조건 비교군과 과제 적용일을 확보합니다.',
    '관측된 변화와 과제 귀속 효과를 구분해 성과를 보고합니다.','현장 개선 전후 비교의 기준선과 측정 한계를 설명합니다.',months.at(-6)!.name+'∼'+currentMonth);

  add('비용 대비 효과','예상 연간 편익 '+a(benefit)+', 첫해 순효과 '+a(net),
    '사업부별 회피비용을 합산하고 일회성 개선 소요액을 차감한 조건부 추정입니다.',
    [k('연간 편익',a(benefit),'최근 3개월 연율화'),k('투입 소요액',a(investment),'일회성 가정'),k('순효과',a(net),'1년 기준'),k('편익비',fmt(divide(benefit,investment),'배'),'편익 ÷ 소요액')],
    [effect(),levelNet()],
    t(['과제','감축률','건당 비용','연간 편익','첫해 순효과'],portfolio.map(x=>[x.r.project,p(x.r.reduction),fmt(x.r.unitLoss,'만원'),a(x.benefit),a(x.net)])),
    ['종합 회수기간은 '+fmt(divide(investment*12,benefit),'개월')+'입니다.','기초 불량은 최근 3개월 '+count(newBad)+'입니다.'],
    '재작업·폐기 비용이 불량 감소량에 비례해 절감된다고 가정합니다.',
    '재경팀과 품질팀이 중복 편익을 제거하고 회피 가능한 단가를 승인합니다.',
    '실현 이익은 적용 후 결산으로 측정하고 예상 편익과 차이를 기록합니다.','의사결정자가 투입액 대비 편익과 회수기간을 검토합니다.');

  const unfinished = portfolio.filter(x=>!x.r.steps || x.r.done<x.r.steps);
  const soon = unfinished.filter(x=>x.end >= monthNo && x.end <= monthNo+3).length;
  const dates = Array.from({length:4},(_,i)=>monthNo+i);
  function scheduleCell(r:ReportRow, start:number,end:number):string {
    const first = monthIndex(r.start), last = first+r.duration-1;
    const today = start<=monthNo && monthNo<=end;
    if (r.steps > 0 && r.done === r.steps) return today ? '완료' : '—';
    if (last<monthNo && today) return '기한 경과';
    if (first>end || last<start) return '—';
    if (last>=start && last<=end) return '종료 예정';
    if (start>monthNo) return '예정';
    return first<=monthNo ? '진행' : '예정';
  }
  add('실행 일정','향후 4개월 내 종료 예정 '+count(soon,'개')+', 현재 진척 지연 '+count(delayed,'개'),
    '월별 일정표에 착수월과 계획 기간을 반영하고, 완료 실적은 기준월 검수 값으로 표시합니다.',
    [k('계획 과제',count(m.length,'개'),'사업부 대표 과제'),k('종료월 도래',count(soon,'개'),'당월~3개월 후'),k('지연 과제',count(delayed,'개'),'검수 기준'),k('미완료 단계',count(totalSteps-doneSteps,'개'),'전체 − 완료')],
    [chart('bar','과제별 계획 기간','개월',projectNames,s('기간',m.map(r=>r.duration))),projectChart()],
    t(['과제',...dates.map(n=>monthName(n).slice(2))],m.map(r=>[r.project,...dates.map(n=>scheduleCell(r,n,n))])),
    ['표시 첫 달은 '+currentMonth+'입니다.','각 과제의 종료월은 착수월에 계획 기간에서 1을 뺀 개월 수를 더합니다.'],
    '예정된 검수 인력이 투입된다는 전제의 일정입니다.','책임 조직이 다음 종료월 이전에 검수 자료와 승인자를 지정합니다.',
    '일정표의 계획 종료와 실제 완료 검수를 별도로 기록합니다.','월 단위 실행계획에서 종료일과 빠진 선행과제를 찾습니다.');

  const qStart = monthNo-monthNo%3, q = Array.from({length:4},(_,i)=>qStart+i*3);
  const qEnd = q.map(start=>unfinished.filter(x=>x.end>=Math.max(start,monthNo) && x.end<start+3).length);
  const nextEnd = unfinished.filter(x=>x.end>=monthNo).sort((x,y)=>x.end-y.end)[0];
  add('분기별 로드맵','4개 분기 계획에 종료 이정표 '+count(qEnd.reduce((v,x)=>v+x,0),'개')+' 포함',
    '사업부별 개선 계획을 분기 단위로 묶어 검수 시점과 자원 수요를 확인합니다.',
    [k('계획 범위','4개 분기',quarterName(qStart)+'부터'),k('다음 종료월',nextEnd?monthName(nextEnd.end):'해당 없음','기준월 이후 계획'),k('계획 소요액',a(investment),'과제별 일회성 합'),k('책임 조직',count(new Set(m.map(r=>r.owner)).size,'곳'),'중복 제외')],
    [chart('column','분기별 종료 이정표','개',q.map(quarterName),s('종료 과제',qEnd)),chart('bar','과제별 계획 투입액','억원',projectNames,s('소요액',m.map(r=>r.cost)))],
    t(['과제',...q.map(quarterName)],m.map(r=>[r.project,...q.map(start=>scheduleCell(r,start,start+2))])),
    ['다음 종료 예정 과제는 '+(nextEnd?.r.project ?? '해당 없음')+'입니다.','기준월 현재 완료 검수를 마친 과제는 '+count(m.length-unfinished.length,'개')+'입니다.'],
    '과제 간 의존성과 인력 중복은 입력 데이터만으로 확인할 수 없습니다.',
    '분기 계획 회의에서 공동 자원과 선행 검수 일정을 대조합니다.',
    '각 분기 말에 실제 종료 기록을 반영해 다음 분기 계획을 갱신합니다.','단기 실행계획을 분기별 의사결정과 연결합니다.');

  const scenarios = ['하방 −5%','기준','상방 +5%'];
  add('전망 시나리오','월 영업이익 추정 범위 '+a(Math.min(...scenario.map(x=>x.earning)))+'~'+a(Math.max(...scenario.map(x=>x.earning))),
    '최근 3개월 평균에 매출과 재료비의 동행 변화를 적용한 월평균 시나리오입니다.',
    [k('기준 매출',a(scenario[1].revenue),'월평균'),k('하방 이익',a(scenario[0].earning),'물량 −5%'),k('기준 이익',a(scenario[1].earning),'물량 유지'),k('상방 이익',a(scenario[2].earning),'물량 +5%')],
    [chart('column','시나리오별 월 매출','억원',scenarios,s('매출',scenario.map(x=>x.revenue))),chart('column','시나리오별 월 영업이익','억원',scenarios,s('영업이익',scenario.map(x=>x.earning)))],
    t(['가정','매출','영업이익','이익률'],scenario.map((x,i)=>[scenarios[i],a(x.revenue),a(x.earning),p(x.rate)])),
    ['기준값은 '+latestLabel+'의 월평균입니다.','인건비·기타 비용은 월평균 '+a((sum(latest3,'labor')+sum(latest3,'other'))/3)+'로 고정했습니다.'],
    '단가는 고정되고 매출과 재료비가 물량과 같은 비율로 변한다는 가정입니다.',
    '영업 전망 회의에서 수주 물량과 재료 단가를 확인하고 가정을 재산정합니다.',
    '추정 범위는 계획 검토에 사용하고 다음 마감에서 실제 이익과 비교합니다.','수요 민감도에 따른 월평균 실적 범위를 비교합니다.',latestLabel);

  add('종합 의사결정','매출 '+a(sales)+' 마감, '+best.r.project+'의 시범 검증 조건 검토',
    '월간 실적, 현재 이슈, 경제적 가정을 한 표에 연결해 승인 요청과 책임 조직을 명시했습니다.',
    [standard[1],standard[3],k('당월 이슈',count(exposure,'건'),'사업부·항목 조합'),k('후보 순효과',a(best.net),best.r.project+' 추정')],
    [compare('bar','사업부 목표 차이','억원',groups,['차이',r=>sum(r,'sales')-sum(r,'salesTarget')]),levelNet()],
    t(['검토 안건','판단 근거','책임','다음 확인'],[['매출 차이',signed(salesGap,'억'),'영업기획','주문 마감'],['투자 한도',a(budget-spent)+' 잔액','재경팀','승인 내역'],[best.r.project,a(best.net)+' 추정',best.r.owner,'시범 실측']]),
    ['당월 영업이익은 '+a(profit(m))+'입니다.','우선 후보의 소요액은 '+a(best.r.cost)+'이며, 추정 회수기간은 '+fmt(best.payback,'개월')+'입니다.'],
    '예상 편익의 실현은 검증된 감축률과 회피 가능한 비용에 달려 있습니다.',
    best.net>0?'경영진은 시범 적용 범위를 정하고 책임 조직에 실측 결과 제출을 요청합니다.':'현재 조건의 순효과가 0 이하이므로 책임 조직에 대안 재산정을 요청합니다.',
    '회의록에 검토 결과와 담당 조직, 다음 마감의 확인 항목을 남깁니다.','확정된 실적과 조건부 판단을 구분해 회의를 마무리합니다.');
  return out;
}
