import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium, expect, type BrowserContext, type Page} from '@playwright/test';
import {applyInspectionDelivery, createInspectionSession, makeInspectionReceipt} from '../src/domain/inspection-receiver.mjs';
import {recoveryScenarios, verifyRecoveryRecord} from '../src/domain/inspection-recovery.mjs';
import {registerBrowserAccount} from './browser-account';
import type {Run} from './live-service';

const baseURL = process.env.STUDIO_TEST_URL;
assert.ok(baseURL, '격리된 작업실 주소를 지정하세요.');
const useWorker = process.env.STUDIO_RECOVERY_WEB_RUN === '1';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome) ? chrome : undefined)});
const titles = {lesson:'검수 알림이 뒤늦게 오거나 다시 오면 무엇이 남아야 할까?', report:'시도별-검증-보고서.md', skill:'SKILL.md'};

async function advancedFiles(context:BrowserContext) {
  async function api<T>(action:string,data:object):Promise<T> {
    const response = await context.request.post('/api/studio',{data:{action,data}});
    const body = await response.json();
    assert.equal(response.status(),200,body.error);
    return body.data;
  }
  async function waitFor(run:Run,state:string) {
    await expect.poll(async () => {
      run = await api<Run>('run.get',{runId:run.id});
      assert.notEqual(run.state,'failed',run.error ?? '작업실 실행 실패');
      return run.state;
    },{timeout:45000}).toBe(state);
    return run;
  }
  const {id} = await api<{id:string}>('project.create',{lesson:'equipment-inspection-web'});
  const started = await api<Run>('run.start',{id,mode:'test',input:'검수 알림을 두 번 수신한 기록으로 개발 보고서와 점검 Skill을 작성해 주세요.',requestKey:crypto.randomUUID()});
  const pending = await waitFor(started,'waiting');
  const session = createInspectionSession();
  const event = {eventId:'advanced-to-expert',equipmentId:'B-08',type:'inspection.completed'};
  applyInspectionDelivery(session,event);
  applyInspectionDelivery(session,event);
  const value = JSON.stringify({'검증 기록':JSON.stringify(makeInspectionReceipt(session))});
  const done = await waitFor(await api<Run>('run.reply',{runId:pending.id,waitId:pending.prompt!.id,value}),'completed');
  const report = done.files?.find(file=>file.fileName==='검수-알림-개발-보고서.md')?.content;
  const skill = done.files?.find(file=>file.fileName==='SKILL.md')?.content;
  assert.ok(report?.includes('advanced-to-expert'));
  assert.ok(skill?.includes('inspect-equipment-sync'));
  return {report:report!,skill:skill!};
}

async function runScenarios(example:Page,docs:{report:string;skill:string},equipmentId:string) {
  await example.getByRole('textbox',{name:'고급 개발 보고서',exact:true}).fill(docs.report);
  await example.getByRole('textbox',{name:'고급 점검 Skill',exact:true}).fill(docs.skill);
  await example.getByRole('combobox',{name:'대상 장비',exact:true}).selectOption(equipmentId);
  const select = example.getByRole('combobox',{name:'시나리오',exact:true});
  const next = example.getByRole('button',{name:'다음 알림 보내기',exact:true});
  for (const {id} of recoveryScenarios) {
    await select.selectOption(id);
    await next.press('Enter');
    await next.press('Enter');
  }
  await example.getByText('시도별 검증 기록 보기',{exact:true}).click();
  const receipt = await example.getByRole('textbox',{name:'시도별 검증 기록',exact:true}).inputValue();
  await example.getByRole('button',{name:'검증 기록 복사'}).click();
  await expect(example.locator('#copy-note')).toHaveText('검증 기록을 복사했습니다.');
  assert.ok(verifyRecoveryRecord(JSON.parse(receipt)));
  return receipt;
}

async function checkWorkspace(page:Page,docs:{report:string;skill:string},receipt:string,width:number) {
  await page.getByRole('button',{name:'시험 실행',exact:true}).click();
  const panel = page.getByRole('tabpanel',{name:'실행 결과'});
  await panel.getByRole('button',{name:'질문 실행',exact:true}).click();
  const form = panel.locator('.run-wait');
  await expect(form).toBeVisible({timeout:30000});
  await page.setViewportSize({width:width/2,height:900});
  await form.getByRole('textbox',{name:'고급 개발 보고서 필수'}).fill(docs.report);
  await form.getByRole('textbox',{name:'고급 점검 Skill 필수'}).fill(docs.skill);
  const field = form.getByRole('textbox',{name:'시도별 검증 기록 필수'});
  await field.press('Control+v');
  await expect(field).toHaveValue(receipt);
  await form.getByRole('button',{name:'같은 실행 이어가기'}).press('Enter');
  await expect(panel.locator('.run-answer-meta .run-state')).toHaveText('완료',{timeout:45000});
  const files = panel.getByRole('region',{name:'결과 파일'});
  for (const name of [titles.report,titles.skill]) {
    const download = page.waitForEvent('download');
    await files.getByRole('button',{name:name+' 내려받기',exact:true}).press('Enter');
    const saved = await download;
    assert.equal(saved.suggestedFilename(),name);
    const body = await readFile((await saved.path())!,'utf8');
    if (name===titles.skill) {
      assert.ok(body.startsWith(docs.skill.trimEnd()));
      assert.ok(body.includes('재전송'));
    } else {
      assert.ok(body.includes('저장 후 응답 유실'));
      assert.ok(body.includes('저장 직전 실패'));
      assert.ok(body.includes('역순 도착'));
    }
  }
  if (width===1440 && process.env.STUDIO_SCREENSHOTS) {
    await page.setViewportSize({width,height:900});
    await files.scrollIntoViewIfNeeded();
    await page.screenshot({path:join(process.env.STUDIO_SCREENSHOTS,'equipment-inspection-recovery-workspace.png')});
  }
}

try {
  for (const width of [1280,1440]) {
    const context = await browser.newContext({baseURL,viewport:{width,height:900}});
    try {
      const origin = new URL(baseURL).origin;
      await context.route(/^https?:\/\//,route=>new URL(route.request().url()).origin===origin ? route.continue() : route.abort());
      const publicPage = await context.request.get('/examples/equipment-inspection-recovery.html');
      assert.equal(publicPage.status(),200);
      assert.match(await publicPage.text(),/고급 점검 Skill/);
      const sourceProjects = [
        { title:'요구사항으로 웹사이트 만들기', file:'website-brief-studio.zip', link:'웹사이트 제작 예제 ZIP 내려받기', command:'/website-brief' },
        { title:'웹 프로젝트 제작기', file:'web-project-maker.zip', link:'제작기 소스 ZIP 내려받기', command:'/web-project' },
        { title:'개발 작업 대장', file:'web-development-starter.zip', link:'전체 소스 ZIP 내려받기', command:'/development-ledger' },
        { title:'업무 가이드 사이트 제작기', file:'work-guide-site-maker.zip', link:'가이드 제작기 ZIP 내려받기', command:'/work-guide-site' },
        { title:'OpenCode 프로젝트 흐름도', file:'opencode-workflow-map.zip', link:'OpenCode 템플릿 받기', command:'/workflow-map "samples/typescript"' },
        { title:'Agent 답변 변경 검증기', file:'agent-answer-check.zip', link:'답변 변경 검증기 ZIP 내려받기', command:'/agent-answer-check' },
        { title:'고객 문의 분류 결과 검토하기', file:'customer-inquiry-review.zip', link:'문의 분류 검토 ZIP 내려받기', command:'/customer-inquiry-review' },
        { title:'대시보드에 넣기 전 주문 CSV 검수하기', file:'order-csv-check.zip', link:'주문 CSV 검수 ZIP 내려받기', command:'/order-csv-check' },
        { title:'이미지 무손실 최적화', file:'image-lossless-optimize.zip', link:'이미지 최적화 ZIP 내려받기', command:'/image-lossless-optimize' },
        { title:'업무 지침을 Anki 복습 카드로 만들기', file:'guideline-flashcards.zip', link:'Anki 복습 카드 템플릿 ZIP 내려받기', command:'/guideline-flashcards' },
        { title:'NetworkX 방식으로 부품 공급 중단 영향 찾기', file:'supply-impact.zip', link:'부품 공급 영향 분석 ZIP 내려받기', command:'/supply-impact CELL-01' },
        { title:'DuckDB 방식으로 발주·입고를 맞춰 미입고 수량 찾기', file:'receipt-reconcile.zip', link:'발주·입고 대조 ZIP 내려받기', command:'/receipt-reconcile' },
        { title:'DVC 방식으로 주간 보고서에 쓴 데이터 판본 보관하고 집계 재현하기', file:'report-snapshot.zip', link:'주간 보고서 판본 재현 ZIP 내려받기', command:'/report-snapshot' },
        { title:'scikit-learn 방식으로 부품 불량 예측 모델 검증하기', file:'part-defect-eval.zip', link:'부품 불량 예측 검증 ZIP 내려받기', command:'/part-defect-eval' },
        { title:'SHAP 방식으로 예상 배송 시간을 올리고 내린 항목 확인하기', file:'delivery-time-shap.zip', link:'배송 시간 기여도 검증 ZIP 내려받기', command:'/delivery-time-shap' },
        { title:'웹 대시보드 사이트 제작기', file:'web-dashboard-site-maker.zip', link:'대시보드 제작기 ZIP 내려받기', command:'/web-dashboard-site' },
        { title:'흐름무늬 포스터 제작기', file:'flow-poster.zip', link:'포스터 제작기 ZIP 내려받기', command:'/flow-poster' },
      ];
      await registerBrowserAccount(context);
      if (useWorker) await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
      const docs = useWorker ? await advancedFiles(context) : undefined;
      const page = await context.newPage();
      await page.goto('/?view=templates');
      const examples = page.getByRole('group',{name:'예제',exact:true});
      const projectsMenu = examples.getByRole('button',{name:'예제 프로젝트',exact:true});
      const templatesMenu = examples.getByRole('button',{name:'예제 템플릿',exact:true});
      const projectsHeading = page.getByRole('heading',{name:'예제 프로젝트',level:1,exact:true});
      const projectList = page.getByRole('region',{name:'프로젝트 목록',exact:true});
      const preview = page.getByRole('region',{name:'프로젝트 미리보기',exact:true});
      const level = page.getByRole('combobox',{name:'실습 수준',exact:true});
      const topic = page.getByRole('combobox',{name:'실습 주제',exact:true});
      const menu = page.getByRole('button',{name:'작업실 메뉴',exact:true});
      await expect(templatesMenu).toHaveAttribute('aria-current','page');
      await level.selectOption({label:'고급'});
      await topic.selectOption({label:'도서관'});
      await expect(projectList).toHaveCount(0);
      await expect(preview).toHaveCount(0);
      await projectsMenu.press('Enter');
      await expect(page).toHaveURL('/?view=example-projects');
      await expect(projectsMenu).toHaveAttribute('aria-current','page');
      await expect(projectsHeading).toBeVisible();
      await expect(level).toHaveCount(0);
      await expect(topic).toHaveCount(0);
      await expect(projectList.getByRole('button')).toHaveCount(sourceProjects.length);
      await page.goBack();
      await expect(templatesMenu).toHaveAttribute('aria-current','page');
      await expect(level).toHaveValue('고급');
      await expect(topic).toHaveValue('도서관');
      await expect(preview).toHaveCount(0);
      await page.goForward();
      await expect(projectsHeading).toBeVisible();
      await page.reload();
      await expect(projectsMenu).toHaveAttribute('aria-current','page');
      await expect(preview.getByRole('heading',{name:sourceProjects[0].title,exact:true})).toBeVisible();
      const lastStep = preview.getByRole('listitem').last();
      assert.equal(await lastStep.evaluate(step => getComputedStyle(step,'::before').flexShrink), '0');
      const listBox = await projectList.boundingBox();
      const previewBox = await preview.boundingBox();
      assert.ok(listBox && previewBox && previewBox.x >= listBox.x + listBox.width, 'PC 창에는 목록 오른쪽에 미리보기가 있어야 합니다.');
      if (process.env.STUDIO_SCREENSHOTS) {
        await mkdir(process.env.STUDIO_SCREENSHOTS, {recursive:true});
        await expect.poll(() => preview.getByRole('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
        await page.screenshot({path:join(process.env.STUDIO_SCREENSHOTS,'template-b-' + width + '.png')});
      }
      for (const project of sourceProjects) {
        const archive = await context.request.get('/' + project.file);
        assert.equal(archive.status(),200);
        assert.deepEqual(await archive.body(),await readFile('public/' + project.file));
        const selection = projectList.getByRole('button',{name:project.title,exact:true});
        await selection.press('Enter');
        await expect(selection).toHaveAttribute('aria-pressed','true');
        await expect(preview.getByRole('heading',{name:project.title,exact:true})).toBeVisible();
        await expect(preview.locator('code')).toHaveText(project.command);
        await expect(preview.getByRole('img')).toHaveAttribute('src','/project-previews/' + project.file.replace(/\.zip$/,'.png'));
        await expect.poll(() => preview.getByRole('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
        await expect(preview.getByRole('img')).toHaveCSS('object-fit','contain');
        if (project.file === 'guideline-flashcards.zip') {
          const ankiDescription = preview.getByText('Anki(안키)는 질문과 답을 카드로 만들어, 기억이 흐려질 때쯤 다시 보여 주는 복습 기능입니다.');
          await expect(ankiDescription).toBeVisible();
          await expect(ankiDescription).toContainText('이 기능을 써 보려면 ‘업무 지침을 Anki 복습 카드로 만들기’ 예제를 실행하세요.');
          await expect(ankiDescription).toContainText('cards.tsv를 Anki에 가져와 복습하세요.');
          const ankiGuide = preview.getByRole('link',{name:'Anki 공식 파일 가져오기 안내 (새 창)',exact:true});
          await expect(ankiGuide).toHaveAttribute('href','https://docs.ankiweb.net/manual/importing/text-files');
          await expect(ankiGuide).toHaveAttribute('target','_blank');
          await expect(preview.getByRole('listitem').last()).toHaveText('cards.tsv를 Anki에 가져와 복습');
        }
        if (project.file === 'supply-impact.zip') {
          const supplyDescription = preview.getByText('NetworkX는 연결 관계를 그래프로 나타내고 분석하는 Python 라이브러리입니다.');
          await expect(supplyDescription).toBeVisible();
          await expect(supplyDescription).toContainText('점 하나는 부품이나 제품 하나입니다. A → B는 B를 만들 때 A가 들어간다는 뜻입니다.');
          await expect(supplyDescription).toContainText('배터리 셀 → 휴대 조명(4행)은 직접 영향');
          await expect(supplyDescription).toContainText('배터리 셀 → 배터리 팩 → 휴대 센서(2·3행)는 간접 영향');
          await expect(supplyDescription).toContainText('Python 표준 라이브러리');
          await expect(supplyDescription).toContainText('화살표 수가 가장 적은 경로를 최단 경로로 표시');
          await expect(supplyDescription).toContainText('화살표마다 원본 CSV 행으로 근거를 확인');
          const networkxGuide = preview.getByRole('link',{name:'NetworkX 연결 추적 공식 문서 (새 창)',exact:true});
          await expect(networkxGuide).toHaveAttribute('href','https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.dag.descendants.html');
          await expect(networkxGuide).toHaveAttribute('target','_blank');
        }
        if (project.file === 'receipt-reconcile.zip') {
          const receiptDescription = preview.getByText('DuckDB는 이 PC의 CSV 같은 파일을 표로 읽고 분석하는 데이터베이스입니다.');
          await expect(receiptDescription).toBeVisible();
          await expect(receiptDescription).toContainText('두 CSV에서 발주번호와 발주항목번호가 모두 같은 행을 연결하면');
          await expect(receiptDescription).toContainText('PO-1001 / 01은 발주 CSV 2행에 10개, 입고 CSV 2행에 6개, 3행에 2개가 기록돼 있습니다.');
          await expect(receiptDescription).toContainText('입고 합계가 6 + 2 = 8개이므로 미입고는 2개입니다.');
          await expect(receiptDescription).toContainText('4개 발주에 6개가 들어오면 2개 초과 입고입니다.');
          await expect(receiptDescription).toContainText('두 CSV의 원본 행 번호');
          await expect(receiptDescription).toContainText('Python 표준 라이브러리');
          const duckdbGuide = preview.getByRole('link',{name:'DuckDB 표 연결 공식 문서 (새 창)',exact:true});
          await expect(duckdbGuide).toHaveAttribute('href','https://duckdb.org/docs/2.0/sql/query_syntax/from#joins');
          await expect(duckdbGuide).toHaveAttribute('target','_blank');
        }
        if (project.file === 'report-snapshot.zip') {
          const snapshotDescription = preview.getByText('DVC(Data Version Control)는 데이터의 변경 이력을 기록하고', {exact:false});
          await expect(snapshotDescription).toBeVisible();
          await expect(snapshotDescription).toContainText('데이터 판본은 특정 시점에 저장해 둔 데이터의 사본입니다.');
          await expect(snapshotDescription).toContainText('원본 CSV, 집계 규칙, 당시 결과표를 ZIP 하나에 보관');
          const snapshotExample = preview.getByText('작업 CSV에서 12월 2일 서울 수량을', {exact:false});
          await expect(snapshotExample).toBeVisible();
          await expect(snapshotExample).toContainText('40개에서 51개로 바꾸면');
          await expect(snapshotExample).toContainText('100 + 51 + 100 = 251개');
          await expect(snapshotExample).toContainText('ZIP 안의 CSV에 당시 집계 규칙을 적용하면 100 + 40 + 100 = 240개');
          const snapshotHash = preview.getByText('파일 해시는 파일 내용으로 만든 지문입니다.', {exact:false});
          await expect(snapshotHash).toBeVisible();
          await expect(snapshotHash).toContainText('ZIP 안에서 수량을 40개에서 51개로 바꾸면 지문이 달라집니다.');
          await expect(snapshotHash).toContainText('CSV·집계 규칙·당시 결과표의 SHA-256을 저장 당시 값과 먼저 대조');
          await expect(snapshotHash).toContainText('세 해시와 재계산한 결과표 전체가 모두 일치해야 재현 성공');
          await expect(snapshotHash).toContainText('Python 표준 라이브러리');
          await expect(preview.getByRole('listitem').filter({hasText:'저장한 판본 ZIP을 지정해 재현'})).toBeVisible();
          const dvcGuide = preview.getByRole('link',{name:'DVC 데이터 판본 관리 공식 문서 (새 창)',exact:true});
          await expect(dvcGuide).toHaveAttribute('href','https://doc.dvc.org/example-scenarios/versioning-data-and-models');
          await expect(dvcGuide).toHaveAttribute('target','_blank');
        }
        if (project.file === 'part-defect-eval.zip') {
          const training = preview.getByText('scikit-learn은 데이터를 학습해 예측하는 Python 라이브러리입니다.', {exact:false});
          await expect(training).toContainText('학습 Agent는 학습 CSV로');
          await expect(training).toContainText('얕은 결정 트리');
          const assessment = preview.getByText('평가 Agent는 학습에 쓰지 않은 제조 로트의 평가 CSV에서 두 모델을 비교합니다.', {exact:false});
          await expect(assessment).toBeVisible();
          await expect(assessment).toContainText('두 모델 모두 20건 중 18건을 맞혔습니다.');
          await expect(assessment).toContainText('기준선은 불량 2건을 모두 놓쳤고, 결정 트리는 불량 2건을 찾고 정상 2건을 불량으로 표시했습니다.');
          await expect(preview.getByText('결과 ZIP에서 정확도, 불량 발견·누락·오탐과 원본 행별 예측을 확인할 수 있습니다.')).toBeVisible();
          await expect(preview.getByRole('listitem').filter({hasText:'OpenCode에서 학습 Agent와 평가 Agent 실행'})).toBeVisible();
          const classificationGuide = preview.getByRole('link',{name:'scikit-learn 분류 평가 공식 예제 (새 창)',exact:true});
          await expect(classificationGuide).toHaveAttribute('href','https://scikit-learn.org/stable/auto_examples/model_selection/plot_confusion_matrix.html');
          await expect(classificationGuide).toHaveAttribute('target','_blank');
        }
        if (project.file === 'delivery-time-shap.zip') {
          const model = preview.getByText('SHAP은 모델 예측값이 기준보다 얼마나 높아지거나 낮아졌는지 항목별로 보여 줍니다.', {exact:false});
          await expect(model).toBeVisible();
          await expect(model).toContainText('로컬 학습 CSV');
          await expect(model).toContainText('다른 주문을 담은 평가 CSV');
          await expect(model).toContainText('기준 시간은 학습 데이터에서 정합니다.');
          const explanation = preview.getByText('설명 Agent는 주문별 예측 시간과', {exact:false});
          await expect(explanation).toBeVisible();
          await expect(explanation).toContainText('샘플 A-017은 기준 35분에서 배송 거리 2km가 5분을 내리고 대기 주문 5건이 10분을 올려 40분으로 예측됩니다.');
          const verification = preview.getByText('검증 Agent는 기준 시간과 기여도의 합이', {exact:false});
          await expect(verification).toBeVisible();
          await expect(verification).toContainText('실제 43분으로 절대오차가 3분');
          await expect(verification).toContainText('평가 4건의 평균 절대오차는 2.5분');
          await expect(verification).toContainText('predictions.csv, contributions.csv, validation.md');
          await expect(preview.getByRole('listitem').filter({hasText:'OpenCode에서 설명 Agent와 검증 Agent 실행'})).toBeVisible();
          const shapGuide = preview.getByRole('link',{name:'SHAP TreeExplainer 공식 문서 (새 창)',exact:true});
          await expect(shapGuide).toHaveAttribute('href','https://shap.readthedocs.io/en/latest/generated/shap.TreeExplainer.html');
          await expect(shapGuide).toHaveAttribute('target','_blank');
        }
        if (project.file === 'flow-poster.zip') {
          const demo = preview.getByRole('link',{name:'웹 데모 열기',exact:true});
          await expect(demo).toHaveAttribute('href','/examples/flow-poster.html');
          const html = await context.request.get('/examples/flow-poster.html');
          assert.equal(html.status(),200);
          assert.match(await html.text(), /흐름무늬 포스터 제작기/);
        }
        const downloadEvent = page.waitForEvent('download');
        await preview.getByRole('link',{name:project.link}).press('Enter');
        const download = await downloadEvent;
        assert.equal(download.suggestedFilename(),project.file);
        assert.deepEqual(await readFile(await download.path()),await readFile('public/' + project.file));
      }
      await page.setViewportSize({width:width/2,height:900});
      await menu.press('Enter');
      await expect(projectsMenu).toHaveAttribute('aria-current','page');
      await menu.press('Escape');
      await expect(projectsMenu).toBeHidden();
      await projectList.getByRole('button',{name:'웹 대시보드 사이트 제작기',exact:true}).press('Enter');
      await expect(preview.getByRole('link',{name:'대시보드 제작기 ZIP 내려받기'})).toBeVisible();
      const referenceDemo = preview.getByRole('link',{name:'Dashboard Builder 공개 참고 데모 (새 창)',exact:true});
      await expect(referenceDemo).toHaveAttribute('href','https://nateriera.github.io/dashboard-builder/');
      await expect(referenceDemo).toHaveAttribute('target','_blank');
      await expect(referenceDemo).toBeVisible();
      await projectList.getByRole('button',{name:'Agent 답변 변경 검증기',exact:true}).press('Enter');
      await expect(preview.getByRole('link',{name:'답변 변경 검증기 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'고객 문의 분류 결과 검토하기',exact:true}).press('Enter');
      await expect(preview.getByRole('link',{name:'문의 분류 검토 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'대시보드에 넣기 전 주문 CSV 검수하기',exact:true}).press('Enter');
      await expect(preview.getByRole('link',{name:'주문 CSV 검수 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'이미지 무손실 최적화',exact:true}).press('Enter');
      await expect(preview.getByRole('link',{name:'이미지 최적화 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'업무 지침을 Anki 복습 카드로 만들기',exact:true}).press('Enter');
      await expect(preview.getByRole('link',{name:'Anki 복습 카드 템플릿 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'NetworkX 방식으로 부품 공급 중단 영향 찾기',exact:true}).press('Enter');
      await expect(preview.getByRole('link',{name:'부품 공급 영향 분석 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'DuckDB 방식으로 발주·입고를 맞춰 미입고 수량 찾기',exact:true}).press('Enter');
      await expect(preview.getByRole('link',{name:'발주·입고 대조 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'DVC 방식으로 주간 보고서에 쓴 데이터 판본 보관하고 집계 재현하기',exact:true}).press('Enter');
      await expect(preview.getByText('100 + 40 + 100 = 240개', {exact:false})).toBeVisible();
      await expect(preview.getByRole('link',{name:'주간 보고서 판본 재현 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'scikit-learn 방식으로 부품 불량 예측 모델 검증하기',exact:true}).press('Enter');
      await expect(preview.getByRole('img')).toHaveAttribute('src','/project-previews/part-defect-eval.png');
      await expect(preview.getByRole('link',{name:'부품 불량 예측 검증 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'SHAP 방식으로 예상 배송 시간을 올리고 내린 항목 확인하기',exact:true}).press('Enter');
      await expect(preview.getByRole('img')).toHaveAttribute('src','/project-previews/delivery-time-shap.png');
      await expect(preview.getByRole('link',{name:'배송 시간 기여도 검증 ZIP 내려받기',exact:true})).toBeVisible();
      await projectList.getByRole('button',{name:'흐름무늬 포스터 제작기',exact:true}).press('Enter');
      await expect(preview.getByRole('link',{name:'웹 데모 열기',exact:true})).toBeVisible();
      const splitList = await projectList.boundingBox();
      const splitPreview = await preview.boundingBox();
      assert.ok(splitList && splitPreview && splitPreview.y >= splitList.y + splitList.height, '분할 창에는 목록 아래에 미리보기가 있어야 합니다.');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '분할 창에서 예제 프로젝트 목록이 옆으로 넘치지 않아야 합니다.');
      await menu.press('Enter');
      await templatesMenu.press('Enter');
      await expect(page).toHaveURL('/?view=templates');
      await expect(projectList).toHaveCount(0);
      await expect(preview).toHaveCount(0);
      await topic.selectOption({label:'웹 개발'});
      await level.selectOption({label:'전문가'});
      await page.locator('[data-lesson-trigger="equipment-inspection-recovery"]').press('Enter');
      const guide = page.getByRole('dialog',{name:titles.lesson});
      await expect(guide.getByRole('region',{name:'연결된 Skill'}).locator('dt')).toHaveCount(6);
      const opened = context.waitForEvent('page');
      await guide.getByRole('link',{name:'검수 알림 복구 실습 열기 (새 창)'}).press('Enter');
      const example = await opened;
      const receipt = docs ? await runScenarios(example,docs,width === 1280 ? 'A-17' : 'B-08') : '';
      await expect(example.getByRole('textbox',{name:'고급 개발 보고서',exact:true})).toBeVisible();
      await example.close();
      await guide.getByRole('button',{name:'내 사본으로 시작',exact:true}).press('Enter');
      await expect(page).toHaveURL(url=>url.searchParams.has('edit'));
      await page.setViewportSize({width,height:900});
      if (docs) await checkWorkspace(page,docs,receipt,width);
    } finally { await context.close(); }
  }
  console.log('PASS 예제 프로젝트 미리보기·ZIP과 예제 템플릿 전문가 실습' + (useWorker?' · 고급의 실제 두 파일과 여섯 시도의 기록을 전문가 결과로 전달':''));
} finally { await browser.close(); }
