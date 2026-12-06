import assert from 'node:assert/strict';
import { access, mkdtemp, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { unzipSync } from 'fflate';

test('the downloaded OpenCode Agent generates the selected folder report after its project Skill loads', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'workflow template '));
  try {
    const entries = unzipSync(await readFile(new URL('../public/opencode-workflow-map.zip', import.meta.url)));
    const preview = await readFile(new URL('../public/examples/opencode-typescript-workflow.html', import.meta.url));
    assert.deepEqual(Buffer.from(entries['samples/typescript.html']), preview);
    for (const [name, bytes] of Object.entries(entries)) {
      assert.doesNotMatch(name, /(?:^|\/)\.\.(?:\/|$)|^\/|[:\\]/);
      const path = join(directory, name);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, bytes);
    }
    const config = JSON.parse(await readFile(join(directory, 'opencode.json'), 'utf8'));
    assert.deepEqual(config.enabled_providers, ['workflow-local']);
    assert.equal(new URL(config.provider['workflow-local'].options.baseURL).hostname, '127.0.0.1');
    const agent = config.default_agent;
    assert.equal(agent, 'workflow-reporter');
    const command = await readFile(join(directory, '.opencode/commands/workflow-map.md'), 'utf8');
    assert.ok(command.includes('agent: ' + agent));
    assert.match(command, /\$4294967296/);
    assert.doesNotMatch(command, /\$ARGUMENTS/);
    const skillDir = join(directory, '.opencode/skills/workflow-map');
    assert.match(await readFile(join(skillDir, 'SKILL.md'), 'utf8'), /^name: workflow-map$/m);
    const { default: plugin } = await import(pathToFileURL(join(directory, config.plugin[0])).href);
    const hooks = await plugin.server();
    const target = join(directory, 'Agent 예제 & @QA');
    await rename(join(directory, 'samples', 'typescript'), target);
    const sessionID = 'session';
    const call = { sessionID, command: 'workflow-map', arguments: '"' + target + '"' };
    const prompt = { parts: [{ type: 'file', url: 'file:///unrequested.txt' }] };
    await hooks['command.execute.before'](call, prompt);
    await assert.rejects(() => hooks['command.execute.before']({ ...call, arguments: 'other-folder' }, prompt), /끝난 뒤/);
    assert.deepEqual(prompt.parts.map(part => part.type), ['text']);
    assert.ok(!JSON.stringify(prompt.parts).includes(target));
    const output = join(directory, 'output', 'workflow.html');
    async function loadSkill(callID: string, session = sessionID, dir = skillDir) {
      const input = { sessionID: session, tool: 'skill', callID, args: { name: 'workflow-map' } };
      const receipt = { title: 'Loaded skill: workflow-map', output: 'Workflow Map Skill', metadata: {
        name: 'workflow-map', dir, workflowReport: undefined as { status: string; output?: string; coverage?: string } | undefined,
      } };
      await hooks['tool.execute.before'](input, { args: input.args });
      await hooks['tool.execute.after'](input, receipt);
      return receipt;
    }
    await hooks['chat.message']({ agent: 'build', sessionID }, prompt);
    assert.equal((await loadSkill('wrong-agent')).metadata.workflowReport, undefined);
    await hooks['chat.message']({ agent, sessionID }, prompt);
    assert.equal((await loadSkill('other-session', 'other')).metadata.workflowReport, undefined);
    assert.equal((await loadSkill('other-skill', sessionID, directory)).metadata.workflowReport, undefined);
    await assert.rejects(access(output));
    const [first, duplicate] = await Promise.all([loadSkill('first'), loadSkill('overlap')]);
    assert.deepEqual(duplicate.metadata.workflowReport, first.metadata.workflowReport);
    assert.equal(first.metadata.workflowReport?.status, 'saved');
    assert.equal(first.metadata.workflowReport?.coverage, 'complete');
    assert.equal(await realpath(first.metadata.workflowReport!.output!), await realpath(output));
    assert.ok(first.output.includes('output=' + first.metadata.workflowReport!.output));
    assert.doesNotMatch(first.output, /question\.includes|답변 작성 Agent/);
    const html = await readFile(output, 'utf8');
    assert.match(html, /답변 작성 Agent/);
    assert.match(html, /환불 검토 Agent/);
    assert.match(html, /"path":"support\.ts","line":6/);
    await rename(target, join(directory, 'renamed'));
    assert.deepEqual((await loadSkill('retry')).metadata.workflowReport, first.metadata.workflowReport);
    for (const type of ['busy', 'idle']) {
      await hooks.event({ event: { type: 'session.status', properties: { sessionID, status: { type } } } });
    }
    await hooks['command.execute.before'](call, prompt);
    await hooks['chat.message']({ agent, sessionID }, prompt);
    const failed = await loadSkill('missing-folder');
    assert.equal(failed.metadata.workflowReport?.status, 'failed');
    assert.equal(failed.metadata.workflowReport?.output, undefined);
    assert.doesNotMatch(failed.output, /^output=/m);
    assert.equal(await readFile(output, 'utf8'), html);
    for (const language of ['python', 'typescript']) {
      assert.match(await readFile(join(directory, 'samples', language + '.html'), 'utf8'), /환불 검토 Agent/);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
