import {getLocalOpenCodeExample, type LocalOpenCodeExample} from './local-opencode-examples';
import {Drawing} from './template-drawing';
import type {Graph} from './types';

const guidePrefix = 'local-opencode-guide-';

export function localOpenCodeAgentGraph(example: LocalOpenCodeExample): Graph {
  const drawing = new Drawing(example.description);
  const request = drawing.node('request', 'input.user_request', '사용법 요청', 0, 0, {question:'사용법을 알려 주세요.'});
  const guide = drawing.node(guidePrefix + example.id, 'resource.context', '로컬 OpenCode 사용법', 0, 1, {content:example.guide});
  const answer = drawing.node('answer', 'output.answer', '사용법 안내', 1, 0, {format:'markdown'});
  drawing.order(request, answer);
  drawing.data(guide, answer);
  return drawing.graph;
}

export function localOpenCodeGuideFromGraph(graph: Graph): {example: LocalOpenCodeExample; guide: string} | undefined {
  for (const node of graph.nodes) {
    if (node.type !== 'resource.context' || !node.id.startsWith(guidePrefix) || typeof node.config.content !== 'string') continue;
    const example = getLocalOpenCodeExample(node.id.slice(guidePrefix.length));
    if (example) return {example, guide:node.config.content};
  }
}
