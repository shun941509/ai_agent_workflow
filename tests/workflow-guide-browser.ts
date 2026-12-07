import assert from 'node:assert/strict';
import {isIntroExampleAnswer} from '../src/domain/intro-example-answer';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, expect, type Locator, type Page, type Request } from '@playwright/test';
import { levels, palette, type Graph } from '../src/domain';
import { executeGraph, type EngineResult, type ModelInput } from '../src/engine';
import { registerBrowserAccount } from './browser-account';
import { guideHelp, guideSteps, libraryQuestion as question } from '../src/ui/guide/content';
import { templateOutcomes } from '../src/ui/guide/template-outcomes';
import { libraryTemplates as templates } from '../src/domain/templates';
import {workDocuments} from '../src/domain/work-documents';

const baseURL = process.env.STUDIO_TEST_URL;
if (!baseURL) throw Error('격리 시험용 작업실 주소가 필요합니다.');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined),
});
const answer = '회원증을 만들 때는 본인 신분증만 있으면 됩니다.';
const optionalId = '신분증 지참은 선택 사항입니다.';
const citation = '회원증을 처음 만들 때는 신분증을 가져오세요.';
const changedInstruction = '답을 쓰고 다음 줄에 안내문의 근거 문장을 그대로 인용하세요.';

async function expandDetails(guide: Locator, label: string) {
  const summary = guide.locator('summary').filter({hasText:label});
  await expect(summary).toBeVisible();
  if (await summary.locator('..').getAttribute('open') === null) await summary.press('Enter');
  await expect(summary.locator('..')).toHaveJSProperty('open', true);
}

async function openGuideMenu(guide: Locator) {
  const toggle = guide.getByRole('button', {name:/가이드 목차/});
  if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.press('Enter');
  const menu = guide.getByRole('navigation', {name:'가이드 메뉴', exact:true});
  await expect(menu).toBeVisible();
  return menu;
}

async function chooseChapter(guide: Locator, name: string) {
  const menu = await openGuideMenu(guide);
  await menu.getByRole('link', {name, exact:true}).press('Enter');
  await expect(menu).toBeHidden();
}

async function practiceSteps(guide: Locator) {
  const steps = guide.getByRole('navigation', {name:'첫 실습 단계'});
  if (!await steps.isVisible()) await expandDetails(guide, '편집기에서 따라 하기');
  return steps;
}

async function verifyGuideSearch(page: Page, guide: Locator) {
  const opener = guide.getByRole('button', { name: '가이드 검색', exact: true });
  const dialog = page.getByRole('dialog', { name: '가이드 검색' });
  const field = dialog.getByRole('searchbox');
  await opener.press('Enter');
  await expect(field).toBeFocused();
  await field.fill('존재하지않는단어');
  await expect(dialog.getByRole('status')).toHaveText('검색 결과 0개');
  await dialog.getByRole('button', {name:'검색어 지우기'}).press('Enter');
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  const story = guide.getByRole('region', {name:'도서관 안내 데스크'});
  await story.getByRole('button', {name:'이용규정 펼치기'}).press('Enter');
  await expect(story.getByRole('heading', {level:2})).toHaveText(citation);
  await opener.press('Enter');
  await dialog.getByRole('link', {name:new RegExp(guideSteps[0].title)}).press('Enter');
  await expect(guide.getByRole('heading', {name:guideSteps[0].title})).toBeFocused();
  await expect(story.getByRole('button', {name:'이용규정 펼치기'})).toBeVisible();
  await opener.press('Enter');
  await field.fill('실행 실패');
  const issue = guideHelp.find(item => item.id === 'run')!;
  const link = dialog.getByRole('link', {name:new RegExp(issue.title)});
  const target = new URL((await link.getAttribute('href'))!, page.url());
  assert.equal(target.searchParams.get('issue'), 'run');
  await link.press('Enter');
  await expect(guide.getByRole('heading', {name:issue.title})).toBeFocused();
  await expect(page).toHaveURL(url => url.searchParams.get('from') === 'guide');
  await chooseChapter(guide, '처음 시작하기');
}

async function verifyNoviceLanding(page: Page, guide: Locator) {
  const quick = guide.getByRole('region', {name:'예제를 연 뒤 따라 할 세 단계'});
  const compare = guide.getByRole('region', {name:'질문을 구체적으로 쓰는 법'});
  const faq = guide.getByRole('region', {name:'첫 실습에서 자주 묻는 질문'});
  await expect(guide.getByRole('heading', {name:guideSteps[0].title, exact:true})).toBeVisible();
  await expandDetails(guide, '첫 실습 질문 모아 보기');
  await expect(compare.getByRole('group', {name:'넓게 물었을 때'})).toContainText('방문 목적');
  const specific = compare.getByRole('group', {name:'준비물을 지정했을 때'});
  await expect(specific).toContainText(question);
  await expect(specific).toContainText('신분증');
  await expect(compare).toContainText(citation);
  await expandDetails(guide, '편집기에서 따라 하기');
  const pictures = quick.getByRole('img');
  await expect(pictures).toHaveCount(3);
  for (const [index, file] of ['quick-open.webp', 'quick-question.webp', 'quick-answer.webp'].entries()) {
    const picture = pictures.nth(index);
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((img:HTMLImageElement) =>
      img.complete && img.naturalWidth > 0 && img.alt.trim().length > 0
    )).toBe(true);
    assert.ok((await picture.getAttribute('src'))?.endsWith('/' + file));
  }
  const writes: string[] = [];
  const track = (request: Request) => {
    if (!request.url().endsWith('/api/studio') || request.method() !== 'POST') return;
    const {action} = request.postDataJSON();
    if (action === 'run.start' || action === 'project.create') writes.push(action);
  };
  page.on('request', track);
  try {
    const story = guide.getByRole('region', {name:'도서관 안내 데스크'});
    await story.getByRole('button', {name:'이용규정 펼치기'}).press('Enter');
    await story.getByRole('button', {name:'안내원의 답 보기'}).press('Enter');
    await expect(story.getByRole('heading', {level:2})).toContainText('신분증');
    await story.getByRole('button', {name:'처음부터 다시 보기'}).press('Enter');
    for (const [index, label] of ['시험 실행 열기', '질문 보내기', '답변 확인하기'].entries()) {
      await expandDetails(guide, '편집기에서 따라 하기');
      await quick.getByRole('link', {name:label, exact:true}).press('Enter');
      await expect(page).toHaveURL(url => url.searchParams.get('step') === String(index+2));
      await expect(guide.getByRole('heading', {name:guideSteps[index+1].title})).toBeFocused();
      await guide.getByRole('navigation', {name:'첫 실습 단계'}).getByRole('button', {name:/준비 확인/}).press('Enter');
    }
    for (const [title, action, issue] of [
      ['질문을 어디에 입력하나요?', '질문 실행 도움말', 'question'],
      ['답에 나온 준비물을 어떻게 확인하나요?', '자료 원문 도움말', 'source'],
      ['작업 지시를 바꿨는데 답이 그대로예요.', '지시 변경 도움말', 'instruction'],
    ]) {
      await expandDetails(guide, '첫 실습 질문 모아 보기');
      const disclosure = faq.locator('summary').filter({hasText:title});
      await disclosure.press('Enter');
      await faq.getByRole('button', {name:action}).press('Enter');
      await expect(page).toHaveURL(url => url.searchParams.get('section') === 'help' && url.searchParams.get('issue') === issue);
      await expect(page.locator('#guide-help-' + issue)).toBeFocused();
      await chooseChapter(guide, '처음 시작하기');
    }
    await guide.getByRole('link', {name:'다른 업무로 체험하기'}).press('Enter');
    await expect(guide.getByRole('heading', {name:'목적별로 만들기', exact:true})).toBeFocused();
    await expandDetails(guide, '전체 예제에서 고르기');
    await guide.getByRole('radio', {name:'회의록·업무 보고', exact:true}).check();
    await guide.getByRole('button', {name:'이 업무로 설계하기'}).press('Enter');
    const meeting = page.getByRole('dialog', {name:'회의록·업무 보고 설계하기'});
    await expect(meeting.getByRole('textbox', {name:/^회의 메모/})).toHaveValue(workDocuments.find(doc=>doc.id==='meeting-report')!.sample);
    await page.keyboard.press('Escape');
    await expect(meeting).toHaveCount(0);
    await guide.getByRole('radio', {name:'내 자료로 안내하기', exact:true}).check();
    await guide.getByRole('button', {name:'이 템플릿 열기'}).press('Enter');
    const beginner = page.getByRole('dialog', {name:'내 자료로 안내하기'});
    await expect(beginner.getByRole('button', {name:'내 사본으로 시작'})).toBeVisible();
    await expect(page).toHaveURL(url=>url.searchParams.get('lesson')==='beginner');
    await page.keyboard.press('Escape');
    await expect(beginner).toHaveCount(0);
    await page.goBack();
    await expect(guide.getByRole('heading', {name:'목적별로 만들기', exact:true})).toBeVisible();
    await chooseChapter(guide, '처음 시작하기');
    await expect(guide.getByRole('region', {name:'도서관 안내 데스크'})).toBeVisible();
    assert.deepEqual(writes, []);
  } finally {
    page.off('request', track);
  }
}

async function verifyTemplatePreviews(page: Page, guide: Locator) {
  const catalogue = guide.locator('details').filter({has:page.locator('summary').filter({hasText:'전체 예제에서 고르기'})});
  await expect(catalogue).not.toHaveAttribute('open', '');
  await catalogue.locator(':scope > summary').press('Enter');
  const field = '만들고 싶은 결과';
  const optionCount = templates.length + workDocuments.length + 1; // 할 일 앱 요구사항
  const options = guide.getByRole('group', { name: field, exact: true });
  const select = async (lesson: typeof templates[number]) => {
    await options.getByRole('radio', { name: lesson.title, exact: true }).check();
  };
  const getProjects = async () => {
    const result = await page.request.post('/api/studio', { data: { action: 'project.list', data: {} } });
    assert.ok(result.ok());
    return (await result.json()).data;
  };
  const projectsBefore = await getProjects();
  const writes: string[] = [];
  const observeWrites = (request: Request) => {
    if (request.method() !== 'POST' || !request.url().endsWith('/api/studio')) return;
    const { action } = request.postDataJSON();
    if (/^(project\.(create|copy|save)|versions\.(decide|publish|save|restore)|run\.start)$/.test(action)) writes.push(action);
  };
  page.on('request', observeWrites);
  try {
    await expect(options.getByRole('radio')).toHaveCount(optionCount);
    await select(templates[0]);
    const selected = options.getByRole('radio', { name: templates[0].title, exact: true });
    await selected.focus();
    const desktop = page.viewportSize()!;
    await page.setViewportSize({width:800, height:desktop.height});
    await expect(selected).toBeFocused();
    await expect(selected).toBeChecked();
    await page.setViewportSize(desktop);
    await expect(selected).toBeFocused();
    for (const lesson of templates) {
      const radio = options.getByRole('radio', { name: lesson.title, exact: true });
      await expect(radio).toBeChecked();
      const preview = guide.getByRole('region', { name: lesson.title + ' 미리보기', exact: true });
      await expect(preview).toBeVisible();
      await expect(page).toHaveURL(url => url.searchParams.get('section') === 'goals' && !url.searchParams.has('edit'));
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(preview).toContainText(lesson.question);
      await expect(preview).toContainText('예상 결과');
      const outcome = templateOutcomes[lesson.id];
      await expect(preview.getByText(outcome.layout, { exact: true })).toBeVisible();
      await expect(preview.getByText(outcome.condition, { exact: true })).toBeVisible();
      await expect(preview.getByText(outcome.result, { exact: true })).toBeVisible();
      if (lesson.id === 'peer-review' || lesson.id === 'dynamic') {
        const material = lesson.id === 'peer-review' ? '교정 사유 표시 Skill' : '강변도서관 보완 안내문';
        const comparison = lesson.id === 'peer-review' ? '사실 검토 담당의 기록에만' : '평일 오전 11시에 엽니다.';
        await expect(preview.getByText('선택 실습', { exact:true })).toBeVisible();
        await expect(preview.getByRole('listitem').filter({hasText:material})).toBeVisible();
        await expect(preview.getByRole('listitem').filter({hasText:comparison})).toBeVisible();
      }
      const figures = preview.getByRole('figure');
      await expect(figures).toHaveCount(1);
      const outer = figures.first().getByRole('img');
      await outer.scrollIntoViewIfNeeded();
      await expect(outer).toHaveAccessibleName(/\S/);
      await expect.poll(() => outer.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
      const topImage = lesson.id === 'intro' ? 'terms-workflow' : 'goal-' + lesson.id;
      await expect(outer).toHaveAttribute('src', '/guide/captures/' + topImage + '.png');
      const team = lesson.graph.nodes.some(node => node.graph);
      const childLayout = preview.getByText('내부 블록 배치 보기', { exact: true });
      if (team) {
        await childLayout.press('Enter');
        await expect(figures).toHaveCount(2);
        const inner = figures.nth(1).getByRole('img');
        await inner.scrollIntoViewIfNeeded();
        await expect.poll(() => inner.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
        const innerSource = '/guide/captures/goal-' + lesson.id + '-team.png';
        await expect(inner).toHaveAttribute('src', innerSource);
        if (lesson.id === 'dynamic') {
          const enlarge = figures.nth(1).getByRole('button', { name: /확대$/ });
          await enlarge.press('Enter');
          const dialog = page.getByRole('dialog');
          await expect(dialog.getByRole('img')).toHaveAttribute('src', innerSource);
          const viewport = dialog.getByRole('region', {name:'확대한 실습 화면'});
          const original = dialog.getByRole('button', {name:'원본 크기로 보기'});
          if (await original.isVisible()) await original.press('Enter');
          await viewport.evaluate(el => { el.scrollLeft = el.scrollWidth * .7 - el.clientWidth / 2; });
          const horizontalCenter = () => viewport.evaluate(el => (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth);
          const readingPoint = await horizontalCenter();
          await dialog.getByRole('button', { name: '2배로 확대', exact: true }).press('Enter');
          await expect.poll(() => dialog.getByRole('img').evaluate((image: HTMLImageElement) =>
            image.clientWidth / image.naturalWidth)).toBeCloseTo(2, 1);
          await expect.poll(horizontalCenter).toBeCloseTo(readingPoint, 2);
          await page.keyboard.press('Escape');
          await expect(enlarge).toBeFocused();
        }
        await childLayout.press('Enter');
        await expect(figures).toHaveCount(1);
      } else await expect(childLayout).toHaveCount(0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      await radio.press('ArrowRight');
    }
    assert.deepEqual(writes, []);
    assert.deepEqual(await getProjects(), projectsBefore);
    await select(templates.find(lesson => lesson.id === 'library-visit')!);
  } finally {
    page.off('request', observeWrites);
  }
}

async function exercise() {
  const width = 1440;
  const context = await browser.newContext({
    baseURL, viewport: { width, height: 900 },
  });
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(baseURL!).origin });
    await registerBrowserAccount(context);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const dialog = (name: string) => page.getByRole('dialog', { name, exact: true });
    const editor = page.locator('.ws-editor');
    const canvas = editor.locator('.ws-canvas');
    const block = (id: string) => canvas.locator('[data-canvas-block=' + JSON.stringify(id) + ']');
    const guide = page.getByRole('article', { name: 'Workflow 설계 가이드' });
    const sections = guide.getByRole('navigation', { name: '가이드 메뉴', exact: true });
    const steps = guide.getByRole('navigation', { name: '첫 실습 단계' });
    const menuLabels = ['처음 시작하기', '목적별로 만들기', '메뉴별 사용법', '블록·자료 찾아보기', '기능·용어', '문제 해결'];
    const verifyGuideMenu = async (active: string) => {
      await expect(sections).toBeHidden();
      await openGuideMenu(guide);
      await expect(sections.getByRole('link')).toHaveText(menuLabels);
      await expect(sections.getByRole('button')).toHaveCount(0);
      await expect(sections.locator('a[aria-current="page"]')).toHaveText([active]);
      await expect(guide.getByRole('navigation', { name: '가이드 참고 탭', exact: true })).toHaveCount(0);
      await sections.getByRole('link').first().focus();
      await page.keyboard.press('Escape');
      await expect(guide.getByRole('button', {name:/가이드 목차/})).toBeFocused();
      await expect(sections).toBeHidden();
    };
    const goToStep = async (name: string) => (await practiceSteps(guide)).getByRole('button', {name:new RegExp(name)}).press('Enter');
    const coach = page.getByRole('region', { name: '현재 실습 안내', exact: true });
    const coachButton = (name: string) => coach.getByRole('button', { name, exact: true });
    const verifyStep = async (title: string) => {
      await expect(coach.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await expect(coach.getByText('완료 기준', { exact: true })).toBeVisible();
    };
    const nav = page.getByRole('navigation', { name: '작업 화면' });

    const openGuide = async () => {
      await nav.getByRole('button', { name: '가이드', exact: true }).click();
      await expect(guide).toBeVisible();
      await expect(page).toHaveURL(url => url.searchParams.get('view') === 'guide');
      await expect(dialog('Workflow 설계 가이드')).toHaveCount(0);
    };
    const capture = async (name: string, captureWidth = width) => {
      const directory = process.env.STUDIO_SCREENSHOTS;
      if (!directory) return;
      mkdirSync(directory, { recursive: true });
      await page.screenshot({ path: join(directory, `workflow-guide-${name}-${captureWidth}.png`) });
    };
    const readGraph = async (id: string): Promise<Graph> => {
      const response = await context.request.post('/api/studio', { data: { action: 'project.open', data: { id } } });
      assert.ok(response.ok(), await response.text());
      return (await response.json()).data.graph;
    };
    const projectId = async () => {
      await expect(editor).toBeVisible();
      await expect(page).toHaveURL(/[?&]edit=[^&]+/);
      return new URL(page.url()).searchParams.get('edit')!;
    };

    await page.goto('/');
    await openGuide();
    const openExample = guide.getByRole('button', { name: '예제로 시작하기', exact: true });
    const startBlank = guide.getByRole('button', { name: '빈 설계 시작하기', exact: true });
    // Check the first viewport before a click or keyboard focus scrolls it.
    await expect(openExample).toBeInViewport({ ratio: 1 });
    await expect(guide.getByRole('heading', {level:1})).toBeFocused();
    await expect(guide.getByRole('region', {name:'도서관 안내 데스크'})).toBeVisible();
    await expect(guide.getByRole('button', {name:'이용규정 펼치기'})).toBeInViewport({ratio:1});
    await expect(steps).toBeHidden();
    await expect(guide.getByRole('region', {name:'첫 실습에서 자주 묻는 질문'})).toBeHidden();
    await capture('landing');
    await openGuideMenu(guide);
    const destinations = await sections.getByRole('link').evaluateAll(links => links.map(link => {
      const url = new URL((link as HTMLAnchorElement).href);
      return [url.searchParams.get('view'), url.searchParams.get('section'), url.searchParams.get('step')];
    }));
    assert.deepEqual(destinations, ['start', 'goals', 'menus', 'blocks', 'terms', 'help'].map(id => ['guide', id, '1']));
    await guide.getByRole('button', {name:/가이드 목차/}).press('Enter');
    await verifyGuideMenu('처음 시작하기');
    await expect(startBlank).toHaveCount(0);
    await expandDetails(guide, '편집기에서 따라 하기');
    const overview = guide.getByRole('button', { name: '작업실에서 가이드를 여는 위치 확대' });
    await expect.poll(() => overview.evaluate(element => {
      const img = element.querySelector('img');
      return !!img && img.naturalWidth > 0 && img.clientWidth <= element.clientWidth + 1;
    })).toBe(true);
    await verifyGuideSearch(page, guide);
    await verifyNoviceLanding(page, guide);
    await goToStep('질문 실행');
    await expect(guide.getByRole('heading', { name: guideSteps[2].title })).toBeFocused();
    await expect(guide.getByRole('checkbox')).toHaveCount(0);
    const questionImage = guide.getByRole('img').first();
    await expect.poll(() => questionImage.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    const zoom = guide.getByRole('button', { name: '시험 질문과 실행 버튼 확대' });
    await zoom.press('Enter');
    const enlarged = dialog('시험 질문과 실행 버튼 확대');
    await expect(enlarged.getByRole('img')).toBeVisible();
    await enlarged.getByRole('button', { name: /원본 크기로 보기|화면에 맞추기/ }).press('Enter');
    await enlarged.getByRole('button', { name: '2배로 확대', exact: true }).press('Enter');
    await expect.poll(() => enlarged.getByRole('img').evaluate((img: HTMLImageElement) => img.clientWidth / img.naturalWidth)).toBeCloseTo(2, 1);
    await page.keyboard.press('Escape');
    await expect(zoom).toBeFocused();
    await guide.getByRole('button', { name: '시험 질문 복사', exact: true }).press('Enter');
    await expect(guide.getByRole('status')).toContainText('복사했습니다');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), question);
    await expect(guide.getByRole('checkbox')).toHaveCount(0);
    await guide.getByRole('navigation', { name: '단계 이동' }).getByRole('button', { name: '다음 단계' }).press('Enter');
    await expect(guide.getByRole('heading', { name: guideSteps[3].title })).toBeFocused();
    await expect(page).toHaveURL(url => url.searchParams.get('step') === '4');
    await page.reload();
    await expect(guide.getByRole('heading', { name: guideSteps[3].title })).toBeVisible();
    await guide.locator('summary').filter({hasText:'비교할 규정 원문 보기'}).press('Enter');
    await expect(guide.getByRole('button', { name: '도서관 이용규정의 자료 원문 확대' })).toBeVisible();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    for (const [index, step] of guideSteps.entries()) {
      const number = index + 1;
      await (await practiceSteps(guide)).getByRole('button').nth(index).press('Enter');
      if (number === 1) await expandDetails(guide, '편집기에서 따라 하기');
      const chapter = guide.getByRole('region', { name: step.title, exact: true });
      await expect(chapter.getByText('이 단계에서 막혔을 때', { exact: true })).toBeVisible();
      const tip = chapter.getByText(step.tip, { exact: true });
      await expect(tip).toBeVisible();
      if (number === 3) {
        await tip.scrollIntoViewIfNeeded();
        await capture('question-step-help');
      }
      const issue = guideHelp.find(item => item.id === step.helpId);
      assert.ok(issue, number + '단계의 문제 해결 항목을 찾을 수 있어야 합니다.');
      const globalHelp = (await openGuideMenu(guide)).getByRole('link', {name:'문제 해결', exact:true});
      const helpAddress = new URL(await globalHelp.evaluate(link => (link as HTMLAnchorElement).href));
      assert.equal(helpAddress.searchParams.get('step'), String(number));
      assert.equal(helpAddress.searchParams.has('issue'), false);
      if (number === 3) {
        const [helpTab] = await Promise.all([
          context.waitForEvent('page'), globalHelp.click({ modifiers: ['Control'] }),
        ]);
        try {
          await expect(helpTab).toHaveURL(helpAddress.href);
          await expect(helpTab.getByRole('article', {name:'Workflow 설계 가이드'})).toBeVisible({timeout:20000});
          await expect(helpTab.getByRole('navigation', {name:'문제 상황 바로가기'}).getByRole('link')).toHaveCount(guideHelp.length);
          await expect(helpTab.getByRole('heading', { name: issue.title, exact: true })).toHaveCount(0);
          await expect(chapter).toBeVisible();
        } finally {
          await helpTab.close();
        }
      }
      await guide.getByRole('button', {name:/가이드 목차/}).press('Enter');
      await chapter.getByRole('button', { name:'문제 해결', exact:true }).press('Enter');
      await expect(page).toHaveURL(url => url.searchParams.get('section') === 'help' && url.searchParams.get('from') === 'practice'
        && url.searchParams.get('step') === String(number) && url.searchParams.get('issue') === issue.id);
      const problem = guide.getByRole('region', {name:issue.title, exact:true});
      const heading = problem.getByRole('heading', {name:issue.title, exact:true});
      await expect(heading).toHaveAttribute('id', 'guide-help-' + issue.id);
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport();
      if (number === 3) {
        await page.reload();
        await expect(heading).toBeFocused();
        await expect(heading).toBeInViewport();
        await expect.poll(() => problem.getByRole('img').evaluate((img: HTMLImageElement) =>
          img.complete && img.naturalWidth > 0)).toBe(true);
        await capture('question-troubleshooting');
        const failure = guide.getByRole('navigation', {name:'문제 상황 바로가기'}).getByRole('link', {name:'실행 실패', exact:true});
        const [otherTab] = await Promise.all([context.waitForEvent('page'), failure.click({modifiers:['Control']})]);
        try {
          await expect(otherTab.locator('#guide-help-run')).toBeFocused();
          await otherTab.getByRole('button', {name:'3단계로 돌아가기'}).press('Enter');
          await expect(otherTab.getByRole('heading', {name:step.title})).toBeFocused();
        } finally { await otherTab.close(); }
        await failure.press('Enter');
        await page.reload();
        await expect(guide.locator('#guide-help-run')).toBeFocused();
        await expect(problem).toHaveCount(0);
      }
      await guide.getByRole('button', {name:number + '단계로 돌아가기', exact:true}).press('Enter');
      await expect(page).toHaveURL(url => url.searchParams.get('section') === 'start'
        && url.searchParams.get('step') === String(number) && !url.searchParams.has('issue'));
      await expect(chapter.getByRole('heading', {name:step.title, exact:true})).toBeFocused();
    }
    await goToStep('답변 확인');
    await chooseChapter(guide, '기능·용어');
    await chooseChapter(guide, '문제 해결');
    await expect(page).toHaveURL(url => url.searchParams.get('section') === 'help' && !url.searchParams.has('issue'));
    const helpNav = guide.getByRole('navigation', { name: '문제 상황 바로가기' });
    await verifyGuideMenu('문제 해결');
    assert.equal(guideHelp.length, 6);
    await expect(helpNav.getByRole('link')).toHaveCount(guideHelp.length);
    await expect(guide.getByRole('figure')).toHaveCount(0);
    await expect(guide.getByRole('heading', { name: '해결 확인', level: 4, exact: true })).toHaveCount(0);
    const helpHistory = await page.evaluate(() => window.history.length);
    await capture('troubleshooting');
    for (const item of guideHelp) {
      const region = guide.getByRole('region', { name: item.title, exact: true });
      const heading = region.getByRole('heading', { name: item.title, exact: true });
      const link = helpNav.getByRole('link', { name: item.shortLabel, exact: true });
      const targetId = 'guide-help-' + item.id;
      const address = new URL(await link.evaluate(element => (element as HTMLAnchorElement).href));
      assert.equal(address.searchParams.get('issue'), item.id);
      await link.press('Enter');
      await expect(link).toHaveAttribute('aria-current', 'location');
      await expect(guide.getByRole('figure')).toHaveCount(1);
      await expect(guide.getByRole('heading', {name:'해결 확인', exact:true})).toHaveCount(1);
      await expect(region.locator('ol li:visible')).toHaveText(item.actions);
      await expect(region.getByText(item.success, { exact: true })).toBeVisible();
      await expect(heading).toHaveAttribute('id', targetId);
      await expect(heading).toHaveAttribute('tabindex', '-1');
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport();
      await expect(page).toHaveURL(address.href);
      await expect(guide.getByRole('button', { name: /단계로 돌아가기$/ })).toHaveCount(0);
      const figure = region.getByRole('figure');
      const image = figure.getByRole('img');
      const src = '/guide/captures/' + item.image + '.png';
      await expect(image).toHaveAttribute('src', src);
      await expect(image).toHaveAccessibleName(/\S/);
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(figure.locator('figcaption')).toContainText('실제 제품 화면');
      const enlarge = figure.getByRole('button', { name: /확대$/ });
      await enlarge.press('Enter');
      const expanded = page.getByRole('dialog');
      await expect(expanded.getByRole('img')).toHaveAttribute('src', src);
      await page.keyboard.press('Escape');
      await expect(enlarge).toBeFocused();
      if (item.id === 'question') {
        await guide.getByText('작업실 운영자에게 도움 요청하기', {exact:true}).press('Enter');
        const note = guide.getByRole('textbox', {name:'전달할 문의 내용'});
        const template = await note.inputValue();
        assert.ok(template.includes(item.shortLabel));
        const message = template.replace('[버튼 이름]', '질문 실행');
        await note.fill(message);
        await guide.getByRole('button', {name:'문의 내용 복사'}).press('Enter');
        await expect(guide.getByRole('status')).toContainText('문의 내용을 복사했습니다.');
        const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
        assert.equal(clipboardText.replace(/\r\n/g, '\n'), message);
        await region.getByRole('button', {name:'다른 증상 고르기'}).press('Enter');
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport();
      }
    }
    assert.equal(await page.evaluate(() => window.history.length), helpHistory);
    await chooseChapter(guide, '처음 시작하기');
    await expect(guide.getByRole('heading', { name: guideSteps[3].title })).toBeFocused();
    await chooseChapter(guide, '기능·용어');
    await verifyGuideMenu('기능·용어');
    const glossary = guide.getByRole('group', { name: '그림으로 볼 용어', exact: true });
    const termImages = [
      ['Workflow', 'terms-workflow'], ['Agent', 'terms-agent'], ['블록', 'terms-block'],
      ['연결선', 'terms-connection'], ['자료', 'source-rule'], ['도구', 'terms-tool'],
    ];
    const termTitles = new Set<string>();
    await expect(glossary.getByRole('radio')).toHaveCount(termImages.length);
    const firstTerm = glossary.getByRole('radio', { name: 'Workflow', exact: true });
    const targetId = await firstTerm.getAttribute('aria-controls');
    assert.ok(targetId, '용어 선택이 설명 영역과 연결되어야 합니다.');
    const exampleRegion = guide.locator('[id=' + JSON.stringify(targetId) + ']');
    await firstTerm.focus();
    for (const [name, imageId] of termImages) {
      const term = glossary.getByRole('radio', { name, exact: true });
      await expect(term).toBeChecked();
      await expect(term).toBeFocused();
      await expect(term).toHaveAccessibleDescription(/\S/);
      await expect(term).toHaveAttribute('aria-controls', targetId);
      await expect(exampleRegion.getByRole('heading', { name: '화면에서 찾아보기', exact: true })).toBeVisible();
      const title = (await exampleRegion.getByRole('heading', { level: 3 }).innerText()).trim();
      assert.ok(title && !termTitles.has(title), name + '의 설명 제목을 확인하세요.');
      termTitles.add(title);
      const figure = exampleRegion.getByRole('figure');
      await expect(figure).toHaveCount(1);
      const image = figure.getByRole('img');
      const src = '/guide/captures/' + imageId + '.png';
      await expect(image).toHaveAttribute('src', src);
      await expect(image).toHaveAccessibleName(/\S/);
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((img: HTMLImageElement) =>
        img.complete && img.naturalWidth > 0 && img.clientWidth <= document.documentElement.clientWidth)).toBe(true);
      await expect(figure.locator('figcaption')).toContainText('실제 제품 화면');
      if (name === '연결선') {
        const location = exampleRegion.getByText('캔버스에서 이 선의 위치 보기', { exact: true });
        await location.press('Enter');
        await expect(figure).toHaveCount(2);
        await expect(figure.nth(1).getByRole('img')).toHaveAttribute('src', '/guide/captures/terms-workflow.png');
        await location.press('Enter');
        await expect(figure).toHaveCount(1);
      }
      if (name === '도구') {
        const enlarge = figure.getByRole('button', { name: /확대$/ });
        await enlarge.press('Enter');
        const enlargedTool = page.getByRole('dialog');
        await expect(enlargedTool.getByRole('img')).toHaveAttribute('src', src);
        await enlargedTool.getByRole('button', { name: '2배로 확대', exact: true }).press('Enter');
        await expect.poll(() => enlargedTool.getByRole('img').evaluate((img: HTMLImageElement) =>
          img.clientWidth / img.naturalWidth)).toBeCloseTo(2, 1);
        await page.keyboard.press('Escape');
        await expect(enlarge).toBeFocused();
      }
      await term.press('ArrowRight');
    }
    await expect(firstTerm).toBeChecked();
    await expect(firstTerm).toBeFocused();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await capture('glossary');
    const linkedGallery = guide.getByRole('link', { name: '도서관 방문 준비하기에서 보기', exact: true });
    const toolTerm = glossary.getByRole('radio', { name: '도구', exact: true });
    await toolTerm.check();
    await linkedGallery.press('Enter');
    const libraryTitle = guide.getByRole('heading', { name: '도서관 방문 준비하기', exact: true });
    await expect(libraryTitle).toBeFocused();
    await guide.getByRole('button', { name: '도구 설명으로 돌아가기' }).press('Enter');
    await expect(toolTerm).toBeChecked();
    await expect(linkedGallery).toBeFocused();
    const referenceName = '블록·자료 찾아보기';
    const menuName = '메뉴별 사용법';
    const reference = guide.getByRole('region', { name: referenceName, exact: true });
    const menus = guide.getByRole('region', { name: menuName, exact: true });
    const openReference = async (name: string, target: Locator) => {
      await chooseChapter(guide, name);
      const key = name === referenceName ? 'blocks' : 'menus';
      await expect(page).toHaveURL(url => url.searchParams.get('section') === key);
      await expect(name === referenceName ? menus : reference).toBeHidden();
      await expect(glossary).toBeHidden();
      const heading = target.getByRole('heading', { name, level: 2, exact: true });
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport();
      await verifyGuideMenu(name);
    };
    await expect(menus).toBeHidden();
    await expect(reference).toBeHidden();
    await openReference(menuName, menus);
    const menuTasks = [
      ['새 Agent 만들기', '작업실 홈', '/'],
      ['내 설계로 질문 시험하기', 'Workflow 편집기', '/?view=editor'],
      ['외부 프로젝트의 Agent 흐름 확인하기', '외부 프로젝트 흐름도', '/?view=local-flows'],
      ['예전에 만든 설계 찾기', '내 Agent', '/?view=projects'],
      ['Agent가 읽을 원문 등록하기', '도구 및 자료', '/?view=assets'],
      ['공유받은 Agent에 질문하기', '공유 Agent', '/?view=shared'],
      ['공유받은 자료 연결하기', '공유 도구 및 자료', '/?view=shared-assets'],
      ['완성 예제로 연습하기', '예제 템플릿', '/?view=templates'],
      ['예제 프로젝트 내려받기', '예제 프로젝트', '/?view=example-projects'],
      ['처음부터 따라 해 보기', '가이드', '/?view=guide&section=start&step=1'],
      ['업무에 맞는 Skill 배우기', '외부 Skill 추천', '/?view=skill-guides'],
    ];
    const taskPicker = menus.getByRole('group', {name:'하고 싶은 일'});
    await expect(taskPicker.getByRole('radio')).toHaveCount(menuTasks.length);
    await taskPicker.getByRole('radio').first().focus();
    for (const [task, destination, href] of menuTasks) {
      const choice = taskPicker.getByRole('radio', {name:task, exact:true});
      await expect(choice).toBeChecked();
      await expect(choice).toBeFocused();
      const route = menus.getByRole('region', {name:destination, exact:true});
      await expect(route.getByRole('heading', {name:destination, exact:true})).toBeVisible();
      await expect(route.getByRole('listitem')).toHaveCount(3);
      await expect(route.getByRole('heading', {name:'여기까지 하면'})).toBeVisible();
      await expect(route.getByRole('link', {name:destination + ' 열기'})).toHaveAttribute('href', href);
      await choice.press('ArrowDown');
    }
    await expect(taskPicker.getByRole('radio').first()).toBeChecked();
    await capture('menu-reference');
    const wideMenuWindow = page.viewportSize()!;
    await page.setViewportSize({width:800, height:wideMenuWindow.height});
    const compactTask = menus.getByRole('combobox', {name:'하고 싶은 일'});
    await compactTask.selectOption('assets');
    await expect(menus.getByRole('region', {name:'도구 및 자료',exact:true}).getByRole('link'))
      .toHaveAttribute('href', '/?view=assets');
    await page.setViewportSize(wideMenuWindow);
    await expect(taskPicker.getByRole('radio', {name:'Agent가 읽을 원문 등록하기'})).toBeChecked();
    await openReference(referenceName, reference);
    await page.reload();
    await verifyGuideMenu(referenceName);
    await expect(reference).toBeVisible();
    await capture('block-reference');
    await expect(reference.getByRole('combobox', {name:'체험할 블록·자료'})).toHaveCount(0);
    await expect(reference.getByRole('link', {name:'이름·수준으로 찾기'})).toHaveCount(0);
    await expect(reference.getByRole('region', {name:/ 체험$/})).toHaveCount(0);
    const index = reference.getByRole('region', {name:'블록·자료 색인'});
    const search = index.getByRole('searchbox', { name: '블록·자료 이름 검색' });
    const status = index.getByRole('status');
    const levelsFilter = index.getByRole('group', { name: '블록 추천 수준', exact: true });
    const allLevels = levelsFilter.getByRole('radio', { name: '전체', exact: true });
    const grouped = index.getByRole('heading', { level: 4 });
    const materials = ['참고 자료', 'Skill', '지식 저장소', 'MCP 연결'];
    const groupTitle = (level: typeof levels[number]) =>
      level + '부터 추천 · ' + palette.filter(block => block.level === level).length + '개';
    await expect(allLevels).toBeChecked();
    const showAll = index.getByRole('button', {name:'모든 블록과 자료 보기'});
    await expect(showAll).toHaveAttribute('aria-expanded', 'false');
    await expect(index.locator('dt:visible')).toHaveCount(0);
    await showAll.press('Enter');
    await expect(status).toContainText('설계 블록 32개');
    await expect(status).toContainText('자료 종류 4개');
    await expect(grouped).toHaveText(levels.map(groupTitle));
    await expect(index.locator('dt:visible')).toHaveCount(materials.length + palette.length);
    await expect(index.getByRole('button', {name:/체험 열기$/})).toHaveCount(0);
    for (const block of palette) {
      const title = block.name + ' 그림 설명';
      const opener = index.getByRole('button', {name:title, exact:true});
      await opener.press('Enter');
      const plate = page.getByRole('dialog', {name:title, exact:true});
      await expect(plate.getByRole('heading', {name:'편집기에서 따라 하기'})).toBeVisible();
      await expect(plate.locator('svg[role="img"]')).toBeVisible();
      const photo = plate.locator('img');
      await expect(photo).toHaveAttribute('src', '/guide/blocks/' + block.type + '.webp');
      await expect.poll(() => photo.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      await expect(plate.getByRole('list', {name:'그림 속 위치'}).getByRole('listitem').first()).toBeVisible();
      if (block.type === 'agent.team') {
        await plate.getByRole('button', {name:'팀 열기 후 · 내부 캔버스'}).press('Enter');
        await expect(photo).toHaveAttribute('src', '/guide/blocks/agent.team.inner.webp');
        await expect.poll(() => photo.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
        await expect(plate.getByRole('link', {name:/원본 이미지/})).toHaveAttribute('href', '/guide/blocks/agent.team.inner.webp');
      }
      await page.keyboard.press('Escape');
      await expect(opener).toBeFocused();
    }
    await index.getByRole('button', {expanded:true}).press('Enter');
    await expect(grouped).toHaveCount(0);
    const purposeSearch = index.getByRole('region', {name:'하려는 일로 블록·자료 찾기'});
    for (const [task, keyword] of [['질문 받기','사용자 입력'],['내 규정 읽히기','참고 자료'],
      ['예약 목록 조회하기','도구 사용'],['답변 돌려주기','답변 전달']]) {
      const shortcut = purposeSearch.getByRole('button', {name:task});
      await shortcut.press('Enter');
      await expect(shortcut).toHaveAttribute('aria-pressed','true');
      await expect(search).toHaveValue(keyword);
      await expect(index.locator('dt:visible').filter({hasText:keyword}).first()).toBeVisible();
    }
    await index.getByRole('button', {name:'검색 조건 초기화'}).press('Enter');
    await expect(search).toBeFocused();
    let currentLevel = allLevels;
    for (const level of levels) {
      await currentLevel.press('ArrowRight');
      currentLevel = levelsFilter.getByRole('radio', { name: level, exact: true });
      await expect(currentLevel).toBeChecked();
      await expect(currentLevel).toBeFocused();
      await expect(grouped).toHaveText([groupTitle(level)]);
      await expect(status).toContainText('자료 종류 4개');
      const expected = palette.filter(block => block.level === level).map(block => block.name);
      await expect(index.locator('dt:visible')).toHaveText([...expected, ...materials]);
    }
    await search.fill('내 예약 조회');
    await expect(index.getByText('MCP 연결', { exact: true })).toBeVisible();
    await expect(index.getByText('도서관 예약 조회 MCP', { exact: true })).toBeVisible();
    await expect(index.getByText('내 예약 조회', { exact: true })).toBeVisible();
    await search.fill('MCP');
    await expect(index.getByText('사용하는 블록 · 도구 사용(중급)', {exact:true})).toBeVisible();
    await linkedGallery.press('Enter');
    await page.reload();
    await expect(libraryTitle).toBeFocused();
    await guide.getByRole('button', { name: '블록·자료 검색 결과로 돌아가기' }).press('Enter');
    await expect(linkedGallery).toBeFocused();
    await expect(search).toHaveValue('MCP');
    await expect(levelsFilter.getByRole('radio', {name:'전문가'})).toBeChecked();
    await search.fill('조건 분기');
    await expect(index.getByText('조건 분기', { exact: true })).toHaveCount(0);
    await allLevels.check();
    await expect(search).toHaveValue('조건 분기');
    await expect(index.getByText('조건 분기', { exact: true })).toBeVisible();
    await expect(index.locator('dt').filter({hasText:'조건 분기'}).locator('.ws-block-icon')).toBeVisible();
    await search.fill('Skill');
    await expect(index.getByText('Skill', { exact: true })).toBeVisible();
    await expect(index.getByText('조건 분기', { exact: true })).toBeHidden();
    const expertLevel = levelsFilter.getByRole('radio', { name: '전문가', exact: true });
    await expertLevel.check();
    await openReference(menuName, menus);
    await chooseChapter(guide, '기능·용어');
    await expect(menus).toBeHidden();
    await expect(reference).toBeHidden();
    const materialTerm = glossary.getByRole('radio', { name: '자료', exact: true });
    await materialTerm.check();
    await expect(materialTerm).toBeChecked();
    await openReference(referenceName, reference);
    await expect(search).toHaveValue('Skill');
    await expect(expertLevel).toBeChecked();
    await expect(index.getByText('Skill', { exact: true })).toBeVisible();
    await search.fill('일치 항목 없음 확인');
    await expect(index.getByRole('status')).toContainText('일치하는 항목이 없습니다');
    await index.getByRole('button', {name:'검색 조건 초기화'}).press('Enter');
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
    await expect(allLevels).toBeChecked();
    await showAll.press('Enter');
    await expect(grouped).toHaveText(levels.map(groupTitle));
    const guideWindow = page.viewportSize()!;
    await page.setViewportSize({width:800,height:guideWindow.height});
    await index.getByRole('link', {name:'자료 설명으로 이동',exact:true}).press('Enter');
    const materialHeading = index.getByRole('heading', {name:'도구 및 자료에서 등록하는 자료',level:3});
    await expect(materialHeading).toBeFocused();
    await expect(materialHeading).toBeInViewport();
    await page.setViewportSize(guideWindow);
    await chooseChapter(guide, '목적별로 만들기');
    await verifyGuideMenu('목적별로 만들기');
    await verifyTemplatePreviews(page, guide);
    await capture('template-preview');
    await guide.getByRole('button', { name: '이 템플릿 열기', exact: true }).press('Enter');
    await expect(dialog('도서관 방문 준비하기')).toBeVisible();
    await expect(page).toHaveURL(url => url.searchParams.get('lesson') === 'library-visit');
    await page.reload();
    await expect(dialog('도서관 방문 준비하기')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog('도서관 방문 준비하기')).toBeHidden();
    await openGuide();
    await expect(guide.getByRole('button', { name: '읽던 4단계 이어 보기' })).toBeVisible();
    await chooseChapter(guide, '블록·자료 찾아보기');
    await chooseChapter(guide, '처음 시작하기');
    await page.reload();
    await guide.getByRole('button', { name: '읽던 4단계 이어 보기' }).press('Enter');
    await expect(guide.getByRole('heading', { name: guideSteps[3].title })).toBeFocused();
    await expect(guide.getByRole('checkbox')).toHaveCount(0);
    await guide.getByRole('button', { name: '처음부터 보기' }).press('Enter');
    await expect(guide.getByRole('heading', { name: guideSteps[0].title })).toBeFocused();
    await expect(guide.getByRole('button', { name: /읽던 .*단계 이어 보기/ })).toHaveCount(0);
    await guide.getByRole('button', {name:'이용규정 펼치기'}).press('Enter');
    await guide.getByRole('button', {name:'안내원의 답 보기'}).press('Enter');
    await expect(guide.getByRole('heading', {level:2})).toContainText('신분증');
    await openExample.click();
    const exampleId = await projectId();
    await expect(guide).toBeHidden();
    const original = await readGraph(exampleId);
    const originalInstruction = original.nodes.find(node => node.id === 'agent')?.config.instruction;
    assert.match(String(originalInstruction), /한 문장/);
    await verifyStep('첫 답변 읽기');
    await coachButton('전체 가이드').press('Enter');
    await expect(guide.getByRole('heading', { name: guideSteps[2].title })).toBeVisible();
    await goToStep('지시 바꾸기');
    const reopenExample = guide.getByRole('button', { name: '예제 편집기 열기', exact: true });
    await reopenExample.press('Enter');
    assert.equal(await projectId(), exampleId);
    await verifyStep('작업 지시 바꾸기');
    await expect(coach.getByText('비교할 첫 답변이 필요합니다', { exact: true })).toBeVisible();
    await coachButton('전체 가이드').press('Enter');
    await expect(page).toHaveURL(url => url.searchParams.get('view') === 'guide' && url.searchParams.get('step') === '5');
    await page.reload();
    await expect(guide.getByRole('heading', { name: guideSteps[4].title })).toBeVisible();
    await reopenExample.press('Enter');
    await coachButton('첫 답변 읽기로 이동').press('Enter');
    await verifyStep('첫 답변 읽기');
    await expect(canvas).toBeInViewport();
    await capture('coach-example');

    const practiceIds = new Set([exampleId]);
    const attempts: { project: string; input: string; conversation?: string; instruction: unknown }[] = [];
    const modelCalls: ModelInput[] = [];
    const fixtureRun = (index: number, input: string, result: EngineResult, isExampleAnswer: boolean) => ({
      id: 'guide-run-' + index, conversation: 'guide-conversation-' + index, state: result.status, mode: 'test', input,
      output: result.output, events: result.events, error: result.error, isExampleAnswer,
      created: '2026-01-01T00:00:0' + index + '.000Z', updated: '2026-01-01T00:00:0' + index + '.000Z',
    });
    const runs: ReturnType<typeof fixtureRun>[] = [];
    // Run the saved graph through the engine with a deterministic model instead of the live worker.
    await page.route('**/api/studio', async route => {
      const { action, data } = route.request().postDataJSON();
      if (!practiceIds.has(data?.id)) return route.continue();
      if (action === 'run.get') return route.fulfill({ json: { data: runs.find(run => run.id === data.runId) } });
      if (action === 'run.inputFiles' && runs.some(run => run.conversation === data.conversation)) {
        return route.fulfill({ json: { data: { accept: null } } });
      }
      if (action !== 'run.start') return route.continue();
      const graph = await readGraph(data.id);
      const index = attempts.length;
      attempts.push({ project: data.id, input: data.input, conversation: data.conversation,
        instruction: graph.nodes.find(node => node.type === 'ai.single_task')?.config.instruction });
      const result = await executeGraph(graph, { runId: 'guide-run-' + index, input: data.input }, {
        scopeModel: async () => ({text:'{"status":"in_scope"}'}),
        model: async request => {
          modelCalls.push(request);
          const source = request.context.match(/회원증을 처음 만들 때는 신분증을 가져오세요\./)?.[0];
          if (request.input !== question || !source) return { text: '규정을 확인할 수 없습니다.' };
          if (index === 0) return { text: optionalId };
          return { text: request.instruction.includes(changedInstruction) ? answer + '\n' + source : answer };
        },
        tool: async () => { throw Error('가이드 예시는 외부 도구를 호출하지 않습니다.'); },
      });
      const run = fixtureRun(index, data.input, result, data.id === exampleId &&
        data.input === question && isIntroExampleAnswer(graph, result.output));
      runs.push(run);
      await route.fulfill({ json: { data: run } });
    });
    const results = page.getByRole('tabpanel', { name: '실행 결과' });
    const sendQuestion = async (expected: string) => {
      await results.getByRole('textbox', { name: 'Agent에게 보낼 질문' }).fill(question);
      await results.getByRole('button', { name: '질문 실행', exact: true }).click();
      await expect(results.locator('.run-question')).toHaveText(question);
      const answerText = results.locator('.run-output');
      await expect(answerText).toHaveText(expected);
      assert.equal(await answerText.textContent(), expected);
    };
    await button('시험 실행').click();
    await verifyStep('첫 답변 읽기');
    await expect(coach).toBeInViewport();
    await sendQuestion(optionalId);
    await coachButton('다음 단계').click();
    await expect(coach.getByText('비교할 첫 답변이 필요합니다', { exact: true })).toBeVisible();
    await coachButton('첫 답변 읽기로 이동').click();
    await results.getByRole('button', { name: '실행 기록', exact: true }).click();
    await results.getByRole('button', { name: '＋ 새 대화', exact: true }).click();
    await sendQuestion(answer);
    await coachButton('다음 단계').click();
    await verifyStep('작업 지시 바꾸기');
    await expect(coach.getByText('비교할 첫 답변이 필요합니다', { exact: true })).toHaveCount(0);
    await coach.getByText('결과가 다를 때', { exact: true }).click();
    await expect(coach.locator('details[open]')).toContainText('도서관 안내 Agent');
    await coachButton('단계 안내 접기').click();
    await expect(coachButton('단계 안내 펼치기')).toBeFocused();
    await expect(coach.getByRole('heading', { name: '작업 지시 바꾸기', exact: true })).toBeHidden();
    await block('agent').click();
    await page.getByRole('textbox', { name: '작업 지시', exact: true }).fill(changedInstruction);
    await coachButton('단계 안내 펼치기').press('Enter');
    await verifyStep('작업 지시 바꾸기');
    await coachButton('다음 단계').click();
    await verifyStep('같은 질문으로 비교하기');
    await button('시험 실행').click();
    await results.getByRole('button', { name: '실행 기록', exact: true }).click();
    await results.getByRole('button', { name: '＋ 새 대화', exact: true }).click();
    await sendQuestion(answer + '\n' + citation);
    const history = results.locator('.run-sidebar');
    if (!(await history.isVisible())) await results.getByRole('button', { name: '실행 기록', exact: true }).click();
    const records = history.getByRole('button').filter({ has: page.getByText(question, { exact: true }) });
    await expect(records).toHaveCount(3);
    await records.nth(1).click();
    await expect(results.locator('.run-output')).toHaveText(answer);

    await coachButton('단계 안내 접기').click();
    await page.reload();
    await expect(coachButton('단계 안내 펼치기')).toBeVisible();
    const editorHistoryIndex = await page.evaluate(() => window.navigation?.currentEntry?.index);
    await openGuide();
    await goToStep('답변 확인');
    const confirmed = guide.getByRole('checkbox', { name: '실제 편집기에서 직접 확인했어요' });
    await expect(confirmed).not.toBeChecked();
    await confirmed.check();
    await goToStep('지시 바꾸기');
    await expect(guide.getByRole('checkbox')).not.toBeChecked();
    await expect(guide.getByRole('heading', { name: '첫 답변', exact: true })).toBeVisible();
    await expect(guide.getByRole('heading', { name: '지시를 바꾼 답변', exact: true })).toBeVisible();
    await capture('compare');
    const copyInstruction = guide.getByRole('button', { name: '작업 지시 복사' });
    const copyQuestion = guide.getByRole('button', { name: '시험 질문 복사' });
    const copyFeedback = guide.getByRole('status').filter({ hasText: '복사했습니다' });
    for (const [control, sample, target] of [
      [copyInstruction, changedInstruction, '작업 지시를'], [copyQuestion, question, '시험 질문을'],
    ] as const) {
      await control.press('Enter');
      await expect(copyFeedback).toHaveText([target + ' 복사했습니다.']);
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), sample);
    }
    await page.evaluate(`(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable:true, value:{
        writeText: () => new Promise((_, reject) => {
          window.addEventListener('deny-guide-copy', () => reject(new DOMException('Denied', 'NotAllowedError')), { once:true });
        }),
      } });
      document.execCommand = () => false;
    })()`);
    const denyCopy = () => page.evaluate(async () => {
      window.dispatchEvent(new Event('deny-guide-copy'));
      await Promise.resolve();
    });
    const instructionStatus = guide.getByRole('group', { name:'바꿀 작업 지시' }).getByRole('status');
    const questionSample = guide.getByRole('group', { name:'보낼 질문' }).locator('p');
    await copyInstruction.press('Enter');
    await questionSample.evaluate(paragraph => window.getSelection()?.selectAllChildren(paragraph));
    await denyCopy();
    assert.equal(await page.evaluate(() => window.getSelection()?.toString().trim()), question);
    await expect(instructionStatus).toBeEmpty();

    await copyInstruction.press('Enter');
    await copyQuestion.focus();
    await denyCopy();
    await expect(copyQuestion).toBeFocused();
    await expect(instructionStatus).toBeEmpty();

    await copyInstruction.press('Enter');
    await denyCopy();
    await expect(instructionStatus).toContainText('기기의 복사 기능을 사용하세요');
    assert.equal(await page.evaluate(() => window.getSelection()?.toString().trim()), changedInstruction);
    await page.reload();
    await expect(guide.getByRole('heading', { name: guideSteps[4].title })).toBeVisible();
    const finalChapter = guide.getByRole('region', { name: guideSteps[4].title, exact: true });
    await finalChapter.getByRole('button', { name: /^문제 해결( 열기)?$/ }).press('Enter');
    await expect(page).toHaveURL(url => url.searchParams.get('issue') === guideSteps[4].helpId);
    await guide.getByRole('button', { name: '현재 단계로 돌아가기', exact: true }).press('Enter');
    assert.equal(await projectId(), exampleId);
    await verifyStep('같은 질문으로 비교하기');
    await expect(coach.getByRole('heading', { name: '같은 질문으로 비교하기' })).toBeFocused();
    await expect(dialog('작업실 메뉴')).toHaveCount(0);
    if (editorHistoryIndex !== undefined) {
      assert.equal(await page.evaluate(() => window.navigation?.currentEntry?.index), editorHistoryIndex);
    }
    await expect(guide).toBeHidden();
    await openGuide();
    await goToStep('답변 확인');
    await expect(confirmed).toBeChecked();
    await chooseChapter(guide, '목적별로 만들기');
    await expandDetails(guide, '전체 예제에서 고르기');
    const created = page.waitForResponse(response => response.url().endsWith('/api/studio') &&
      response.request().postDataJSON()?.action === 'project.create');
    await startBlank.click();
    const createdResponse = await created;
    assert.ok(createdResponse.ok(), await createdResponse.text());
    const requestedBlankId = (await createdResponse.json()).data.id;
    assert.notEqual(requestedBlankId, exampleId);
    await expect(page).toHaveURL(url => url.searchParams.get('edit') === requestedBlankId);
    const blankId = await projectId();
    assert.equal(blankId, requestedBlankId);
    practiceIds.add(blankId);
    await expect(guide).toBeHidden();
    await expect(editor.getByRole('heading', { name: '도서관 안내 설계 실습', exact: true })).toBeVisible();
    assert.deepEqual(await readGraph(blankId), { nodes: [], edges: [] });
    await verifyStep('블록 네 개 배치하기');
    await capture('coach-blank');

    const blocks = canvas.locator('[data-canvas-block]');
    async function add(name: string) {
      const next = await blocks.count();
      if (!next) await button('블록 선택').click();
      await button(name + ' 추가').click();
      await expect(blocks).toHaveCount(next + 1);
      return (await blocks.nth(next).getAttribute('data-canvas-block'))!;
    }
    async function configure(id: string, editProperties: () => Promise<void>) {
      await block(id).press('Enter');
      await editProperties();
    }
    const input = await add('사용자 입력');
    const agent = await add('AI 작업');
    const output = await add('답변 전달');
    const source = await add('자료 가져오기');
    await coachButton('다음 단계').click();
    await verifyStep('질문과 원문 준비하기');
    await configure(input, async () => {
      await page.getByRole('textbox', { name: '예시 질문', exact: true }).fill(question);
    });
    await configure(source, async () => {
      await page.getByRole('textbox', { name: '자료 원문', exact: true }).fill(citation);
      await button('변경 적용').click();
    });
    await coachButton('다음 단계').click();
    await verifyStep('AI 작업 지시하기');
    await configure(agent, async () => {
      await verifyStep('AI 작업 지시하기');
      await page.getByRole('combobox', { name: '작업 방식', exact: true }).selectOption({ label: '한 번 답하기' });
      await page.getByRole('textbox', { name: /맡길 일/ }).fill('도서관 규정에서 확인한 사실을 이용자에게 안내합니다.');
      await page.getByRole('textbox', { name: '작업 지시', exact: true }).fill(changedInstruction);
      await page.getByRole('textbox', { name: '원하는 결과', exact: true }).fill('질문에 대한 안내가 한눈에 보입니다.');
    });
    await configure(output, async () => {
      await expect(page.getByRole('combobox', { name: '종료 방식', exact: true })).toHaveValue('answer');
    });
    await coachButton('다음 단계').click();
    await verifyStep('실행 순서와 자료 연결하기');
    const connect = async (from: string, to: string, options: string[]) => {
      await block(from).press('Enter');
      await button('연결 추가').click();
      const connection = dialog('연결 추가');
      await connection.getByRole('combobox', { name: '도착 블록' }).selectOption({ label: to });
      for (const name of options) {
        await connection.getByRole('checkbox', { name, exact: true }).check();
      }
      await connection.getByRole('button', { name: '연결 적용', exact: true }).click();
      await expect(connection).toBeHidden();
    };
    const execution = ['작업 후 → 실행 시작', '결과 → 입력값'];
    await connect(input, 'AI 한 번 작업', execution);
    await connect(agent, '답변 전달', execution);
    await connect(source, 'AI 한 번 작업', ['참조 → 참고 자료']);
    await coachButton('다음 단계').click();
    await verifyStep('답과 근거 확인하기');
    await coach.getByText('결과가 다를 때', { exact: true }).click();
    await expect(coach.locator('details[open]')).toContainText('참조');
    await button('설계 검사').click();
    await expect(dialog('설계 검사')).toContainText('현재 설계가 실행 조건을 충족합니다.');
    await capture('connected');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+s');
    await expect.poll(async () => (await readGraph(blankId)).edges.map(edge => [edge.from, edge.to, edge.kind])).toEqual([
      [input, agent, 'flow'], [input, agent, 'data'], [agent, output, 'flow'], [agent, output, 'data'], [source, agent, 'reference'],
    ]);
    assert.equal((await readGraph(blankId)).nodes.find(node => node.id === source)?.config.content, citation);

    await button('시험 실행').click();
    await sendQuestion(answer + '\n' + citation);
    assert.deepEqual(attempts, [
      { project: exampleId, input: question, conversation: undefined, instruction: originalInstruction },
      { project: exampleId, input: question, conversation: undefined, instruction: originalInstruction },
      { project: exampleId, input: question, conversation: undefined, instruction: changedInstruction },
      { project: blankId, input: question, conversation: undefined, instruction: changedInstruction },
    ]);
    assert.equal(modelCalls.length, 4);
    assert.deepEqual(modelCalls.map(call => call.tools), [[], [], [], []]);
    await capture('blank-answer');
    await coachButton('이전 단계').click();
    await verifyStep('실행 순서와 자료 연결하기');
    await coachButton('다음 단계').click();
    await coachButton('내 자료로 안내하기').click();
    await expect(dialog('내 자료로 안내하기')).toBeVisible();
    await expect(page).toHaveURL(url => url.searchParams.get('lesson') === 'beginner');
    await page.goto('/');
    await openGuide();
    await guide.getByRole('button', { name: '예제 편집기 열기', exact: true }).click();
    assert.equal(await projectId(), exampleId);
    await verifyStep('같은 질문으로 비교하기');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

try {
  await exercise();
  console.log('PASS desktop first viewport, guide routing and keyboard focus, screenshot zoom, clipboard, manual checks and reading bookmarks, project reuse, template search, engine-backed sample comparison and hand-built workflow.');
} finally {
  await browser.close();
}
