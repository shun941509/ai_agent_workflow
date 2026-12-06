import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { findGuide } from './guides.js';

const model = openai('gpt-4.1-mini');

export async function answerQuestion(question: string, useLibraryGuide: boolean) {
  if (useLibraryGuide) {
    const guide = findGuide(question);
    const answer = await generateText({model, prompt: guide + '\n질문: ' + question});
    return answer.text;
  }
  const answer = await generateText({model, prompt: question});
  return answer.text;
}

export const summarizeNotice = async (notice: string) => {
  const result = await generateText({model, prompt: '한 문장으로 요약하세요.\n' + notice});
  return result.text;
};
