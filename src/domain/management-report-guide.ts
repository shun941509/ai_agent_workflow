import type {ReportSlide} from './management-report-data';
import {reportDefinitions, reportQuestions} from './management-report-input';

const esc = (value:string) => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export function reportEvidenceText(slide:ReportSlide) {
  return [
    slide.title, slide.summary, slide.source,
    ...slide.kpis.map(k => k.label + ' ' + k.value + ' · ' + k.detail),
    slide.table.headers.join(' | '), ...slide.table.rows.map(row => row.join(' | ')),
    ...slide.facts, '원인 가설 · ' + slide.hypothesis, '제안 · ' + slide.action,
    '결론 · ' + slide.conclusion,
  ].join('\n');
}

function table(headers:string[], rows:string[][]) {
  return '<div class="scroll"><table><thead><tr>' + headers.map(h => '<th scope="col">' + esc(h) + '</th>').join('') +
    '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map((v,i) => i ? '<td>'+esc(v)+'</td>' : '<th scope="row">'+esc(v)+'</th>').join('') + '</tr>').join('') + '</tbody></table></div>';
}

export function managementPresenterGuide(slides:ReportSlide[]) {
  const sections = slides.map((s,i) => {
    const chartTitles = s.charts.map(c => c.title).join(' · ');
    return `<section id="page-${i+1}"><header><small>${String(i+1).padStart(2,'0')} / ${slides.length}　 ${esc(s.section)}</small><h2>${esc(s.title)}</h2><p>${esc(s.summary)}</p></header>
      <h3>이 장을 쓰는 회의</h3><p>${esc(s.purpose)}</p>
      <h3>먼저 확인할 숫자</h3>${table(['지표','값','비교 기준'],s.kpis.map(k=>[k.label,k.value,k.detail]))}
      <h3>차트와 대조할 표</h3><p>${esc(chartTitles)}</p>${table(s.table.headers,s.table.rows)}
      <h3>슬라이드 설명과 발표 대본</h3><blockquote>${esc(s.notes)}</blockquote>
      <dl><dt>관찰</dt><dd>${s.facts.map(esc).join('<br>')}</dd><dt>검증할 가설</dt><dd>${esc(s.hypothesis)}</dd><dt>실행 제안</dt><dd>${esc(s.action)}</dd><dt>판단</dt><dd>${esc(s.conclusion)}</dd></dl>
      <p class="source">${esc(s.source)}</p><details><summary>작업실에 복사할 보고 근거</summary><pre>${esc(reportEvidenceText(s))}</pre></details>
      <a href="#contents">목차로</a></section>`;
  }).join('');
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>경영 보고 발표자 수첩</title>
  <style>*{box-sizing:border-box}html{color-scheme:light}body{margin:auto;max-width:64rem;padding:2rem clamp(1rem,4vw,3rem);color:#142e47;background:white;font:1rem/1.65 "Malgun Gothic","맑은 고딕",sans-serif;word-break:keep-all;overflow-wrap:anywhere}h1{font-size:2.3rem}h2{line-height:1.3}h3{margin:1.4rem 0 .3rem;font-size:1rem}small,dt{font-weight:700;color:#165c82}section{margin-top:3rem;border-top:3px solid #213e60;padding-top:1.2rem}p{margin:.4rem 0}a{color:#105787}nav ol{columns:2;column-gap:3rem;padding-left:1.6rem}li{break-inside:avoid;margin:.4rem 0}table{width:100%;border-collapse:collapse;font-size:.9rem}td,th{border-bottom:1px solid #cdd9e1;padding:.42rem .6rem;text-align:left}thead{background:#e6eff4}blockquote{margin:.5rem 0;padding:1rem;border-left:4px solid #1b6d8a;background:#f1f6f9;white-space:pre-line}dd{margin:0 0 .5rem}pre{white-space:pre-wrap;font:inherit}.source{font-size:.85rem;color:#425769}.scroll{overflow:auto}summary{cursor:pointer;color:#105787}@media(max-width:50rem){nav ol{columns:1}}@media print{section{break-before:page;margin:0}nav,details,section>a{display:none}body{max-width:none;font-size:10pt}td,th{padding:.15rem}h3{margin:.6rem 0 .2rem}}</style>
  <main><header><small>WORKFLOW STUDIO　/　발표자용</small><h1>경영 보고 발표자 수첩</h1><p>${esc(slides[0].source)}</p></header>
  <h2>자료를 바꾸고 발표하는 순서</h2><ol><li>예제 Excel의 ‘월별실적’ 시트에 연속 24개월, 월마다 동일한 1~4개 사업부의 값을 넣습니다. 금액·수량과 계획 가정의 단위를 ‘입력 사전’에서 확인합니다.</li><li>생성기에서 수정한 XLSX를 선택하고 ‘보고 자료 만들기’를 누릅니다. 브라우저가 새 PPTX와 이 수첩을 만듭니다. 같은 입력에서 KPI, 표, 차트, 비교 문구를 계산합니다.</li><li>PowerPoint에서 개별 차트를 선택한 뒤 ‘차트 디자인 → 데이터 편집’으로 직접 고칠 수 있습니다. 이때 본문·표·노트는 사람이 맞춰야 합니다. Excel을 다시 사용할 때는 원본 통합문서에도 변경을 기록하세요.</li><li>브리핑 전에 각 장의 가설, 개선 제안과 기대효과를 현업 담당자와 검토합니다. 발표자 보기에서 노트를 읽거나 아래 장별 대본을 사용하세요.</li></ol>
  <nav id="contents"><h2>26개 보고 주제</h2><ol>${slides.map((s,i)=>'<li><a href="#page-'+(i+1)+'">'+esc(s.section)+'</a></li>').join('')}</ol></nav>
  <h2>KPI 산식과 기준</h2>${table(['지표','단위','산식 및 기준'],reportDefinitions.map(d=>[d.name,d.unit,d.formula]))}
  <h2>경영진 예상 질문</h2><dl>${reportQuestions.map(q=>'<dt>'+esc(q.question)+'</dt><dd>'+esc(q.answer)+'</dd>').join('')}</dl>
  ${sections}</main></html>`;
}
