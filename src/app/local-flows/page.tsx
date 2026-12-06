import type { Metadata } from 'next';
import { loadFlowExamples } from '../../domain/local-flow/examples';
import LocalFlows from './LocalFlows';

export const metadata: Metadata = { title: '외부 프로젝트 흐름도 · Workflow Studio' };

export default async function LocalFlowsPage() {
  return <LocalFlows examples={await loadFlowExamples()} />;
}
