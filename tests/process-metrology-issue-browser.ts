import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {chromium, expect, type Locator, type Page} from '@playwright/test';
import {parseCsv} from '../src/domain/csv';
import {registerBrowserAccount} from './browser-account';
import {withOfflineLessonServer} from './offline-lesson-server';
import {inScopeReply} from './scope-fixture';

const title = 'TNC·OCD·CD·OVL·INS 기록으로 어느 LOT부터 검토할까?';
const roles = [
  {skill:'domain-modeling',title:'계측 기준 정리 담당'},
  {skill:'observability-and-instrumentation',title:'공정 이력 추적 담당'},
  {skill:'debugging-and-error-recovery',title:'공정 검토 담당'},
  {skill:'verification-before-completion',title:'근거 대조 담당'},
  {skill:'internal-comms',title:'이슈 카드 작성 담당'},
] as const;
const priority = '직접 경보 LOT 우선 확인';
const directRole = '직접 경보 LOT (1순위)';
const historyRole = '동일 공정 이력 추가 확인 LOT';
const scenarios = [
  {width:1280,id:'A',reviewEvidence:[],
    decision:'보류 검토',reason:'다음 교대와 식각 통과 시각을 대조합니다.',owner:'식각 공정 담당'},
  {width:1440,id:'B',reviewEvidence:[/OCD[^\n]*모델판[^\n]*(?:다릅|불일치)/,/INS[^\n]*기록 누락/],
    decision:'추가 확인',reason:'교대 전까지 보완 자료를 받아 다시 검토합니다.',owner:'계측 담당'},
] as const;
const due = '다음 교대 14:00';

async function openCopy(page:Page,width:number) {
  await page.goto('/?view=templates');
  await page.getByRole('combobox',{name:'실습 주제'}).selectOption({label:'반도체 계측'});
  await page.getByRole('combobox',{name:'실습 수준'}).selectOption({label:'전문가'});
  const card = page.locator('[data-lesson-trigger="process-metrology-issue"]');
  await expect(card).toContainText(title);
  await card.press('Enter');
  const dialog = page.getByRole('dialog',{name:title,exact:true});
  const skills = dialog.getByRole('region',{name:'연결된 Skill'});
  for(const role of roles) {
    await expect(skills.getByText(role.skill,{exact:true}).locator('..')).toContainText('원본 Skill · 사용하는 블록 · '+role.title);
  }
  const references = dialog.locator('details').filter({hasText:'공정·계측 참고 자료'});
  await references.locator('summary').press('Enter');
  const links = references.getByRole('link');
  await expect(links).toHaveCount(26);
  const axBook = links.filter({hasText:'AXBook'});
  await expect(axBook).toHaveAttribute('href','https://computing.euiyun.com/ax/chapters/process.html');
  await expect(axBook).toHaveAttribute('target','_blank');
  await expect(references.locator('a[href="https://semi.euiyun.com/process/chapters/metrology.html"]')).toBeVisible();
  await references.locator('summary').press('Enter');
  await page.setViewportSize({width:width/2,height:900});
  const start = dialog.getByRole('button',{name:'내 사본으로 시작',exact:true});
  await start.focus();
  await expect(start).toBeInViewport();
  await start.press('Enter');
  await expect(page).toHaveURL(url=>url.searchParams.has('edit'));
  await page.setViewportSize({width,height:900});
  const list = page.getByRole('button',{name:'목록으로 편집',exact:true});
  if(await list.getAttribute('aria-pressed') !== 'true') await list.click();
  await expect(page.locator('[data-canvas-block="shift-note"]')).toContainText('공정 교대 메모');
}

type Answer = {role:string; output:string; expected:string[]};

async function work(answers:Answer[] = []) {
  const {workOne} = await import('../src/server/runs');
  const savedFetch = globalThis.fetch;
  let answered = 0;
  try {
    globalThis.fetch = async (url,init) => {
      assert.equal(String(url),'https://api.openai.com/v1/responses');
      const payload = JSON.parse(String(init?.body)) as {instructions:string; input:{content:string}[]; tools?:unknown[]};
      assert.ok(!payload.tools?.length);
      let text = inScopeReply;
      if(!payload.instructions.includes('업무 범위 판정:')) {
        const next = answers[answered++];
        assert.ok(next,'응답 순서에서 예상하지 못한 모델 호출입니다.');
        assert.equal(/^역할: (.+)$/m.exec(payload.instructions)?.[1],next.role);
        const {request,context} = JSON.parse(payload.input.at(-1)!.content) as {request:string; context:string};
        for(const value of next.expected) assert.ok((request+'\n'+context).includes(value),value);
        text = next.output;
      }
      return Response.json({output:[{type:'message',content:[{type:'output_text',text}]}]});
    };
    assert.ok(await workOne(),'공정 계측 실습 실행이 있어야 합니다.');
    assert.equal(answered,answers.length);
  } finally {
    globalThis.fetch = savedFetch;
  }
}

async function send(page:Page,action:string,button:Locator) {
  const [response] = await Promise.all([
    page.waitForResponse(item=>item.url().endsWith('/api/studio')&&item.request().postDataJSON()?.action===action),
    button.press('Enter'),
  ]);
  assert.ok(response.ok(),action+' · '+response.status());
  return (await response.json()).data;
}

async function runCopy(page:Page, {width,id,reviewEvidence,decision,reason,owner}:typeof scenarios[number]) {
  await page.getByRole('button',{name:'시험 실행',exact:true}).click();
  const panel = page.getByRole('tabpanel',{name:'실행 결과'});
  const {id:runId} = await send(page,'run.start',panel.getByRole('button',{name:'질문 실행',exact:true}));
  await work();

  const turn = panel.locator('[data-run-turn="'+runId+'"]');
  const files = turn.getByRole('region',{name:'결과 파일'});
  await expect(files).toHaveCount(0);
  await page.setViewportSize({width:width/2,height:900});
  const form = panel.locator('.run-wait');
  const continueRun = form.getByRole('button',{name:'같은 실행 이어가기',exact:true});
  await form.getByRole('textbox',{name:'실습 사례 필수',exact:true}).fill(id);
  await send(page,'run.reply',continueRun);

  const proposal = '담당자가 검토 의견을 정리했습니다.';
  const drafts = ['계측 분류별 기준을 확인했습니다.','공정 이력의 원본을 대조했습니다.','공정 이력을 검토했습니다.',proposal];
  await work(roles.slice(0,4).map(({title:role},index)=>({role,output:drafts[index],expected:['AX-ETCH-'+id]})));
  const reviewOrder = [priority,directRole+': L202',historyRole+': L203'];
  const pendingScope = /최종 영향 범위[^\n]*품질 담당자 판단/;
  const cdEvidence = ['21.4 nm','21.5 nm','관리 상한 20.8 nm','규격 상한 22 nm'];
  for(const evidence of [...reviewOrder,pendingScope,...cdEvidence,...reviewEvidence]) await expect(form).toContainText(evidence);
  await expect(form).toContainText(proposal);
  await expect(files).toHaveCount(0);
  for(const [name,value] of Object.entries({'품질 판단':decision,'판단 이유':reason,'다음 담당자':owner,'기한':due})) {
    await form.getByRole('textbox',{name:name+' 필수',exact:true}).fill(value);
  }
  await send(page,'run.reply',continueRun);

  const writerNote = '현장 메모와 후속 검토 일정을 함께 공유합니다.';
  await work([{role:roles[4].title,output:writerNote,expected:[priority,decision,reason,owner,due]}]);
  await expect(panel.locator('.run-answer-meta .run-state')).toHaveText('완료');
  await expect(turn.locator('.run-output')).toContainText(priority);
  await expect(files.getByRole('button',{name:/내려받기$/})).toHaveCount(3);
  for(const name of ['공정-이슈-카드.md','LOT-대조표.csv','품질-판단-기록.md']) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      files.getByRole('button',{name:name+' 내려받기',exact:true}).press('Enter'),
    ]);
    assert.equal(download.suggestedFilename(),name);
    const content = await readFile((await download.path())!,'utf8');
    if(name === 'LOT-대조표.csv') {
      const rows = parseCsv(content);
      for(const category of ['TNC','OCD','CD','OVL','INS']) assert.ok(rows.some(row=>row.includes(category)),category);
      assert.ok(rows.some(row=>row.includes('TNC')&&row.includes('at% N')));
      const [header,...records] = rows;
      const field = (row:string[],name:string)=>row[header.indexOf(name)];
      const lotRows = records.filter(row=>field(row,'구분')==='LOT 이력');
      const litho = records.find(row=>field(row,'원본')===id+'-LITHO-202');
      assert.ok(litho,'L202 노광 이력');
      assert.deepEqual([field(litho,'OVL 기준 레이어'),field(litho,'레이어')],['M0','M1']);
      for(const axis of ['X','Y']) {
        const overlay = records.find(row=>field(row,'원본')===id+'-OVL-'+axis);
        assert.ok(overlay);
        assert.equal(field(overlay,'공정 이력 원본'),field(litho,'원본'));
      }
      for(const [lot,status] of [['L202',directRole],['L203',historyRole]]) {
        assert.ok(lotRows.some(row=>field(row,'LOT')===lot&&field(row,'상태')===status),id+' · '+lot+' · '+status);
      }
      if(id==='B') {
        for(const [category,reason] of [['OCD','모델판'],['INS','기록 누락']]) {
          assert.ok(records.some(row=>field(row,'분류')===category&&field(row,'사유').includes(reason)),category+' · '+reason);
        }
      }
    } else {
      for(const value of [...reviewOrder,decision,reason,owner,due]) assert.ok(content.includes(value),name+' · '+value);
      for(const evidence of [pendingScope,...reviewEvidence]) assert.match(content,evidence,name);
      if(name === '공정-이슈-카드.md') {
        for(const value of cdEvidence) assert.ok(content.includes(value),name+' · '+value);
        assert.ok(content.includes(writerNote),name+' · 작성 담당 의견');
      }
    }
  }
}

async function inspect(baseURL:string,withWorker:boolean) {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chrome)?chrome:undefined)});
  try {
    for(const scenario of scenarios) {
      const {width,id} = scenario;
      const context = await browser.newContext({baseURL,viewport:{width,height:900}});
      try {
        await registerBrowserAccount(context);
        const page = await context.newPage();
        await openCopy(page,width);
        if(withWorker) await runCopy(page,scenario);
        console.log('PASS '+width+'/'+width/2+'px · 공정 계측 실습 사례 '+id+(withWorker?' · 같은 실행의 품질 판단과 세 파일 내려받기':''));
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

// Standalone after a production build: node --import tsx tests/process-metrology-issue-browser.ts
if(process.env.STUDIO_TEST_URL && !process.env.STUDIO_TEST_DATA_DIR) await inspect(process.env.STUDIO_TEST_URL,false);
else await withOfflineLessonServer(url=>inspect(url,true));
