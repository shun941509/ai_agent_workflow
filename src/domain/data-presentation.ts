import {buildManagementReport, sampleReportRows, type ReportSlide} from './management-report-data';

/** Evidence and visuals stay with their slide when the outline is reordered. */
export interface PresentationCard {
  id:string;
  title:string;
  message:string;
  evidence:string;
  source:string;
  table?:ReportSlide['table'];
  report?:Omit<ReportSlide,'notes'>;
  reportIndex?:number;
}

export const sampleQuestion = '이번 달 실적은 목표와 얼마나 차이가 났을까?';

const sampleReport = buildManagementReport(sampleReportRows());
export const sampleConclusion = sampleReport[0].title;

export function presentationCardsFromReport(slides:ReportSlide[]):PresentationCard[] {
  return slides.map(({notes: _notes,...report}, index) => ({
    id:`example-${index + 1}`, title:report.title, message:report.summary,
    evidence:report.facts.join(' '), source:report.source,
    report, reportIndex:index,
  }));
}

export function samplePresentationCards():PresentationCard[] {
  return presentationCardsFromReport(sampleReport);
}
