import type {Metadata} from 'next';
import {PresentationWorkbench} from './PresentationWorkbench';

export const metadata: Metadata = {title:'데이터를 분석하고 발표 자료를 만들기 · Workflow Studio'};

export default function DataPresentationPage() {
  return <PresentationWorkbench/>;
}
