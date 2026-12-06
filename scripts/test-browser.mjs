import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { randomUUID } from 'node:crypto';

const require = createRequire(import.meta.url);
let supervisor;
let isolated;
const inherited = process.env.STUDIO_TEST_URL;
const catalogOnly = process.argv.includes('--official-catalog');
const localFlowsOnly = process.argv.includes('--local-flows');
const live = !catalogOnly && process.argv.includes('--live');
const testConnectorCredential = 'shared-regression-fixture';
function started(args, env = process.env, ipc = false) {
  return spawn(process.execPath, args, {
    env,
    stdio: ipc ? ['ignore', 'inherit', 'inherit', 'ipc'] : 'inherit',
    windowsHide: true,
  });
}
async function successful(args, env) {
  const child = started(args, env);
  const [status, signal] = await once(child, 'exit');
  if (status !== 0)
    throw Error(
      '검증 명령 실패 (' + (signal || status) + '): ' + args.join(' ')
    );
}
async function port() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const assigned = server.address().port;
  await new Promise((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve()))
  );
  return assigned;
}
try {
  let url = inherited;
  let catalogAdmin = process.env.STUDIO_TEST_CATALOG_ADMIN_ID;
  if (!url) {
    await successful(
      [require.resolve('next/dist/bin/next'), 'build', '--webpack'],
      { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }
    );
    isolated = await mkdtemp(join(tmpdir(), 'studio-browser-'));
    catalogAdmin = 'official-catalog-test-' + randomUUID();
    const webPort = await port();
    let mcpPort = await port();
    while (mcpPort === webPort) mcpPort = await port();
    url = 'http://127.0.0.1:' + webPort;
    const serviceEnv = {
      ...process.env,
      PORT: String(webPort),
      STUDIO_MCP_PORT: String(mcpPort),
      STUDIO_DATA_DIR: isolated,
    };
    if (!live)
      Object.assign(serviceEnv, {
        STUDIO_DISABLE_MODEL: '1',
        STUDIO_CONNECTOR_GALLERY_FIXTURE: testConnectorCredential,
        STUDIO_ADMIN_IDS: catalogAdmin,
        OPENAI_API_KEY: '',
        OPENAI_MODEL: '',
      });
    supervisor = started(
      ['scripts/start.mjs', '--production'],
      serviceEnv,
      true
    );
    const deadline = Date.now() + 60000;
    for (;;) {
      if (supervisor.exitCode !== null || supervisor.signalCode !== null)
        throw Error('격리 시험 서버가 종료되었습니다.');
      try {
        const response = await fetch(url + '/login', {
          signal: AbortSignal.timeout(1500),
        });
        if (response.ok) break;
      } catch {}
      if (Date.now() >= deadline)
        throw Error('격리 시험 서버를 시작할 수 없습니다.');
      await wait(300);
    }
  }
  const env = {
    ...process.env, STUDIO_TEST_URL: url,
    ...(isolated ? { STUDIO_TEST_DATA_DIR: isolated } : {}),
    ...(catalogAdmin ? { STUDIO_TEST_CATALOG_ADMIN_ID: catalogAdmin } : {}),
  };
  const scripts = localFlowsOnly ? ['local-flows-browser', 'editor-flow-diagram-browser'] : catalogOnly ? ['official-catalog-browser'] : live
    ? ['live-service', 'live-tool-approval']
    : [
        'browser-smoke',
        'run-recovery-browser',
        'agent-decisions-browser',
        'creation-sharing-browser',
        'home-lesson-browser',
        'local-flows-browser',
        'editor-flow-diagram-browser',
        'multi-skill-lessons-browser',
        'internal-training-change-notice-browser',
        'release-change-review-browser',
        'purchase-budget-reservation-browser',
        'release-review-cycle-browser',
        'weekly-operations-review-browser',
        'management-report-browser',
        'data-presentation-browser',
        'wafer-metrology-comparison-browser',
        'process-metrology-issue-browser',
        'equipment-return-starters-browser',
        'equipment-inspection-starters-browser',
        'equipment-inspection-catalog-browser',
        'equipment-inspection-example-browser',
        'equipment-inspection-recovery-catalog-browser',
        'equipment-inspection-recovery-example-browser',
        'equipment-return-browser',
        'equipment-return-cases-browser',
        'equipment-relending-agreement-browser',
        'web-design-catalog-browser',
        'web-design-example-browser',
        'workflow-guide-browser',
        'external-skill-guides-browser',
        'guide-visuals-browser',
        'beginner-reference-browser',
        'lesson-run-context-browser',
        'optional-practice-browser',
        'dynamic-policy-browser',
        'library-visit-browser',
        'editor-focus-proposal-browser',
        'editor-contracts-browser',
        'agent-scope-browser',
        'agent-export-browser',
        'editor-source-navigation-browser',
        'canvas-editing-browser',
        'canvas-keyboard-browser',
        'canvas-zoom-browser',
        'canvas-placement-names-browser',
        'canvas-copy-browser',
        'canvas-connection-edit-browser',
        'canvas-placement-path-browser',
        'canvas-gesture-browser',
        'canvas-wire-browser',
        'canvas-history-browser',
        'engine-run-browser',
        'run-case-conversation-browser',
        'decision-csv-browser',
        'editor-repair-browser',
        'resource-library-browser',
        'shared-resource-gallery-browser',
        ...(catalogAdmin && env.STUDIO_TEST_DATA_DIR ? ['official-catalog-browser'] : []),
        ...(env.STUDIO_TEST_DATA_DIR ? ['shared-mcp-copy-browser'] : []),
        'trigger-browser',
      ];
  for (const script of scripts) {
    const testEnv = isolated && script === 'shared-mcp-copy-browser'
      ? {...env, STUDIO_CONNECTOR_GALLERY_FIXTURE: testConnectorCredential} : env;
    await successful(['--import', 'tsx', 'tests/' + script + '.ts'], testEnv);
  }
} finally {
  if (
    supervisor &&
    supervisor.exitCode === null &&
    supervisor.signalCode === null
  ) {
    const closed = once(supervisor, 'exit');
    supervisor.send('stop');
    await closed;
  }
  if (isolated) {
    const target = await realpath(isolated);
    if (
      dirname(target) !== (await realpath(tmpdir())) ||
      !basename(target).startsWith('studio-browser-')
    )
      throw Error('시험 자료 경로를 확인하세요.');
    await rm(target, {
      recursive: true,
      force: true,
      maxRetries: 4,
      retryDelay: 200,
    });
  }
}
