import {parseCsv} from './csv';

const measurementColumns = ['case_id','source_id','lot','wafer','metric','attempt','stage','layer','target','method','recipe','model','basis_id','basis_version','value','unit','measured_at','coverage_pct','sample_check','defect_sites','site_id','measurement_tool'] as const;
const historyColumns = ['case_id','source_id','record_type','lot','tool','chamber','recipe','layer','start_at','end_at','stage','overlay_reference_layer'] as const;
const criteriaColumns = ['basis_id','version','metric','stage','layer','target','method','recipe','model','unit','control_min','control_max','spec_min','spec_max','coverage_pct'] as const;
const date = '2026-11-30';
const localTime = (clock:string) => date + 'T' + clock + ':00+09:00';

const samples = [
  ['TNC-THK','THICKNESS','1','DEP','M1','FILM','ELLIPSOMETRY','TNC-R1','FILM-M1','TNC-THK','1','20.1','nm','08:42','','OK','P01','ELL-01'],
  ['TNC-COMP','COMPOSITION','1','DEP','M1','FILM-N','XPS','TNC-R2','NA','TNC-COMP','1','56.8','at% N','08:44','','OK','P01','XPS-01'],
  ['OCD','SIDEWALL_ANGLE','1','ETCH','M1','GRATING','SCATTEROMETRY','OCD-R1','OCD-M1','OCD-SWA','1','88.5','deg','09:32','','OK','P01','OCD-01'],
  ['CD-1','CD','1','ETCH','M1','CD-TOP','CD-SEM','CD-R1','NA','CD-TOP','2','21.4','nm','09:30','','OK','P01','SEM-01'],
  ['CD-2','CD','2','ETCH','M1','CD-TOP','CD-SEM','CD-R1','NA','CD-TOP','2','21.5','nm','09:40','','OK','P01','SEM-01'],
  ['OVL-X','OVL_X','1','LITHO','M0-M1','ALIGN-X','OVERLAY','OVL-R1','NA','OVL-X','1','0.7','nm','09:03','','OK','P01','OVL-01'],
  ['OVL-Y','OVL_Y','1','LITHO','M0-M1','ALIGN-Y','OVERLAY','OVL-R1','NA','OVL-Y','1','-0.4','nm','09:03','','OK','P01','OVL-01'],
  ['INS','DEFECT_COUNT','1','ETCH','M1','SCAN-ZONE-A','WAFER-INS','INS-R1','NA','INS-A','1','4','count','09:45','100','OK','SCAN-ZONE-A','INS-01'],
] as const;

export const processMeasurementsCsv = [measurementColumns.join(','), ...['A','B'].flatMap(caseId =>
  samples.flatMap(([id,metric,attempt,stage,layer,target,method,recipe,model,basis,version,value,unit,time,coverage,check,site,tool]) =>
    caseId==='B'&&id==='INS'?[]:[[caseId,caseId+'-'+id,'L202','W01',metric,attempt,stage,layer,target,method,recipe,
      caseId==='B'&&id==='OCD'?'OCD-M2':model,basis,version,value,unit,localTime(time),coverage,check,id==='INS'?'P02|P04|P10|P13':'',site,tool].join(',')]))].join('\n');

export const processHistoryCsv = [historyColumns.join(','), ...['A','B'].flatMap(caseId => [
  ['DEP-202','upstream','L202','DEP-01','D1','DP-R1','M1','08:20','08:35','DEP'],
  ['LITHO-202','upstream','L202','LITHO-01','L1','LT-R1','M1','08:50','09:00','LITHO','M0'],
  ['PM-7','window','','ETCH-01','C2','ET-R1','M1','09:10','10:10'],
  ['P-201','lot','L201','ETCH-01','C2','ET-R1','M1','08:55','09:00'],
  ['P-202','lot','L202','ETCH-01','C2','ET-R1','M1','09:20','09:25'],
  ['P-203','lot','L203','ETCH-01','C2','ET-R1','M1','09:37','09:42'],
  ['P-204','lot','L204','ETCH-01','C1','ET-R1','M1','09:40','09:45'],
  ['P-205','lot','L205','ETCH-01','C2','ET-R1','M1','10:10','10:15'],
].map(([id,kind,lot,tool,chamber,recipe,layer,start,end,stage='ETCH',referenceLayer='']) =>
  [caseId,caseId+'-'+id,kind,lot,tool,chamber,recipe,layer,localTime(start),localTime(end),stage,referenceLayer].join(',')))].join('\n');

export const processCriteriaCsv = [criteriaColumns.join(','),
  'TNC-THK,1,THICKNESS,DEP,M1,FILM,ELLIPSOMETRY,TNC-R1,FILM-M1,nm,19,21,,,',
  'TNC-COMP,1,COMPOSITION,DEP,M1,FILM-N,XPS,TNC-R2,NA,at% N,55,59,,,',
  'OCD-SWA,1,SIDEWALL_ANGLE,ETCH,M1,GRATING,SCATTEROMETRY,OCD-R1,OCD-M1,deg,86,92,,,',
  'CD-TOP,2,CD,ETCH,M1,CD-TOP,CD-SEM,CD-R1,NA,nm,19.2,20.8,18,22,',
  'OVL-X,1,OVL_X,LITHO,M0-M1,ALIGN-X,OVERLAY,OVL-R1,NA,nm,-1.5,1.5,,,',
  'OVL-Y,1,OVL_Y,LITHO,M0-M1,ALIGN-Y,OVERLAY,OVL-R1,NA,nm,-1.5,1.5,,,',
  'INS-A,1,DEFECT_COUNT,ETCH,M1,SCAN-ZONE-A,WAFER-INS,INS-R1,NA,count,0,6,,,100',
].join('\n');

const metrics = [
  {category:'TNC', metric:'THICKNESS', attempt:'1', label:'막 두께'}, {category:'TNC', metric:'COMPOSITION', attempt:'1', label:'원소 조성'},
  {category:'OCD', metric:'SIDEWALL_ANGLE', attempt:'1', label:'측벽각'}, {category:'CD', metric:'CD', attempt:'1', label:'최초 측정'},
  {category:'CD', metric:'CD', attempt:'2', label:'재측정'}, {category:'OVL', metric:'OVL_X', attempt:'1', label:'X'},
  {category:'OVL', metric:'OVL_Y', attempt:'1', label:'Y'}, {category:'INS', metric:'DEFECT_COUNT', attempt:'1', label:'결함 건수'},
] as const;
type Metric = typeof metrics[number];
type Measurement = Record<typeof measurementColumns[number], string>;
type History = Record<typeof historyColumns[number], string>;
type Criterion = Record<typeof criteriaColumns[number], string>;
type CsvRow<T> = {data:T; row:number; malformed:boolean};
type Evidence = Metric & {
  sourceIds:string[]; value:number|null; unit:string; basis:string; time:string; site:string; tool:string;
  lot:string; wafer:string; stage:string; layer:string; target:string; recipe:string; model:string; method:string; coveragePct:number|null; defectSites:string[];
  status:'기준 대조'|'보완 필요'; reason:string; controlOutside:boolean|null; specOutside:boolean|null; controlSide:-1|0|1|null;
  controlMin:number|null; controlMax:number|null; specMin:number|null; specMax:number|null; routeSourceId:string;
};

function readCsv<K extends string>(value:unknown, columns:readonly K[], title:string, optional:readonly K[]=[]):CsvRow<Record<K,string>>[] {
  if(typeof value!=='string'||!value.trim())throw new Error(title+' CSV가 비어 있습니다.');
  const [header,...records]=parseCsv(value.replace(/^\uFEFF/,''),true);
  const names=header.map(cell=>cell.trim());
  const positions=columns.map(name=>names.indexOf(name));
  if(positions.some((position,i)=>position===-1&&!optional.includes(columns[i]))||new Set(names).size!==names.length)
    throw new Error(title+' CSV의 필수 열과 중복 열을 확인하세요.');
  return records.flatMap((record,index)=>record.length===1&&!record[0].trim()?[]:[{
    data:Object.fromEntries(columns.map((key,i)=>[key,record[positions[i]]?.trim()??''])) as Record<K,string>,
    row:index+2,malformed:record.length!==header.length,
  }]);
}

function asObject(value:unknown):Record<string,unknown> {
  return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
}

function numeric(value:string):number {
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)?Number(value):NaN;
}

function timestamp(value:string):number {
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/.test(value))return NaN;
  const localDay=value.slice(0,10);
  const calendar=new Date(localDay+'T00:00:00Z');
  if(!Number.isFinite(calendar.getTime())||calendar.toISOString().slice(0,10)!==localDay)return NaN;
  return Date.parse(value);
}

function sourceId(row:CsvRow<{source_id:string}>):string {
  return row.data.source_id||'CSV '+row.row+'행';
}

function duplicates<T>(rows:readonly T[], key:(row:T)=>string):Set<string> {
  const seen=new Set<string>();
  const repeated=new Set<string>();
  for(const row of rows){const name=key(row);if(seen.has(name))repeated.add(name);seen.add(name);}
  return repeated;
}

function compareMetric(metric:Metric, matches:CsvRow<Measurement>[], criteria:CsvRow<Criterion>[], duplicateIds:Set<string>):Evidence {
  const record=matches[0]?.data;
  const base={...metric, sourceIds:matches.map(sourceId), unit:record?.unit??'',
    site:record?.site_id??'',tool:record?.measurement_tool??'',
    basis:record?.basis_id&&record.basis_version ? record.basis_id+'@'+record.basis_version : '',time:record?.measured_at??'',
    lot:record?.lot??'',wafer:record?.wafer??'',stage:record?.stage??'',layer:record?.layer??'',target:record?.target??'',
    recipe:record?.recipe??'',model:record?.model??'',method:record?.method??'',coveragePct:null,defectSites:[],
    controlMin:null,controlMax:null,specMin:null,specMax:null,routeSourceId:''};
  const gap=(reason:string):Evidence=>({...base,status:'보완 필요',reason,value:null,controlOutside:null,specOutside:null,controlSide:null});
  if(!record)return gap('기록 누락');
  if(matches.length!==1||duplicateIds.has(record.source_id))return gap('측정 기록이 중복됐습니다.');
  if(matches[0].malformed||!record.source_id||!record.lot||!record.wafer||!Number.isFinite(timestamp(record.measured_at)))
    return gap('원본 ID, LOT, 웨이퍼 또는 측정 시각을 확인하세요.');
  if(record.sample_check!=='OK')return gap('측정 장비의 점검용 시편 상태를 확인하세요.');
  const basis=criteria.filter(({data})=>data.basis_id===record.basis_id&&data.version===record.basis_version);
  if(!base.basis||basis.length!==1||basis[0].malformed)return gap('적용 기준판이 누락됐거나 기준 기록이 중복됐습니다.');
  const expected=basis[0].data;
  const context=[['metric','계측 항목'],['stage','공정 단계'],['layer','레이어'],['target','타깃'],
    ['method','측정 방법'],['recipe','측정 레시피'],['model','모델판'],['unit','단위']] as const;
  const differences=context.filter(([key])=>!record[key]||record[key]!==expected[key]).map(([,label])=>label);
  if(differences.length)return gap(differences.join('·')+' 항목이 적용 기준과 다릅니다.');
  const value=numeric(record.value), low=numeric(expected.control_min), high=numeric(expected.control_max);
  if(![value,low,high].every(Number.isFinite)||low>high)return gap('측정값 또는 공정 관리선을 확인하세요.');
  const hasSpec=Boolean(expected.spec_min||expected.spec_max);
  const specLow=numeric(expected.spec_min), specHigh=numeric(expected.spec_max);
  if((hasSpec&&(![specLow,specHigh].every(Number.isFinite)||specLow>specHigh))||(metric.category==='CD'&&!hasSpec))
    return gap('제품 규격 상·하한을 확인하세요.');
  const coveragePct=metric.category==='INS'?numeric(record.coverage_pct):null;
  if(coveragePct!==null&&(coveragePct<=0||coveragePct>100||coveragePct!==numeric(expected.coverage_pct)||!Number.isInteger(value)||value<0))
    return gap('검사 면적 비율과 결함 건수, 적용 기준의 검사 범위를 확인하세요.');
  const defectSites=metric.category==='INS'&&record.defect_sites?record.defect_sites.split('|').map(site=>site.trim()):[];
  if(metric.category==='INS'&&(defectSites.length!==value||defectSites.some(site=>!site)||new Set(defectSites).size!==defectSites.length))
    return gap('결함 건수와 서로 다른 결함 위치 ID를 대조하세요.');
  const controlSide=value<low?-1:value>high?1:0;
  return {...base,value,coveragePct,defectSites,status:'기준 대조',reason:'',controlSide,controlOutside:controlSide!==0,
    controlMin:low,controlMax:high,specMin:hasSpec?specLow:null,specMax:hasSpec?specHigh:null,
    specOutside:hasSpec?value<specLow||value>specHigh:null};
}

function startsInWindow(row:History,window:History):boolean {
  const start=timestamp(row.start_at);
  return start>=timestamp(window.start_at)&&start<timestamp(window.end_at);
}

function belongsToWindow(row:History,window:History):boolean {
  return row.tool===window.tool&&row.chamber===window.chamber&&row.recipe===window.recipe&&row.layer===window.layer&&startsInWindow(row,window);
}

function readHistory(rows:CsvRow<History>[]) {
  const errors:string[]=[];
  const repeated=duplicates(rows,row=>row.data.source_id);
  const passKey=({data}:CsvRow<History>)=>JSON.stringify([data.record_type,data.lot,data.stage||'ETCH']);
  const repeatedPasses=duplicates(rows,passKey);
  const trusted=new Set<History>();
  for(const row of rows){
    const {record_type,lot,source_id,tool,chamber,recipe,layer,start_at,end_at,stage}=row.data;
    const knownStage=record_type==='upstream'?['DEP','LITHO'].includes(stage):!stage||stage==='ETCH';
    if(row.malformed||!source_id||repeated.has(source_id)||repeatedPasses.has(passKey(row))||!tool||!chamber||!recipe||!layer||
      !knownStage||!['upstream','lot','window'].includes(record_type)||(record_type==='window'?Boolean(lot):!lot)||
      ![timestamp(start_at),timestamp(end_at)].every(Number.isFinite)||timestamp(start_at)>=timestamp(end_at)){
      errors.push('LOT·챔버·레시피·시간 이력을 확인하세요. 원본 '+sourceId(row));
    }else trusted.add(row.data);
  }
  const windows=rows.filter(({data})=>data.record_type==='window');
  const window=windows.length===1&&trusted.has(windows[0].data)?windows[0].data:null;
  if(!window)errors.push('정비 이후 검토 시간 구간 기록이 누락됐거나 유효하지 않습니다.');
  return {window,rows:rows.map(row=>row.data),trusted,errors};
}

// A valid entry in the criteria register does not identify the wafer's process pass.
function linkProcessPass(item:Evidence,seed:History|undefined,upstream:History[],wafer:string):Evidence {
  if(item.status==='보완 필요')return item;
  const stage=item.category==='TNC'?'DEP':item.category==='OVL'?'LITHO':'ETCH';
  const stageLabel={DEP:'증착',LITHO:'노광·현상',ETCH:'식각'}[stage];
  const pass=stage==='ETCH'?seed:upstream.find(row=>row.stage===stage);
  const gap=(reason:string):Evidence=>({...item,routeSourceId:pass?.source_id??'',status:'보완 필요',reason,value:null,
    controlSide:null,controlOutside:null,specOutside:null,coveragePct:null,defectSites:[]});
  if(!seed||!pass)return gap(stageLabel+' 공정 통과 이력을 확인하세요.');
  if(item.lot!==seed.lot||item.wafer!==wafer||item.stage!==stage)
    return gap(stageLabel+' 이력 '+pass.source_id+'와 측정의 LOT·웨이퍼·공정 단계를 확인하세요.');
  if(stage==='LITHO'&&!pass.overlay_reference_layer)return gap('노광 이력 '+pass.source_id+'의 OVL 기준 레이어를 확인하세요.');
  const layer=stage==='LITHO'?pass.overlay_reference_layer+'-'+pass.layer:pass.layer;
  if(pass.layer!==seed.layer||item.layer!==layer)
    return gap(stageLabel+' 이력 '+pass.source_id+'의 레이어 '+layer+', 식각 레이어 '+seed.layer+'와 측정 레이어 '+item.layer+'를 대조하세요.');
  const measuredAt=timestamp(item.time);
  if(measuredAt<timestamp(pass.end_at))
    return gap(stageLabel+' 이력 '+pass.source_id+'의 공정 통과 시각과 측정 시각을 대조하세요.');
  if(stage!=='ETCH'){
    const deposition=upstream.find(row=>row.stage==='DEP');
    const lithography=upstream.find(row=>row.stage==='LITHO');
    if(deposition&&lithography&&timestamp(deposition.end_at)>timestamp(lithography.start_at))
      return gap('증착 이력 '+deposition.source_id+'의 완료 시각과 노광 이력 '+lithography.source_id+'의 시작 시각을 대조하세요.');
    const nextPass=stage==='DEP'&&lithography?lithography:seed;
    if(measuredAt>=timestamp(nextPass.start_at)||measuredAt>=timestamp(seed.start_at))
      return gap(stageLabel+' 이력 '+pass.source_id+'의 측정 시각과 후속 공정 '+nextPass.source_id+'의 시작 시각을 대조하세요.');
  }
  return {...item,routeSourceId:pass.source_id};
}

function row(values:Record<string,string|number>) {
  const shaped={구분:'',분류:'',항목:'',LOT:'',웨이퍼:'','공정 단계':'',레이어:'',타깃:'','측정 지점':'','측정 방법':'',레시피:'',모델판:'',장비:'',챔버:'',
    시각:'','종료 시각':'','OVL 기준 레이어':'',단위:'',값:'','검사 범위 (%)':'','결함 위치':'',기준판:'','공정 관리선':'','제품 규격':'','공정 이력 원본':'',원본:'',상태:'',사유:'',...values};
  // Protect string identifiers from spreadsheet formula evaluation.
  return Object.fromEntries(Object.entries(shaped).map(([key,value])=>
    [key,typeof value==='string'&&/^[\s]*[=+\-@]/.test(value)?"'"+value:value]));
}

function observationLine(item:Evidence):string {
  const parts=[item.category+' '+item.label+' '+item.value+' '+item.unit, '공정 관리선 '+(item.controlOutside?'이탈':'범위 안')];
  if(item.specOutside!==null)parts.push('제품 규격 '+(item.specOutside?'이탈':'범위 안'));
  if(item.category==='CD')parts.push('관리 하한 '+item.controlMin+' '+item.unit,'관리 상한 '+item.controlMax+' '+item.unit,
    '규격 하한 '+item.specMin+' '+item.unit,'규격 상한 '+item.specMax+' '+item.unit,...[item.site,item.tool].filter(Boolean));
  if(item.category==='OCD')parts.push('모델 '+item.model);
  if(item.category==='OVL')parts.push('레이어 '+item.layer);
  if(item.category==='INS'){
    parts.push('검사 범위 '+item.coveragePct+'%');
    if(item.defectSites.length)parts.push('결함 위치 '+item.defectSites.join(', '));
  }
  parts.push('기준판 '+item.basis,'원본 '+item.sourceIds.join(', '),'공정 이력 '+item.routeSourceId);
  return '- '+parts.join(' · ');
}

export function analyzeProcessMetrologyIssue(input:unknown, measurements:unknown, history:unknown, criteria:unknown) {
  const caseId=String(asObject(input)['실습 사례']??'').trim().toUpperCase();
  if(caseId!=='A'&&caseId!=='B')throw new Error('실습 사례에 A 또는 B를 입력하세요.');
  const records=readCsv(measurements,measurementColumns,'계측',['site_id','measurement_tool']).filter(({data})=>data.case_id===caseId);
  const rules=readCsv(criteria,criteriaColumns,'기준');
  const process=readHistory(readCsv(history,historyColumns,'공정 이력',['stage','overlay_reference_layer']).filter(({data})=>data.case_id===caseId));
  const repeated=duplicates(records,entry=>entry.data.source_id);
  const measured=metrics.map(metric=>compareMetric(metric,
    records.filter(({data})=>data.metric===metric.metric&&data.attempt===metric.attempt),rules,repeated));
  const first=measured.find(item=>item.category==='CD')!;
  const passes=[...process.trusted].filter(pass=>pass.lot===first.lot);
  const seed=passes.find(pass=>pass.record_type==='lot');
  const upstream=passes.filter(pass=>pass.record_type==='upstream');
  const evidence=measured.map(item=>linkProcessPass(item,seed,upstream,first.wafer));
  const missingEvidence=evidence.filter(item=>item.status==='보완 필요').map(item=>
    item.category+' '+item.metric+' · '+item.reason+(item.sourceIds.length?' 원본 '+item.sourceIds.join(', '):''));
  for(const entry of records)if(!metrics.some(metric=>metric.metric===entry.data.metric&&metric.attempt===entry.data.attempt))
    missingEvidence.push('계측 항목 또는 반복 번호를 확인하세요. 원본 '+sourceId(entry));
  missingEvidence.push(...process.errors);

  const [initial,repeat]=evidence.filter(item=>item.category==='CD');
  const reviewWindow=process.window;
  const seedInWindow=Boolean(seed&&reviewWindow&&belongsToWindow(seed,reviewWindow));
  if(seed&&reviewWindow&&!seedInWindow)missingEvidence.push('경보 LOT의 공정 이력 '+seed.source_id+'과 정비 이후 검토 구간 '+reviewWindow.source_id+'의 경로·시각을 대조하세요.');
  let directAlarmLot:string|null=null;
  if(initial.status==='기준 대조'&&repeat.status==='기준 대조'){
    if(initial.basis!==repeat.basis||timestamp(initial.time)>=timestamp(repeat.time))
      missingEvidence.push('CD 최초 측정과 재측정의 기준판·시간 순서를 확인하세요.');
    else if(!initial.site||!initial.tool||initial.site!==repeat.site||initial.tool!==repeat.tool)
      missingEvidence.push('CD 최초 측정과 재측정의 측정 지점(site_id)과 장비(measurement_tool)가 같은지 원본에서 확인하세요.');
    else if(initial.controlOutside&&initial.controlSide===repeat.controlSide)
      directAlarmLot=initial.lot;
    else missingEvidence.push('CD 최초 측정과 재측정에서 같은 방향의 관리선 이탈이 확인되지 않았습니다.');
  }
  const related=directAlarmLot&&seedInWindow&&reviewWindow
    ? [...process.trusted].filter(pass=>pass.record_type==='lot'&&pass.lot!==directAlarmLot&&belongsToWindow(pass,reviewWindow))
        .sort((a,b)=>timestamp(a.start_at)-timestamp(b.start_at)||a.lot.localeCompare(b.lot))
    : [];
  const additionalReviewLots=related.map(pass=>pass.lot);
  const candidateLots=directAlarmLot?[directAlarmLot,...additionalReviewLots]:[];
  const priority=directAlarmLot?'lot-review':'evidence-gap';
  const priorityLabel=directAlarmLot?'직접 경보 LOT 우선 확인':'계측 근거 보완';
  const issueId='AX-ETCH-'+caseId;
  const impactStatus=missingEvidence.length?'근거 보완 후 품질 담당자 판단':'품질 담당자 판단 대기';
  const lotReviewSummary=['- 직접 경보 LOT (1순위): '+(directAlarmLot??'미확정'),
    '- 동일 공정 이력 추가 확인 LOT: '+(additionalReviewLots.join(', ')||(directAlarmLot&&seedInWindow?'확인된 LOT 없음':'미확정')),
    '- 최종 영향 범위: '+impactStatus];
  if(directAlarmLot&&seed&&seedInWindow&&reviewWindow){
    lotReviewSummary.push('- 공정 이력 대조: '+[seed,...related].map(pass=>pass.lot+' ('+pass.source_id+')').join(', ')+
      ' · '+[reviewWindow.tool,reviewWindow.chamber,reviewWindow.recipe,reviewWindow.layer].join(' / ')+
      ' · '+reviewWindow.source_id+' ('+reviewWindow.start_at+' 이상, '+reviewWindow.end_at+' 미만)');
  }
  const observations=evidence.filter(item=>item.status==='기준 대조').map(observationLine);
  const reviewSummary=['## 계측 근거 대조 결과', '', '- 이슈 ID: '+issueId, '- 우선 확인: '+priorityLabel,
    ...lotReviewSummary,
    ...(observations.length?['','### 기준판과 대조한 관측값','',...observations]:[]),
    ...(missingEvidence.length?['','### 보완할 근거','',...missingEvidence.map(reason=>'- '+reason)]:[])].join('\n');
  const comparisonRows=[...evidence.map(item=>row({구분:'계측 대조',분류:item.category,항목:item.category+' '+item.metric,LOT:item.lot,웨이퍼:item.wafer,
    '공정 단계':item.stage,레이어:item.layer,타깃:item.target,'측정 지점':item.site,'측정 방법':item.method,레시피:item.recipe,모델판:item.model,장비:item.tool,시각:item.time,
    단위:item.unit,값:item.value??'','검사 범위 (%)':item.coveragePct??'','결함 위치':item.defectSites.join(', '),기준판:item.basis,원본:item.sourceIds.join(', '),'공정 이력 원본':item.routeSourceId,
    '공정 관리선':item.controlOutside===null?'':item.controlOutside?'이탈':'범위 안',
    '제품 규격':item.specOutside===null?'':item.specOutside?'이탈':'범위 안',상태:item.status,사유:item.reason})),
  ...process.rows.map(pass=>{
    const values={LOT:pass.lot,레이어:pass.layer,레시피:pass.recipe,장비:pass.tool,챔버:pass.chamber,'공정 단계':pass.stage||'ETCH',
      시각:pass.start_at,'종료 시각':pass.end_at,'OVL 기준 레이어':pass.overlay_reference_layer,원본:pass.source_id};
    const group=pass.record_type==='window'?'검토 구간':pass.record_type==='upstream'?'선행 공정 이력':'LOT 이력';
    let status='이력 보완 필요';
    if(process.trusted.has(pass)){
      if(pass.record_type!=='lot')status='공정 이력';
      else if(pass.lot===directAlarmLot)status='직접 경보 LOT (1순위)';
      else if(additionalReviewLots.includes(pass.lot))status='동일 공정 이력 추가 확인 LOT';
      else if(!directAlarmLot||!seedInWindow||!reviewWindow)status='검토 범위 미확정';
      else status=startsInWindow(pass,reviewWindow)?'경로 다름':'검토 구간 밖';
    }
    return row({...values,구분:group,상태:status});
  })];
  return {caseId,issueId,evidence,reviewWindow,missingEvidence,priority,priorityLabel,directAlarmLot,additionalReviewLots,
    candidateLots,impactStatus,lotReviewSummary,comparisonRows,reviewSummary};
}

export function recordProcessMetrologyDecision(input:unknown, issue:unknown):string {
  const reply=asObject(input);
  const decision=reply['품질 판단'];
  if(decision!=='보류 검토'&&decision!=='추가 확인')throw new Error('품질 판단에는 보류 검토 또는 추가 확인을 입력하세요.');
  const values=['판단 이유','다음 담당자','기한'].map(field=>{
    const value=reply[field];
    if(typeof value!=='string'||!value.trim())throw new Error(field+'을(를) 입력하세요.');
    return value;
  });
  const [reason,owner,due]=values;
  const result=asObject(issue);
  if(typeof result.issueId!=='string'||typeof result.priorityLabel!=='string'||!Array.isArray(result.candidateLots)||
    !result.candidateLots.every(lot=>typeof lot==='string'))throw new Error('계측 분석 결과를 확인하세요.');
  // A saved execution may still contain the earlier, unranked candidate list.
  const summary=Array.isArray(result.lotReviewSummary)&&result.lotReviewSummary.every(line=>typeof line==='string')
    ?result.lotReviewSummary:['- 영향 검토 후보: '+(result.candidateLots.join(', ')||'미확정')];
  const gaps=Array.isArray(result.missingEvidence)?result.missingEvidence.filter((reason):reason is string=>typeof reason==='string'):[];
  return ['# '+result.issueId+' · 식각 후 CD 경보','','## 품질 판단 기록','','- 우선 확인: '+result.priorityLabel,
    ...summary,'- 품질 판단: '+decision,'- 다음 담당자: '+owner,'- 기한: '+due,'','### 판단 이유','',reason,'',
    ...(gaps.length?['### 보완할 근거','',...gaps.map(gap=>'- '+gap),'']:[]),
    '이 기록은 가상 공정 자료에 대한 실습 판단입니다.'].join('\n');
}
