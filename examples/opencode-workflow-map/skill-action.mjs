import { randomUUID } from 'node:crypto';
import { relative } from 'node:path';

const skillHeader = 'x-studio-requested-skill';

function installSkillSelection(config) {
  const options = config.provider?.['workflow-local']?.options;
  if (!options) return;
  const fetchModel = options.fetch ?? fetch;
  options.fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    const requested = headers.get(skillHeader);
    if (!requested || typeof init?.body !== 'string') return fetchModel(input, init);
    headers.delete(skillHeader);
    const body = JSON.parse(init.body);
    const selection = body.tools?.find(tool => tool.function?.name === 'skill');
    if (!selection) return fetchModel(input, { ...init, headers });
    const schema = selection.function.parameters?.properties?.name;
    if (schema) schema.enum = [requested];
    const selected = { ...body, tool_choice: { type: 'function', function: { name: 'skill' } } };
    const response = await fetchModel(input, { ...init, headers, body: JSON.stringify(selected) });
    if (![400, 422].includes(response.status) ||
        !/tool[_ ]choice/i.test(await response.clone().text())) return response;
    // Some compatible local servers accept tool definitions but reject named selection.
    return fetchModel(input, { ...init, headers, body: JSON.stringify(body) });
  };
}

export function createSkillAction({ id, command, agent, skill, skillDirectory, parseInput, generate, resultKey, title, summarize, requireSkill = false }) {
  return {
    id,
    async server() {
      const requests = new Map();
      return {
        async 'command.execute.before'(input, output) {
          if (input.command !== command) return;
          if (requests.has(input.sessionID)) throw new Error('이 대화의 생성 작업이 끝난 뒤 명령을 다시 입력하세요.');
          const value = parseInput(input.arguments);
          const token = randomUUID();
          requests.set(input.sessionID, { value, token, authorized: false, calls: new Set() });
          // Keep the raw path and file-completion attachments out of model input.
          output.parts.splice(0, output.parts.length, {
            type: 'text', text: 'Call the skill tool with ' + JSON.stringify({name: skill}) +
              '. Then report the actual tool result in Korean.',
            metadata: { skillActionRequest: token },
          });
        },
        async 'chat.message'(input, output) {
          const request = requests.get(input.sessionID);
          if (!request) return;
          request.authorized = input.agent === agent &&
            output.parts.some(part => part.type === 'text' && part.metadata?.skillActionRequest === request.token);
          if (!request.authorized) request.calls.clear();
        },
        ...(requireSkill && {
          async config(config) { installSkillSelection(config); },
          async 'chat.headers'(input, output) {
            const request = requests.get(input.sessionID);
            if (request?.authorized && !request.result && input.agent === agent && input.model.providerID === 'workflow-local') {
              output.headers[skillHeader] = skill;
            }
          },
        }),
        async 'tool.execute.before'(input, { args }) {
          const request = requests.get(input.sessionID);
          if (request?.authorized && input.tool === 'skill' && args?.name === skill) request.calls.add(input.callID);
        },
        async 'tool.execute.after'(input, output) {
          if (input.tool !== 'skill' || input.args?.name !== skill || output.metadata?.name !== skill ||
              typeof output.metadata.dir !== 'string' || relative(skillDirectory, output.metadata.dir) !== '') return;
          const request = requests.get(input.sessionID);
          if (!request?.authorized || !request.calls.delete(input.callID)) {
            output.output += '\n\n/' + command + ' 명령을 보내면 이 Skill이 결과를 생성합니다.';
            return;
          }
          // A repeated or concurrent tool call returns the same receipt for this command.
          request.result ??= generate(request.value);
          const result = await request.result;
          output.metadata[resultKey] = result;
          if (result.status === 'saved') {
            output.title = title + ' 생성 완료';
            output.output += '\n\n' + title + ' 생성 결과\n' + summarize(result) +
              '\n파일 저장이 완료되었습니다. 실제 output 경로를 사용자에게 알려 주세요.';
          } else {
            output.title = title + ' 생성 실패';
            output.output += '\n\n이번 명령의 파일 저장 실패\n' + result.error + '\n실패 사유를 사용자에게 알려 주세요.';
          }
        },
        async event({ event }) {
          if (event.type === 'session.deleted') requests.delete(event.properties.info.id);
          if (event.type !== 'session.status') return;
          const { sessionID, status } = event.properties;
          const request = requests.get(sessionID);
          if (request && status.type === 'busy') request.running = true;
          if (request?.running && status.type === 'idle') {
            // A canceled turn can be marked idle while its atomic file write settles.
            await request.result;
            if (requests.get(sessionID) === request) requests.delete(sessionID);
          }
        },
      };
    },
  };
}
