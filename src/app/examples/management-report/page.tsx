import type {Metadata} from 'next';
import {ReportWorkbench} from './ReportWorkbench';

export const metadata: Metadata = {title:'경영 보고·발표 생성기 · Workflow Studio'};
export default function ManagementReportPage() {
  return <ReportWorkbench/>;
}
