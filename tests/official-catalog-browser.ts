import assert from 'node:assert/strict';
import { existsSync, realpathSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, expect, type BrowserContext, type Page } from '@playwright/test';
import { createBlock, type Graph } from '../src/domain';
import { registerBrowserAccount } from './browser-account';

const baseURL = process.env.STUDIO_TEST_URL;
const testDir = process.env.STUDIO_TEST_DATA_DIR;
const adminId = process.env.STUDIO_TEST_CATALOG_ADMIN_ID;
assert.ok(baseURL && testDir && adminId && /^official-catalog-test-[\da-f-]{36}$/u.test(adminId), '공식 목록 시험은 관리자 계정을 구성한 격리 서버에서 실행하세요.');
assert.equal(new URL(baseURL).hostname, '127.0.0.1');
const testDatabaseDir = realpathSync(testDir);
assert.ok(dirname(testDatabaseDir) === realpathSync(tmpdir()) && basename(testDatabaseDir).startsWith('studio-browser-'));

process.env.STUDIO_DATA_DIR = testDatabaseDir;
const { digest, key, now, set } = await import('../src/server/db');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined) });

async function api<T = unknown>(context: BrowserContext, action: string, data: unknown = {}): Promise<T> {
  const response = await context.request.post('/api/studio', { data: { action, data } });
  const body = await response.json();
  assert.ok(response.ok(), action + ' ' + response.status() + ' ' + (body.error ?? ''));
  return body.data;
}

async function signUpAdministrator(context: BrowserContext, url: string, id: string) {
  // Import a disposable guest identity so signup preserves its configured administrator ID.
  const secret = key() + key();
  set('INSERT INTO people(id,created) VALUES(?,?)', id, now());
  set('INSERT INTO sessions VALUES(?,?,?)', digest(secret), id, Date.now() + 60_000);
  await context.addCookies([{ name: 'studio_session', value: secret, url, httpOnly: true }]);
  assert.equal((await registerBrowserAccount(context)).id, id);
  assert.equal((await api<{ admin: boolean }>(context, 'bootstrap')).admin, true);
}

const sharedPages = { agent: '공유 Agent', skill: '공유 도구 및 자료' } as const;
type Kind = keyof typeof sharedPages;

async function navigateToShared(page: Page, kind: Kind) {
  const menu = page.getByRole('button', { name: '작업실 메뉴', exact: true });
  const sharing = page.getByRole('navigation', { name: '작업 화면' }).getByRole('group', { name: '공유', exact: true });
  const destination = sharing.getByRole('button', { name: sharedPages[kind], exact: true });
  await expect(menu.or(destination).first()).toBeVisible();
  if (await menu.isVisible() && await menu.getAttribute('aria-expanded') === 'false') await menu.press('Enter');
  await expect(sharing.getByRole('button', { name: '공식 Agent·Skill', exact: true })).toHaveCount(0);
  await destination.press('Enter');
  await expect(page.getByRole('heading', { name: sharedPages[kind], exact: true })).toBeVisible();
}

function sharedRow(page: Page, kind: Kind, title: string) {
  return page.locator(kind === 'agent' ? '.project-item' : '.rl-assets li')
    .filter({ has: page.getByText(title, { exact: true }) });
}

function openSharedRow(page: Page, kind: Kind, title: string) {
  return sharedRow(page, kind, title).getByRole('button').filter({ has: page.getByText(title, { exact: true }) });
}

function sharedSearch(page: Page, kind: Kind) {
  return page.getByLabel(kind === 'agent' ? '이름·용도 검색' : '검색', { exact: true });
}

function officialOnly(page: Page) {
  return page.getByRole('checkbox', { name: '공식만 보기', exact: true });
}

async function openOfficialManagement(page: Page) {
  const summary = page.getByText('공식 목록 관리', { exact: true });
  const panel = page.locator('details').filter({ has: summary });
  if (await panel.getAttribute('open') === null) await summary.click();
  return panel;
}

async function addCatalogItem(page: Page, kind: Kind, id: string, title: string, description: string) {
  await navigateToShared(page, kind);
  await openOfficialManagement(page);
  const candidate = page.getByLabel('게시된 항목', { exact: true });
  await candidate.selectOption(id);
  await page.getByLabel('한 줄 소개', { exact: true }).fill(description);
  await page.getByRole('button', { name: '목록에 올리기', exact: true }).click();
  const row = sharedRow(page, kind, title);
  await expect(row.getByText('공식', { exact: true })).toBeVisible();
  await expect(row).toContainText(description);
}

type Project = { id: string; revision: number; graph: Graph; title: string; mine: boolean; visibility: string };

async function publish(context: BrowserContext, title: string, graph: Graph) {
  const project = await api<Project>(context, 'project.create', { title, graph });
  const version = await api<{ number: number }>(context, 'versions.save', { id: project.id, revision: project.revision });
  await api(context, 'versions.publish', { id: project.id, version: version.number, visibility: 'public' });
  return project;
}

const answer = '회의록 작성 기준은 결정과 후속 작업을 구분하는 것입니다.';
const sharedGraph: Graph = {
  nodes: [
    createBlock('input.user_request', { id: 'ask' }),
    createBlock('resource.context', { id: 'rules', config: { content: answer } }),
    createBlock('output.answer', { id: 'answer' }),
  ],
  edges: [
    { id: 'flow', from: 'ask', to: 'answer', kind: 'flow', out: 'next', input: 'in' },
    { id: 'text', from: 'rules', to: 'answer', kind: 'data', out: 'value', input: 'input' },
  ],
};
const destinationGraph: Graph = {
  nodes: [
    createBlock('input.user_request', { id: 'ask' }),
    createBlock('agent.task', { id: 'writer', title: '회의 기록 담당' }),
    createBlock('output.answer', { id: 'answer' }),
  ],
  edges: [
    { id: 'start', from: 'ask', to: 'writer', kind: 'flow', out: 'next', input: 'in' },
    { id: 'finish', from: 'writer', to: 'answer', kind: 'flow', out: 'next', input: 'in' },
  ],
};

async function runSharedAgent(page: Page, title: string) {
  const useAgent = sharedRow(page, 'agent', title).getByRole('button', { name: 'Agent 사용', exact: true });
  await useAgent.press('Enter');
  const run = page.getByRole('dialog', { name: title, exact: true });
  await expect(run.getByLabel('Agent에게 보낼 질문')).toBeVisible();
  await run.getByLabel('Agent에게 보낼 질문').fill('회의록 기준이 무엇인가요?');
  const submitted = page.waitForResponse(response => response.url().endsWith('/api/studio') && response.request().postDataJSON()?.action === 'run.start');
  await run.getByRole('button', { name: '질문 실행', exact: true }).click();
  const response = await submitted;
  assert.ok(response.ok(), '공유 Agent 질문을 접수하지 못했습니다.');
  const runRequest = response.request().postDataJSON().data;
  assert.equal(runRequest.mode, 'live');
  assert.equal((await response.json()).data.version, 1);
  await expect(run.locator('.run-output')).toHaveText(answer, { timeout: 20_000 });
  await page.keyboard.press('Escape');
  await expect(run).toHaveCount(0);
  await expect(useAgent).toBeFocused();
}

async function attachSharedSkill(page: Page, context: BrowserContext, destination: Project, skill: { id: string; name: string }) {
  await sharedRow(page, 'skill', skill.name).getByRole('button', { name: '내 Workflow에 연결', exact: true }).click();
  const picker = page.getByRole('dialog', { name: '프로젝트 선택', exact: true });
  await picker.getByRole('button', { name: new RegExp(destination.title) }).click();
  const connect = page.getByRole('dialog', { name: '자료를 연결할 블록', exact: true });
  await expect(connect.getByLabel('연결할 블록')).toHaveValue('writer');
  await connect.getByRole('button', { name: '선택한 판 연결', exact: true }).click();
  await expect(connect).toHaveCount(0);
  await page.keyboard.press('Control+s');
  await expect.poll(async () => {
    const { graph } = await api<Project>(context, 'project.open', { id: destination.id });
    const pin = graph.nodes.find(node => node.type === 'instruction.skill' && node.config.assetId === skill.id);
    return Boolean(pin?.config.version === 1 && graph.edges.some(edge =>
      edge.kind === 'reference' && edge.from === pin.id && edge.to === 'writer' && edge.input === 'skill'));
  }).toBe(true);
}

async function checkCompactSharing(page: Page, width: number, agent: string, skill: string) {
  await page.goto('/');
  for (const [kind, title, action, dialogName] of [
    ['agent', agent, 'Agent 사용', agent], ['skill', skill, '내 Workflow에 연결', '프로젝트 선택'],
  ] as const) {
    await navigateToShared(page, kind);
    await officialOnly(page).focus();
    await page.keyboard.press('Space');
    await expect(officialOnly(page)).toBeChecked();
    await openSharedRow(page, kind, title).focus();
    await page.keyboard.press('Tab');
    const button = sharedRow(page, kind, title).getByRole('button', { name: action, exact: true });
    await expect(button).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: dialogName, exact: true });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
}

async function checkOfficialFilter(page: Page, kind: Kind, title: string, otherTitle: string, searchTerm: string) {
  await navigateToShared(page, kind);
  const official = sharedRow(page, kind, title);
  const regular = sharedRow(page, kind, otherTitle);
  await expect(official.getByText('공식', { exact: true })).toBeVisible();
  await expect(regular).toBeVisible();
  await expect(regular.getByText('공식', { exact: true })).toHaveCount(0);
  await expect(regular.getByRole('button', {
    name: kind === 'agent' ? 'Agent 사용' : '내 Workflow에 연결', exact: true,
  })).toBeEnabled();
  await officialOnly(page).check();
  await expect(official).toBeVisible();
  await expect(regular).toHaveCount(0);
  const search = sharedSearch(page, kind);
  await search.fill('일치하지 않는 검색어');
  await expect(official).toHaveCount(0);
  await search.fill(searchTerm);
  await expect(official).toBeVisible();
  await search.clear();
  await officialOnly(page).uncheck();
  await expect(regular).toBeVisible();
}

async function checkReceivedResourceTab(page: Page) {
  const publicTab = page.getByRole('tab', { name: '모두에게 공개', exact: true });
  const receivedTab = page.getByRole('tab', { name: '직접 받은 자료', exact: true });
  await officialOnly(page).check();
  await publicTab.press('ArrowRight');
  await expect(receivedTab).toHaveAttribute('aria-selected', 'true');
  await expect(officialOnly(page)).toHaveCount(0);
  await expect(page).toHaveURL(url => !url.searchParams.has('official'));
  await receivedTab.press('ArrowLeft');
  await expect(publicTab).toHaveAttribute('aria-selected', 'true');
  await expect(officialOnly(page)).not.toBeChecked();
}

try {
  const admin = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
  const reader = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 } });
  await signUpAdministrator(admin, baseURL, adminId);
  await registerBrowserAccount(reader);

  const agent = await publish(admin, '공식 회의록 Agent', sharedGraph);
  const draft = structuredClone(sharedGraph);
  draft.nodes.find(node => node.id === 'rules')!.config.content = '게시하지 않은 새 규정';
  await api(admin, 'project.save', { id: agent.id, title: agent.title, revision: agent.revision, graph: draft });
  const skill = await api<{ id: string; name: string }>(admin, 'asset.save', {
    name: '공식 회의록 Skill', kind: 'skill', payload: { content: '결정과 후속 작업을 항목별로 정리하세요.' },
  });
  await api(admin, 'asset.share', { id: skill.id, visibility: 'public', version: 1 });
  const nonCatalog = await publish(reader, '일반 공개 Agent', sharedGraph);
  const ordinarySkill = await api<{ id: string; name: string }>(reader, 'asset.save', {
    name: '일반 공개 Skill', kind: 'skill', payload: { content: '업무 제목을 정리하세요.' },
  });
  await api(reader, 'asset.share', { id: ordinarySkill.id, visibility: 'public', version: 1 });
  const destination = await api<Project>(reader, 'project.create', { title: '나의 회의 기록', graph: destinationGraph });
  const forbidden = await reader.request.post('/api/studio', { data: {
    action: 'officialCatalog.set', data: { kind: 'agent', id: nonCatalog.id, listed: true, description: '일반 공개 원본' },
  } });
  assert.equal(forbidden.status(), 403);

  const adminPage = await admin.newPage();
  await adminPage.goto('/');
  await addCatalogItem(adminPage, 'agent', agent.id, agent.title, '의사결정 기록을 바로 정리합니다.');
  await runSharedAgent(adminPage, agent.title);
  await addCatalogItem(adminPage, 'skill', skill.id, skill.name, '담당 업무와 후속 기한을 추출합니다.');

  const page = await reader.newPage();
  await page.goto('/?view=official-catalog');
  await expect(page).toHaveURL(url => url.searchParams.get('view') === 'shared');
  await expect(page.getByRole('heading', { name: sharedPages.agent, exact: true })).toBeVisible();
  await expect(officialOnly(page)).toBeChecked();
  await expect(sharedRow(page, 'agent', agent.title)).toBeVisible();
  await expect(sharedRow(page, 'agent', nonCatalog.title)).toHaveCount(0);
  await officialOnly(page).uncheck();

  await page.goto('/?view=official-catalog&asset=' + skill.id + '&edition=1');
  await expect(page).toHaveURL(url => url.searchParams.get('view') === 'shared-assets' && url.searchParams.get('edition') === '1');
  await expect(page.getByRole('heading', { name: skill.name, exact: true })).toBeVisible();
  await page.getByRole('button', { name: '← 공유 도구 및 자료', exact: true }).click();
  await expect(officialOnly(page)).toBeChecked();
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await checkOfficialFilter(page, 'agent', agent.title, nonCatalog.title, '의사결정');
    await expect(page.getByText('공식 목록 관리', { exact: true })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await checkOfficialFilter(page, 'skill', skill.name, ordinarySkill.name, '후속 기한');
    await expect(page.getByText('공식 목록 관리', { exact: true })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await checkReceivedResourceTab(page);

  await navigateToShared(page, 'agent');
  await runSharedAgent(page, agent.title);
  await openSharedRow(page, 'agent', agent.title).click();
  const detail = page.getByRole('dialog', { name: agent.title, exact: true });
  await detail.getByRole('button', { name: '내 사본 만들기', exact: true }).click();
  await expect(page).toHaveURL(url => Boolean(url.searchParams.get('edit')));
  const copy = (await api<Project[]>(reader, 'project.list')).find(project => project.title === agent.title + ' 사본');
  assert.ok(copy?.mine && copy.id !== agent.id && copy.visibility === 'private');

  await page.setViewportSize({ width: 1280, height: 900 });
  await navigateToShared(page, 'skill');
  await attachSharedSkill(page, reader, destination, skill);
  await navigateToShared(page, 'skill');
  await page.getByLabel('종류', { exact: true }).selectOption('skill');
  await officialOnly(page).check();
  await sharedSearch(page, 'skill').fill('후속 기한');
  await openSharedRow(page, 'skill', skill.name).click();
  await page.getByRole('button', { name: '← 공유 도구 및 자료', exact: true }).click();
  await expect(officialOnly(page)).toBeChecked();
  await expect(sharedSearch(page, 'skill')).toHaveValue('후속 기한');
  await expect(page.getByLabel('종류', { exact: true })).toHaveValue('skill');
  await openSharedRow(page, 'skill', skill.name).click();
  await page.getByRole('button', { name: '내 사본 만들기', exact: true }).click();
  await expect(page.getByRole('heading', { name: skill.name + ' 사본', exact: true })).toBeVisible();
  const skillCopy = (await api<{ id: string; name: string; visibility: string }[]>(reader, 'asset.list'))
    .find(item => item.name === skill.name + ' 사본');
  assert.ok(skillCopy && skillCopy.id !== skill.id && skillCopy.visibility === 'private');

  await page.setViewportSize({ width: 720, height: 900 });
  await checkCompactSharing(page, 720, agent.title, skill.name);
  // A 1280px desktop window has a 640 CSS px viewport at 200% zoom.
  const zoom = await browser.newContext({ baseURL, storageState: await reader.storageState(),
    viewport: { width: 640, height: 450 }, deviceScaleFactor: 2 });
  try {
    const zoomPage = await zoom.newPage();
    await checkCompactSharing(zoomPage, 640, agent.title, skill.name);
    assert.equal(await zoomPage.evaluate(() => window.devicePixelRatio), 2);
  } finally {
    await zoom.close();
  }
  await page.setViewportSize({ width: 1280, height: 900 });

  for (const [kind, id, title] of [['agent', agent.id, agent.title], ['skill', skill.id, skill.name]] as const) {
    await navigateToShared(adminPage, kind);
    const panel = await openOfficialManagement(adminPage);
    await panel.getByLabel('공식 지정된 항목', { exact: true }).selectOption(id);
    await panel.getByRole('button', { name: '목록에서 내리기', exact: true }).click();
    await expect(sharedRow(adminPage, kind, title)).toBeVisible();
    await expect(sharedRow(adminPage, kind, title).getByText('공식', { exact: true })).toHaveCount(0);
    const refresh = page.waitForResponse(response => response.url().endsWith('/api/studio') &&
      response.request().postDataJSON()?.action === 'officialCatalog.list');
    await navigateToShared(page, kind);
    assert.ok((await refresh).ok(), '공유 화면에서 공식 목록을 갱신해야 합니다.');
    await officialOnly(page).check();
    await expect(sharedRow(page, kind, title)).toHaveCount(0);
    await officialOnly(page).uncheck();
    await expect(sharedRow(page, kind, title)).toBeVisible();
    await expect(sharedRow(page, kind, title).getByText('공식', { exact: true })).toHaveCount(0);
  }
  await page.goto('/?agent=' + agent.id);
  await expect(page.getByRole('dialog', { name: agent.title, exact: true }).getByRole('button', { name: 'Agent 사용', exact: true })).toBeEnabled();
  await page.goto('/?asset=' + skill.id + '&edition=1');
  await expect(page.getByRole('heading', { name: skill.name, exact: true })).toBeVisible();
  console.log('PASS: 공유 화면의 공식 표시·검색·필터·관리, 기존 주소, Agent 게시판 실행·사본, Skill 판 연결·사본 (1280px·1440px·720px 분할 창·200% 확대 유효 뷰포트)');
} finally {
  await browser.close();
}
