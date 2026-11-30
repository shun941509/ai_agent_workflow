// Run against a disposable local Studio with STUDIO_TEST_URL set:
// node --import tsx tests/capture-block-photos.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import { palette } from '../src/domain/catalog.ts';
import { createBlock } from '../src/domain/graph.ts';
import { registerBrowserAccount } from './browser-account.ts';

const url = new URL(process.env.STUDIO_TEST_URL ?? '');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), '격리한 로컬 시험 서버를 지정하세요.');
const root = new URL('../public/guide/blocks/', import.meta.url);
const manifest = new URL('../src/ui/guide/block-photos.json', import.meta.url);
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('next/package.json'))('sharp');

// Each key is an inspector field. Buttons and composite controls use their visible editor label.
const shots = {
  'input.user_request': [['question'], {question:'토요일에 회원증을 만들려면 무엇을 가져가야 하나요?'}],
  'agent.task': [['작업 방식','goal'], {goal:'이용규정에서 첫 회원증 발급 준비물을 찾아 안내해요.',instruction:'확인한 준비물을 한 문장으로 답하세요.'}],
  'output.answer': [['종료 방식','format'], {format:'text'}],
  'resource.context': [['content','변경 적용'], {content:'첫 회원증 발급에는 신분증이 필요합니다.\n토요일은 오전 10시에 문을 엽니다.'}],
  'input.form': [['prompt','fields'], {prompt:'어느 지점에서 책을 받으실 건가요?', fields:['수령 지점']}],
  'file.input': [['accept','attachmentMode'], {accept:'.csv,.json',attachmentMode:'initial'}],
  'document.read': [['format'], {format:'csv'}],
  'file.create': [['fileName','format'], {fileName:'대출.csv',format:'csv'}],
  'ai.classify': [['categories','instruction'], {categories:['대출','예약'],instruction:'예약한 책의 수령 문의는 예약으로 분류하세요.'}],
  'control.branch': [['path','operator','expected'], {path:'권수',operator:'greater',expected:'3'}],
  'knowledge.search': [['query','storeKey'], {query:'토요일',storeKey:'운영 규정',version:'1'}],
  'quality.evidence': [['criterion','requireOriginal'], {criterion:'토요일에 문을 여는 시각을 원문에서 확인하세요.',requireOriginal:true}],
  'tool.invoke': [['tool','args'], {tool:'reservations.list',args:{}}],
  'approval.action': [['tool','args','prompt'], {tool:'reservations.cancel',args:{reservationId:'R-17'},prompt:'예약 R-17을 취소할까요?'}],
  'data.transform': [['operation','path'], {operation:'select',path:'예약.지점'}],
  'data.validate': [['requiredFields','types'], {requiredFields:['권수'],types:{권수:'number'}}],
  'error.handle': [['strategy','message'], {strategy:'continue',message:'예약 조회에 실패했어요. 안내 데스크로 문의해 주세요.'}],
  'safety.redact': [['operation','categories'], {operation:'mask',categories:['email','phone']}],
  'agent.team': [['goal','responsible','팀 열기'], {}],
  'agent.delegate': [['작업 방식','role','instruction'], {role:'예약 담당',instruction:'예약 정보에서 수령 지점을 확인하세요.'}],
  'control.parallel': [['failurePolicy','maxConcurrency'], {maxConcurrency:2,failurePolicy:'collect'}],
  'control.join': [['merge','partialFailure'], {merge:'sections',partialFailure:'report'}],
  'workflow.call': [['작업 방식','호출할 Workflow','Workflow 버전'], {}],
  'review.human': [['prompt'], {prompt:'수령 지점과 신청 마감 시각을 확인해 주세요.'}],
  'memory.access': [['operation','key'], {operation:'write',key:'선호 지점'}],
  'control.trigger': [['trigger','schedule'], {trigger:'schedule',schedule:'매일 09:00'}],
  'control.loop': [['내부 Workflow 열기','maxIterations'], {maxIterations:3}],
  'agent.select_candidate': [['작업 방식','candidates','criterion'], {candidates:['예약 담당','운영시간 담당'],criterion:'문의 내용에 맞는 담당자를 고르세요.'}],
  'quality.evaluate': [['criterion','threshold'], {criterion:'수령 지점과 시각이 모두 적혀 있나요?',threshold:80}],
  'agent.create_dynamic': [['role','instruction','separator'], {role:'지점 조사 담당',instruction:'각 지점의 운영시간을 확인하세요.',separator:','}],
  'knowledge.manage': [['operation','storeKey','version'], {operation:'index',storeKey:'운영 규정',version:'2'}],
  'context.compress': [['preserve','maxLength'], {preserve:'파일 이름, 원문 위치',maxLength:250}],
};
assert.deepEqual(Object.keys(shots).sort(), palette.map(item => item.type).sort());

const browser = await chromium.launch({channel:'chrome'});
try {
  const context = await browser.newContext({baseURL:url.origin, viewport:{width:1440,height:1080},
    deviceScaleFactor:2, colorScheme:'light', reducedMotion:'reduce'});
  await registerBrowserAccount(context);
  async function api(action, data) {
    const response = await context.request.post('/api/studio', {data:{action,data}});
    const result = await response.json();
    assert.ok(response.ok(), action + ' ' + (result.error ?? ''));
    return result.data;
  }
  const referenced = await api('project.create', {lesson:'beginner'});
  const version = await api('versions.save', {id:referenced.id, revision:referenced.revision});
  const nodes = palette.map(({type,name}, i) => createBlock(type, {id:type,title:name,
    x:40 + i % 4 * 250, y:40 + Math.floor(i / 4) * 180,
    config:type === 'workflow.call' ? {workflowId:referenced.id,version:String(version.number)} : shots[type][1]}));
  const edges = [];
  for (const {type, inputs} of palette) {
    for (const port of inputs.filter(p => p.kind === 'data' && p.required)) {
      const source = type === 'document.read' ? 'file.input' : type === 'quality.evidence' ? 'knowledge.search' : 'input.user_request';
      edges.push({id:'input-'+type+'-'+port.id,from:source,to:type,kind:'data',out:'value',input:port.id});
    }
  }
  const project = await api('project.create',{title:'도서관 안내 설정 예시',graph:{nodes,edges}});
  const teamProject = await api('project.create',{lesson:'parallel'});
  const page = await context.newPage();
  await mkdir(root,{recursive:true});
  const photos = {};

  async function openList(id) {
    await page.goto('/?edit='+id);
    const list = page.getByRole('button',{name:'목록으로 편집',exact:true});
    await list.click();
    await expect(list).toHaveAttribute('aria-pressed','true');
    await page.evaluate(() => document.fonts.ready);
  }
  async function save(type, clip, points) {
    const png = await page.screenshot({clip, animations:'disabled'});
    const {data,info} = await sharp(png).webp({quality:91}).toBuffer({resolveWithObject:true});
    await writeFile(new URL(type+'.webp',root),data);
    const marks = points.map(({x,y,label}) => ({
      x:Number(((x-clip.x)/clip.width*100).toFixed(2)),
      y:Number(((y-clip.y)/clip.height*100).toFixed(2)),label,
    }));
    for (const point of marks) assert.ok(point.x>0 && point.x<100 && point.y>0 && point.y<100, type+' '+point.label);
    photos[type] = {width:info.width,height:info.height,marks};
    console.log(type, info.width+'×'+info.height, marks.map(p=>p.label).join(' · '));
  }
  const inspector = page.locator('#ws-panel-properties');
  async function captureInspector(type, nodeId) {
    const node = page.locator('[data-canvas-block="'+nodeId+'"]');
    await node.press('Enter');
    await expect(node).toHaveAttribute('aria-pressed','true');
    const definition = palette.find(item=>item.type===type);
    const targets = [];
    for (const key of shots[type][0]) {
      const field = definition.fields.find(f=>f.key===key);
      if (field?.advanced && !await inspector.locator('[data-field-key="'+key+'"]').isVisible()) {
        await inspector.locator('summary').filter({hasText:'고급 설정'}).click();
      }
      let el = field ? inspector.locator('[data-field-key="'+key+'"]') :
        inspector.getByText(key,{exact:true}).first();
      if (!field && await el.evaluate(node=>node.tagName==='SPAN' && node.parentElement.tagName==='LABEL')) el=el.locator('..');
      await expect(el, type+' '+key).toBeVisible();
      targets.push({el,label:field?.label ?? key});
    }
    const first = await targets[0].el.boundingBox();
    const panel = await inspector.boundingBox();
    const scroll = await inspector.evaluate(el=>el.scrollTop);
    // Include the inspector heading for nearby fields, and the settings themselves for deeper sections.
    const firstAt=first.y-panel.y+scroll;
    const start=firstAt<275 ? 0 : Math.max(0, firstAt-20);
    await inspector.evaluate((el,y)=>{el.scrollTop=y;},start);
    const boxes=await Promise.all(targets.map(t=>t.el.boundingBox()));
    const bottom=Math.ceil(Math.max(...boxes.map(b=>b.y+b.height))+16);
    const top=Math.max(Math.ceil(panel.y+4),start===0?Math.ceil(panel.y+4):Math.floor(boxes[0].y-15));
    const clip={x:Math.ceil(panel.x+1),y:top,width:Math.floor(panel.width-3),
      height:Math.min(Math.ceil(panel.y+panel.height)-top,bottom-top)};
    const points = boxes.map((b,i)=>({
      // The gutter beside the label stays clear even on fields with a '넓게 쓰기' action at the right.
      x:Math.max(panel.x+11,b.x-11),
      y:b.y+Math.min(13,b.height/2),label:targets[i].label,
    }));
    await save(type,clip,points);
  }
  await openList(project.id);
  for (const {type} of palette.filter(item=>item.type!=='agent.team')) {
    await captureInspector(type,type);
  }
  await openList(teamProject.id);
  await captureInspector('agent.team','team');
  await inspector.getByRole('button',{name:'팀 열기',exact:true}).click();
  await page.getByRole('button',{name:'전체 보기',exact:true}).click();
  const canvas=page.locator('.ws-canvas');
  const roles=['hours','membership','summary'];
  await expect(canvas.locator('[data-canvas-block="summary"]')).toBeVisible();
  const inner=await canvas.boundingBox();
  const blocks=await canvas.locator('[data-canvas-block]').evaluateAll(items=>items.map(el=>{
    const {x,y,right,bottom}=el.getBoundingClientRect();return {x,y,right,bottom};
  }));
  const x=Math.max(Math.ceil(inner.x),Math.floor(Math.min(...blocks.map(b=>b.x))-18));
  const y=Math.max(Math.ceil(inner.y),Math.floor(Math.min(...blocks.map(b=>b.y))-26));
  const width=Math.min(Math.floor(inner.x+inner.width),Math.ceil(Math.max(...blocks.map(b=>b.right))+18))-x;
  const height=Math.min(Math.floor(inner.y+inner.height),Math.ceil(Math.max(...blocks.map(b=>b.bottom))+26))-y;
  const points = [];
  for (const role of roles) {
    const node=canvas.locator('[data-canvas-block="'+role+'"]');
    const box=await node.boundingBox();
    points.push({x:box.x+box.width*.25,y:box.y-9,label:await node.locator('strong').innerText()});
  }
  await save('agent.team.inner',{x,y,width,height},points);
  assert.equal(Object.keys(photos).length,palette.length+1);
  await writeFile(manifest,JSON.stringify(photos,null,2)+'\n');
} finally {
  await browser.close();
}
