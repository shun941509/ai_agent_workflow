import { Agent } from '@openai/agents';

export const writer = new Agent({
  name: '답변 작성 Agent',
  instructions: '고객 문의에 답변할 초안을 작성하세요.',
});
export const reviewer = new Agent({
  name: '환불 검토 Agent',
  instructions: '환불 답변의 내용을 확인하고 최종 문장을 반환하세요.',
});
