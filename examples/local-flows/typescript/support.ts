import { run } from '@openai/agents';
import { reviewer, writer } from './team.js';

export async function answerTicket(question: string) {
  const draft = await run(writer, question);
  if (question.includes('환불')) {
    const reviewed = await run(reviewer, String(draft.finalOutput));
    return reviewed.finalOutput;
  }
  return draft.finalOutput;
}
