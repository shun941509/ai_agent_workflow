import {parseCsv} from './csv';

const measurementColumns = ['lot','wafer','site','axis','recipe','tool','repeat','value_nm'] as const;
const checkColumns = ['case_id','tool','sample','axis','recipe','baseline_nm','current_nm','band_nm'] as const;

export const waferMeasurementsCsv = [
  measurementColumns.join(','),
  'L14,W01,P1,X,R1,A,1,0.8', 'L14,W01,P1,X,R1,A,2,1.0',
  'L14,W01,P1,X,R1,B,1,3.8', 'L14,W01,P1,X,R1,B,2,4.0',
  'L14,W01,P2,X,R1,A,1,-0.2', 'L14,W01,P2,X,R1,A,2,0.0',
  'L14,W01,P2,X,R1,B,1,2.8', 'L14,W01,P2,X,R1,B,2,3.0',
  'L14,W01,P3,X,R1,A,1,0.4', 'L14,W01,P3,X,R1,A,2,0.6',
].join('\n');

export const waferCheckSamplesCsv = [
  checkColumns.join(','),
  'A,A,CHK01,X,R1,0,0.2,1', 'A,B,CHK01,X,R1,0.5,3.5,1',
  'B,A,CHK01,X,R1,0,0.2,1', 'B,B,CHK01,X,R1,0.5,0.7,1',
].join('\n');

type Tool = 'A' | 'B';
type ComparisonKey = {lot:string; wafer:string; site:string; axis:string; recipe:string};
type Group = {key:ComparisonKey; A:Map<number,number>; B:Map<number,number>; sourceRecords:number[]; problem?:string};
type Exclusion = Partial<ComparisonKey> & {source:'웨이퍼' | '점검용 시편'; sourceRecords:number[]; reason:string};
type Pair = ComparisonKey & {aMeanNm:number; bMeanNm:number; deltaNm:number; aRangeNm:number; bRangeNm:number; aRepeatCount:number; bRepeatCount:number; sourceRecords:number[]};
type Check = {tool:Tool; sample:string; axis:string; recipe:string; baselineNm:number; currentNm:number; bandNm:number; deltaNm:number; outsideBand:boolean; sourceRecord:number};
type Priority = 'equipment' | 'conditions' | 'missing';

function readRows<K extends string>(value:unknown,columns:readonly K[]) {
  if(typeof value!=='string'||!value.trim())throw new Error('CSV 원문이 비어 있습니다.');
  const [headers,...rows]=parseCsv(value.replace(/^\uFEFF/,''),true);
  const names=headers.map(header=>header.trim());
  const positions=columns.map(column=>names.indexOf(column));
  if(new Set(names).size!==names.length||positions.some(index=>index<0))
    throw new Error('CSV 열 이름을 확인하세요. 필수 열은 '+columns.join(', ')+'입니다.');
  return rows.flatMap((cells,index)=>cells.length===1&&!cells[0].trim()?[]:[{
    sourceRecord:index+2,
    malformed:cells.length!==names.length,
    data:Object.fromEntries(columns.map((column,i)=>[column,cells[positions[i]]?.trim()??''])) as Record<K,string>,
  }]);
}

function nm(value:string):number {
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)?Number(value):NaN;
}

function round(value:number):number {
  return Number(value.toFixed(9))+0;
}

function measure(values:Map<number,number>) {
  const samples=[...values.values()];
  const mean=samples.reduce((sum,value)=>sum+value/samples.length,0);
  const range=Math.max(...samples)-Math.min(...samples);
  return {mean,range};
}

function isTool(value:string):value is Tool {return value==='A'||value==='B';}

function readMeasurements(csv:unknown,exclusions:Exclusion[]):Pair[] {
  const groups=new Map<string,Group>();
  const pairs:Pair[]=[];
  for(const {sourceRecord,malformed,data} of readRows(csv,measurementColumns)){
    const {lot,wafer,site,axis,recipe,tool,repeat,value_nm}=data;
    const key={lot,wafer,site,axis,recipe};
    if(Object.values(key).some(field=>!field)){
      exclusions.push({...key,source:'웨이퍼',sourceRecords:[sourceRecord],reason:'LOT·웨이퍼·지점·축·레시피 중 빠진 값이 있습니다.'});
      continue;
    }
    const id=JSON.stringify(Object.values(key));
    const group:Group=groups.get(id)??{key,A:new Map(),B:new Map(),sourceRecords:[]};
    groups.set(id,group);
    group.sourceRecords.push(sourceRecord);
    const number=Number(repeat),value=nm(value_nm);
    if(malformed||!['X','Y'].includes(axis)||!isTool(tool)||!/^\d+$/.test(repeat)||!Number.isSafeInteger(number)||number<1||!Number.isFinite(value)){
      group.problem='열 개수, 측정 축, 장비, 반복 번호 또는 측정값이 올바르지 않습니다.';
    }else if(group[tool].has(number)){
      group.problem='같은 장비와 반복 번호가 중복됐습니다.';
    }else{
      group[tool].set(number,value);
    }
  }
  for(const {key,A,B,sourceRecords,problem} of groups.values()){
    const reason=problem||(A.size<2||B.size<2?'동일한 조건으로 두 장비에서 각각 두 번 이상 측정한 기록이 필요합니다.':'');
    if(reason){exclusions.push({...key,source:'웨이퍼',sourceRecords,reason});continue;}
    const a=measure(A),b=measure(B);
    const delta=b.mean-a.mean;
    if(![a.mean,b.mean,delta,a.range,b.range].every(Number.isFinite)){
      exclusions.push({...key,source:'웨이퍼',sourceRecords,reason:'평균, 장비 간 차이 또는 반복 범위를 계산할 수 없습니다.'});
      continue;
    }
    pairs.push({...key,aMeanNm:round(a.mean),bMeanNm:round(b.mean),deltaNm:round(delta),aRangeNm:round(a.range),bRangeNm:round(b.range),
      aRepeatCount:A.size,bRepeatCount:B.size,sourceRecords});
  }
  return pairs;
}

function readChecks(csv:unknown,caseId:Tool,exclusions:Exclusion[]):Check[] {
  const checks:Check[]=[];
  const rows=readRows(csv,checkColumns);
  for(const tool of ['A','B'] as const){
    const matching=rows.filter(({data})=>data.case_id===caseId&&data.tool===tool);
    const record=matching[0];
    if(matching.length!==1){
      exclusions.push({source:'점검용 시편',sourceRecords:matching.map(row=>row.sourceRecord),reason:'장비 '+tool+'의 점검용 시편 기록이 '+(record?'중복됐습니다.':'누락됐습니다.')});
      continue;
    }
    const {sample,axis,recipe,baseline_nm,current_nm,band_nm}=record.data;
    const baselineNm=nm(baseline_nm),currentNm=nm(current_nm),bandNm=nm(band_nm),delta=currentNm-baselineNm;
    if(record.malformed||!sample||!['X','Y'].includes(axis)||!recipe||![baselineNm,currentNm,bandNm,delta].every(Number.isFinite)||bandNm<=0){
      exclusions.push({source:'점검용 시편',axis,recipe,sourceRecords:[record.sourceRecord],reason:'장비 '+tool+'의 시편, 축, 레시피, 기준값, 현재값 또는 점검 범위를 확인하세요.'});
      continue;
    }
    const deltaNm=round(delta);
    checks.push({tool,sample,axis,recipe,baselineNm,currentNm,bandNm,deltaNm,outsideBand:Math.abs(deltaNm)>bandNm,sourceRecord:record.sourceRecord});
  }
  return checks;
}

function assessPriority(pairs:Pair[],checks:Check[]):{priority:Priority;priorityLabel:string;priorityReason:string} {
  const [a,b]=checks;
  if(pairs.some(pair=>pair.deltaNm!==0)&&a&&b&&a.sample===b.sample&&a.axis===b.axis&&a.recipe===b.recipe&&
    pairs.every(pair=>pair.axis===a.axis&&pair.recipe===a.recipe)&&!a.outsideBand){
    return b.outsideBand
      ? {priority:'equipment',priorityLabel:'장비 B 측정 조건 확인',priorityReason:'같은 지점의 장비 간 차이와 함께 장비 B의 점검용 시편이 자체 기준에서 벗어났습니다.'}
      : {priority:'conditions',priorityLabel:'웨이퍼 측정 위치·레시피 확인',priorityReason:'두 장비의 점검용 시편은 자체 범위 안이고, 웨이퍼에서 장비 간 차이가 관찰됐습니다.'};
  }
  return {priority:'missing',priorityLabel:'비교 근거 추가 확보',priorityReason:'장비 간 차이를 재현하거나 같은 조건에서 두 장비의 점검용 시편 결과를 확인할 근거가 필요합니다.'};
}

function tableRow(caseId:Tool, kind:string, fields:Record<string,string|number>) {
  return {
    종류:kind, 사례:caseId, LOT:'', 웨이퍼:'', 지점:'', '측정 축':'', 레시피:'', 장비:'', 시편:'',
    '장비 A 평균 (nm)':'', '장비 B 평균 (nm)':'', 'B−A (nm)':'', 'A 반복 범위 (nm)':'', 'B 반복 범위 (nm)':'',
    '과거 기준 (nm)':'', '현재 값 (nm)':'', '현재−기준 (nm)':'', '실습 점검 범위 ± (nm)':'', 'CSV 기록 번호':'', 상태:'', 사유:'',
    ...fields,
  };
}

// Protect text identifiers when the CSV is opened in a spreadsheet.
function cell(value=''):string {return /^[=+\-@]/.test(value)?"'"+value:value;}

function identity(key:Partial<ComparisonKey>) {
  return {LOT:cell(key.lot),웨이퍼:cell(key.wafer),지점:cell(key.site),'측정 축':cell(key.axis),레시피:cell(key.recipe)};
}

export function compareWaferMetrology(input:unknown,measurements:unknown,checks:unknown) {
  const reply=input&&typeof input==='object'?input as Record<string,unknown>:{};
  const caseId=String(reply['실습 사례']??'').trim().toUpperCase();
  if(!isTool(caseId))throw new Error('실습 사례에 A 또는 B를 입력하세요.');
  const learnerPriority=reply['먼저 확인할 항목'];
  if(typeof learnerPriority!=='string'||!learnerPriority.trim())throw new Error('먼저 확인할 항목을 입력하세요.');
  const exclusions:Exclusion[]=[];
  const pairs=readMeasurements(measurements,exclusions);
  const checkResults=readChecks(checks,caseId,exclusions);
  const comparisonRows=[
    ...pairs.map(pair=>tableRow(caseId,'웨이퍼 대조',{...identity(pair),
      '장비 A 평균 (nm)':pair.aMeanNm,'장비 B 평균 (nm)':pair.bMeanNm,'B−A (nm)':pair.deltaNm,
      'A 반복 범위 (nm)':pair.aRangeNm,'B 반복 범위 (nm)':pair.bRangeNm,'CSV 기록 번호':pair.sourceRecords.join(', '),상태:'비교 가능'})),
    ...checkResults.map(check=>tableRow(caseId,'점검용 시편',{...identity(check),장비:check.tool,시편:cell(check.sample),
      '과거 기준 (nm)':check.baselineNm,'현재 값 (nm)':check.currentNm,'현재−기준 (nm)':check.deltaNm,
      '실습 점검 범위 ± (nm)':check.bandNm,'CSV 기록 번호':check.sourceRecord,상태:check.outsideBand?'범위 밖':'범위 안'})),
    ...exclusions.map(entry=>tableRow(caseId,'비교 제외',{...identity(entry),'CSV 기록 번호':entry.sourceRecords.join(', '),상태:entry.source,사유:entry.reason})),
  ];
  const pairCount=pairs.length;
  const meanDeltaNm=pairCount?round(pairs.reduce((sum,pair)=>sum+pair.deltaNm/pairCount,0)):null;
  return {caseId,learnerPriority,pairs,pairCount,meanDeltaNm,exclusions,checks:checkResults,...assessPriority(pairs,checkResults),comparisonRows};
}
