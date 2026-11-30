import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after, test} from 'node:test';
import {createBlock, type Block, type Graph} from '../src/domain';
import {canSetExportModel, exportModelBindingError} from '../src/domain/agent-export';
import {palette} from '../src/domain/catalog';
import {prepareAgentExport, previewAgentExport} from '../src/server/agent-export';
import {authenticate} from '../src/server/auth';
import {db} from '../src/server/db';
import {createProject, snapshot} from '../src/server/projects';

const directory=mkdtempSync(join(tmpdir(),'studio-export-models-'));
process.env.STUDIO_DATA_DIR=directory;
assert.equal(db().location(),join(directory,'studio.sqlite'));
after(()=>{db().close();rmSync(directory,{recursive:true,force:true});});
const user=authenticate('signup','export-models-test','test-only-passphrase','').user;
const project=createProject(user,{title:'모델 설정'});

function graph(...nodes:Block[]):Graph {return {nodes,edges:[]};}
function custom(id:string){return createBlock('ai.single_task',{id,title:'검토',config:{exportModelMode:'custom'}});}
function preview(design:Graph){
  const request={id:project.id,title:'모델 설정',graph:design};
  const result=previewAgentExport(user,request);
  return {result,download:(modelBindings?:unknown,selected:string[]=[])=>prepareAgentExport(user,{
    ...request,previewId:result.previewId,selected,modelBindings,
  })};
}

test('the eight direct LLM palette entries and their direct execution modes can select a model',()=>{
  const eligible=palette.filter(item=>canSetExportModel(createBlock(item.type))).map(item=>item.type).sort();
  assert.deepEqual(eligible,['agent.task','ai.classify','agent.select_candidate','agent.delegate','agent.create_dynamic',
    'quality.evaluate','quality.evidence','context.compress'].sort());
  for(const type of ['ai.single_task','agent.coordinate','agent.handoff'])assert.ok(canSetExportModel(createBlock(type)));
  for(const type of ['agent.delegate','agent.handoff','agent.create_dynamic','agent.team','workflow.call']){
    assert.equal(canSetExportModel(createBlock(type,{graph:graph(custom('child'))})),false);
  }
});

test('only custom direct steps get bindings, separated by nesting even for identical labels and IDs',()=>{
  const reviewer=custom('duplicate');
  Object.assign(reviewer.config,{exportModelId:'forged-name',exportModelEnvVar:'FORGED_NAME',modelBindings:[{envVar:'FORGED_NAME'}]});
  const delegated=createBlock('agent.delegate',{id:'branch',title:'분담',
    config:{exportModelMode:'custom'},graph:graph(custom('duplicate'))});
  const doc=createBlock('resource.context',{id:'reference',config:{content:'참고할 문서'}});
  const design=graph(reviewer,delegated,doc,createBlock('data.transform',{config:{exportModelMode:'custom'}}),
    createBlock('ai.classify',{config:{exportModelMode:'main'}}));
  const {result,download}=preview(design);
  const expected=[{stepPath:['0'],step:'검토'},{stepPath:['1','0'],step:'분담 › 검토'}];
  assert.deepEqual(result.modelBindings,expected);
  assert.deepEqual(download().modelBindings,expected);
  const modelBindings=[{stepPath:['1','0'],envVar:'REVIEW_KEY'},{stepPath:['0'],modelId:'provider/model:edition'}];
  const selected=result.resources.filter(resource=>resource.available).map(resource=>resource.key);
  assert.equal(selected.length,1);
  for(const resources of [[],selected]){
    const pkg=download(modelBindings,resources);
    assert.deepEqual(pkg.modelBindings,[{...expected[0],modelId:'provider/model:edition'},{...expected[1],envVar:'REVIEW_KEY'}]);
    assert.ok(!JSON.stringify(pkg.graph).includes('FORGED_NAME'));
    assert.ok(!JSON.stringify(pkg.graph).includes('forged-name'));
    assert.equal(pkg.graph.nodes[1].config.exportModelMode,undefined);
    assert.equal(pkg.graph.nodes[3].config.exportModelMode,undefined);
  }
  assert.deepEqual(preview(design).result,result);
  assert.deepEqual(download().modelBindings,expected);
});

test('the same saved workflow edition shares one custom slot and rejects a stale preview',()=>{
  const child=createProject(user,{title:'공유 검토',graph:graph(custom('child-step'))});
  snapshot(user,{id:child.id,revision:child.revision});
  const call=(id:string)=>createBlock('workflow.call',{id,config:{workflowId:child.id,version:1}});
  const parent=graph(call('first'),call('second'),custom('child-step'));
  const {result,download}=preview(parent);
  assert.deepEqual(result.modelBindings.map(slot=>slot.stepPath),[['0','0'],['2']]);
  assert.equal(download().modelBindings?.length,2);
  const changed=structuredClone(parent);
  delete changed.nodes[2].config.exportModelMode;
  assert.throws(()=>prepareAgentExport(user,{id:project.id,title:'모델 설정',graph:changed,
    selected:[],previewId:result.previewId,modelBindings:[{stepPath:['2'],modelId:'model'}]}),{status:409});
});

test('legacy graphs require no export configuration and reject assignments to Main steps',()=>{
  const {result,download}=preview(graph(createBlock('agent.task')));
  assert.deepEqual(result.modelBindings,[]);
  assert.equal(download().modelBindings,undefined);
  assert.throws(()=>download([{stepPath:['0'],modelId:'model'}]),{status:400});
});

test('a download accepts names only, validates the current slot and never echoes a pasted credential',()=>{
  const {download}=preview(graph(custom('first'),custom('second')));
  const marker='sk-proj-synthetic-example';
  const wrong=[
    null,{},[{stepPath:[0]}],[{stepPath:['9']}],[{stepPath:['0']},{stepPath:['0']}],
    [{stepPath:['0'],apiKey:marker}],[{stepPath:['0'],envVar:marker}],[{stepPath:['0'],modelId:marker}],
    [{stepPath:['0'],modelId:'provider/'+marker}],[{stepPath:['0'],modelId:'model:'+marker}],
    [{stepPath:['0'],modelId:null}],[{stepPath:['0'],envVar:'REVIEW_KEY='+marker}],
    [{stepPath:['0'],modelId:'https://example.test/model'}],[{stepPath:['0'],envVar:'PATH'}],
    [{stepPath:['0'],envVar:'STUDIO_DATA_DIR'}],[{stepPath:['0'],envVar:'A\nB'}],
    [{stepPath:['0'],envVar:'Review_Key'},{stepPath:['1'],envVar:'REVIEW_KEY'}],
  ];
  for(const input of wrong)assert.throws(()=>download(input),(error:any)=>error.status===400 && !error.message.includes(marker));
  const bindings=download([{stepPath:['0'],modelId:'org/reviewer-v1.2',envVar:'REVIEW_KEY'},
    {stepPath:['1'],envVar:'REVIEW_KEY'}]).modelBindings!;
  assert.deepEqual(bindings.map(slot=>slot.envVar),['REVIEW_KEY','REVIEW_KEY']);
  assert.equal(exportModelBindingError('org/model:edition',''),undefined);
  assert.equal(exportModelBindingError('','OPENAI_API_KEY'),undefined);
  assert.deepEqual(download([{stepPath:['0'],envVar:'STUDIO_REVIEW_API_KEY'},{stepPath:['1'],envVar:'SK_REVIEW_KEY'}])
    .modelBindings?.map(slot=>slot.envVar),['STUDIO_REVIEW_API_KEY','SK_REVIEW_KEY']);
  assert.equal(exportModelBindingError('',''),undefined);
});
