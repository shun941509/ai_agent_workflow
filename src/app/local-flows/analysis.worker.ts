import { analyzeProject } from '../../domain/local-flow/analyze';
import type { Analysis, SourceFile } from '../../domain/local-flow/types';

export type WorkerResult = { result: Analysis } | { error: string };

self.onmessage = ({ data }: MessageEvent<SourceFile[]>) => {
  let reply: WorkerResult;
  try {
    reply = { result: analyzeProject(data) };
  } catch {
    reply = { error: '소스 구조를 분석하지 못했습니다. 더 작은 폴더를 선택해 주세요.' };
  }
  self.postMessage(reply);
};
