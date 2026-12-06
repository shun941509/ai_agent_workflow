import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FlowExample } from './types';

// Build the bundled demonstrations from the same files that users can open with the folder picker.
export async function loadFlowExamples(): Promise<FlowExample[]> {
  const samples = [
    {id:'project', label:'Agent 프로젝트 예제', paths:['__main__.py', 'support.py', 'team.py']},
    {id:'python', label:'Python 예제', paths:['assistant.py', 'guides.py']},
    {id:'typescript', label:'TypeScript/JavaScript 예제', paths:['support.ts', 'team.js', 'features.ts', 'guides.js']},
    {id:'agents', label:'Agent 전달 예제', paths:[
      '.github/agents/author.agent.md', '.github/agents/reviewer.agent.md', '.github/agents/publisher.agent.md',
    ]},
  ] as const;
  return Promise.all(samples.map(async sample => ({
    id:sample.id, label:sample.label,
    files:await Promise.all(sample.paths.map(async path => ({
      path, text:await readFile(join(process.cwd(), 'examples', 'local-flows', sample.id, path), 'utf8'),
    }))),
  })));
}
