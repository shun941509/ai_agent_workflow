import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after,test} from 'node:test';
import {strToU8,zipSync} from 'fflate';
import {assetList,assetShare,copyAsset,documentPreviews,grant,pins,readAsset,skillFiles,writeAsset} from '../src/server/assets';
import { authenticate } from '../src/server/auth';
import {db} from '../src/server/db';
import {bindRunAssets} from '../src/server/run-assets';
import {exportMcp} from '../src/server/agent-mcp-export';
import {createBlock} from '../src/domain';
import {NextRequest} from 'next/server';
import {POST} from '../src/app/api/studio/route';

const scratch=mkdtempSync(join(tmpdir(),'studio-asset-tests-'));
process.env.STUDIO_DATA_DIR=scratch;
after(()=>{db().close();rmSync(scratch,{recursive:true,force:true});});
function user(login:string){
  return authenticate('signup',login,'test-pass-resource-924','').user;
}
test('Skill upload preserves relative paths, scripts, and binary assets without evaluation',()=>{
  const zipped=Buffer.from(zipSync({'folder/SKILL.md':strToU8('# 지침'),'folder/scripts/example.ts':strToU8('const value=42;'),'folder/assets/pixel.bin':Uint8Array.from([0,255,1])})).toString('base64');
  const bundle=skillFiles([],zipped);
  assert.deepEqual(bundle.map(f=>f.path),['SKILL.md','scripts/example.ts','assets/pixel.bin']);
  assert.deepEqual(Buffer.from(bundle[2].data,'base64'),Buffer.from([0,255,1]));
  assert.throws(()=>skillFiles([{path:'../SKILL.md',data:'QQ=='}]),/경로/);
  assert.throws(()=>skillFiles([{path:'SKILL.md',data:'QQ=='},{path:'SKILL.md',data:'QQ=='}]),/중복/);
  assert.throws(()=>skillFiles([{path:'scripts/example.ts',data:'QQ=='}]),/SKILL.md/);
});

test('only shared versions can be opened, and revocation invalidates a previous visitor grant',()=>{
  const owner=user('asset-owner-a'),peer=user('asset-user-a');
  const item=writeAsset(owner,{kind:'document',name:'도서관 대출',payload:{content:'대출은 3권'}});
  assert.throws(()=>readAsset(peer,item.id),/권한/);
  const pub=assetShare(owner,item.id,'link',false);
  assert.equal(readAsset(peer,item.id,1,pub.token).payload.content,'대출은 3권');
  grant(peer,'asset',item.id,pub.token!);
  writeAsset(owner,{id:item.id,baseVersion:1,name:'도서관 대출',payload:{content:'대출은 5권'}});
  assert.equal(readAsset(peer,item.id).version,1);
  assert.throws(()=>readAsset(peer,item.id,2),/공유/);
  const independent=copyAsset(peer,item.id,1);
  assetShare(owner,item.id,'link',true);
  assert.throws(()=>readAsset(peer,item.id,1,pub.token),/권한/);
  assert.ok(!assetList(peer).some(a=>a.id===item.id));
  assert.equal(readAsset(peer,independent.id).payload.content,'대출은 3권');
});

test('a regular account can register, use, edit, and share a public HTTPS MCP edition',()=>{
  const owner=user('mcp-self-service-owner'),peer=user('mcp-self-service-peer');
  const name='내 검색 연결';
  const payload={url:'https://example.com/mcp',testUrl:'https://example.org/test-mcp',tools:['lookup'],readOnlyTools:['lookup']};
  const item=writeAsset(owner,{kind:'mcp',name,payload,requestKey:'register-https-mcp'});
  assert.equal(item.visibility,'private');
  assert.equal(writeAsset(owner,{kind:'mcp',name,payload,requestKey:'register-https-mcp'}).id,item.id);
  assert.throws(()=>readAsset(peer,item.id),{status:403});

  const graph={nodes:[createBlock('connection.mcp',{config:{assetId:item.id,version:1}})],edges:[]};
  const tool='mcp.'+item.id+'.lookup';
  const pin={assetId:item.id,version:1};
  const ownedConnection=bindRunAssets(graph,owner).connector(tool,pin);
  assert.deepEqual(ownedConnection?.payload,{...payload,content:'',publicEndpoint:true});

  const link=assetShare(owner,item.id,'link',false,1);
  assert.equal(readAsset(peer,item.id,1,link.token).version,1);
  grant(peer,'asset',item.id,link.token!);
  assert.equal(bindRunAssets(graph,peer).connector(tool,pin)?.payload.publicEndpoint,true);
  assert.throws(()=>writeAsset(peer,{id:item.id,baseVersion:1,name,payload}),{status:403});

  const update={...payload,url:'https://example.com/new-mcp'};
  assert.equal(writeAsset(owner,{id:item.id,baseVersion:1,name,payload:update}).version,2);
  assert.equal(readAsset(peer,item.id).version,1);
  assetShare(owner,item.id,'public',false,2);
  assert.equal(readAsset(peer,item.id,2).payload.url,update.url);
  assert.equal(bindRunAssets(graph,owner).connector(tool,pin)?.payload.url,payload.url);
  const copy=copyAsset(peer,item.id,2);
  assert.equal(copy.visibility,'private');
  assert.equal(readAsset(peer,copy.id).payload.publicEndpoint,true);
});

test('saving a self-service MCP checks both endpoints and rejects server credentials',()=>{
  const owner=user('mcp-restricted-owner');
  const save=(payload:Record<string,unknown>)=>writeAsset(owner,{kind:'mcp',name:'내 MCP',payload:{
    url:'https://example.com/mcp',tools:['lookup'],...payload,
  }});
  assert.throws(()=>save({url:'ftp://example.com/mcp'}),{status:400});
  assert.throws(()=>save({testUrl:'https://localhost/mcp'}),{status:400});
  assert.throws(()=>save({credentialEnv:'STUDIO_CONNECTOR_TEST'}),{status:403});
  assert.ok(!assetList(owner).some(asset=>asset.mine));
  const item=save({publicEndpoint:false,builtin:'library'});
  const {payload}=readAsset(owner,item.id);
  assert.equal(payload.publicEndpoint,true);
  assert.equal(payload.builtin,undefined);
});

function assetRequest(cookie:string|undefined,action:string,data:Record<string,unknown>){
  assert.ok(cookie);
  return POST(new NextRequest('http://localhost/api/studio',{
    method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({action,data}),
  }));
}

test('a public HTTP connection can be saved before checking, without trusting a client tool list',async()=>{
  const {user:owner,cookie}=authenticate('signup','unchecked-mcp-owner','test-pass-resource-924','');
  const input={kind:'mcp',name:'연결 확인 전',payload:{url:'http://example.com/mcp',tools:['lookup'],readOnlyTools:['lookup']}};
  const response=await assetRequest(cookie,'asset.save',input);
  assert.equal(response.status,200);
  const {data:item}=await response.json();
  const {payload}=readAsset(owner,item.id);
  assert.equal(payload.url,input.payload.url);
  assert.deepEqual(payload.tools,[]);
  assert.equal(payload.readOnlyTools,undefined);
  assert.equal(exportMcp('r-123456789abc',item.name,payload).url,undefined);
  const nonPublic=await assetRequest(cookie,'asset.mcpCheck',{url:'http://localhost/mcp'});
  assert.equal(nonPublic.status,400);
});

test('checked tools are bound to the account and address and stored with the saved MCP edition',async t=>{
  const owner=authenticate('signup','checked-mcp-owner','test-pass-resource-924','');
  const peer=authenticate('signup','checked-mcp-peer','test-pass-resource-924','');
  const admins=process.env.STUDIO_ADMIN_IDS;
  process.env.STUDIO_ADMIN_IDS=[owner.user.id,peer.user.id].join(',');
  t.after(()=>{if(admins===undefined)delete process.env.STUDIO_ADMIN_IDS;else process.env.STUDIO_ADMIN_IDS=admins;});
  const url='http://mcp.example.org/lookup';
  const requests:string[]=[];
  const fetchMock=t.mock.method(globalThis,'fetch',async(input:string,init:RequestInit)=>{
    const rpc=JSON.parse(String(init.body));
    requests.push(rpc.method);
    if(input!==url)throw Error('fixture is unavailable');
    if(rpc.method==='notifications/initialized')return new Response(null,{status:204});
    assert.ok(rpc.method==='initialize'||rpc.method==='tools/list');
    const result=rpc.method==='initialize'?{protocolVersion:'2025-03-26'}:{tools:[{name:'lookup',inputSchema:{type:'object'}}]};
    return Response.json({jsonrpc:'2.0',id:rpc.id,result});
  });

  const failed=await assetRequest(owner.cookie,'asset.mcpCheck',{url:url+'/unavailable'});
  assert.equal(failed.status,502);
  const checked=await assetRequest(owner.cookie,'asset.mcpCheck',{url});
  assert.equal(checked.status,200);
  const {data:{tools,confirmation}}=await checked.json();
  assert.deepEqual(requests,['initialize','initialize','notifications/initialized','tools/list']);
  assert.deepEqual(tools,['lookup']);

  const input={kind:'mcp',name:'확인한 연결',payload:{url,testUrl:'http://localhost/unused'},mcpConfirmation:confirmation};
  const initial=await assetRequest(owner.cookie,'asset.save',{...input,requestKey:'checked-mcp-save'});
  assert.equal(initial.status,200);
  const {data:item}=await initial.json();
  assert.deepEqual(readAsset(owner.user,item.id,1).payload.tools,['lookup']);
  assert.equal(readAsset(owner.user,item.id,1).payload.testUrl,undefined);
  const copiedResponse=await assetRequest(peer.cookie,'asset.save',input);
  const {data:peerItem}=await copiedResponse.json();
  assert.deepEqual(readAsset(peer.user,peerItem.id).payload.tools,[]);
  const rename=await assetRequest(owner.cookie,'asset.save',{id:item.id,baseVersion:1,name:'이름 수정',payload:{url}});
  assert.equal(rename.status,200);
  assert.deepEqual(readAsset(owner.user,item.id,2).payload.tools,['lookup']);
  const move=await assetRequest(owner.cookie,'asset.save',{...input,id:item.id,baseVersion:2,payload:{url:url+'/moved'}});
  assert.equal(move.status,200);
  assert.deepEqual(readAsset(owner.user,item.id,3).payload.tools,[]);
  assert.deepEqual(readAsset(owner.user,item.id,1).payload.tools,['lookup']);
  assert.equal(fetchMock.mock.callCount(),4);
});

test('private and required-script dependencies block publication; published references pin a version',()=>{
  const owner=user('asset-owner-b');
  const source=writeAsset(owner,{kind:'document',name:'내 규정',payload:{content:'자료'}});
  const g={nodes:[createBlock('resource.context',{config:{assetId:source.id}})],edges:[]};
  assert.throws(()=>pins(g,owner,'public'),/공개/);
  assetShare(owner,source.id,'public',false);
  assert.equal(Number(pins(g,owner,'public').nodes[0].config.version),1);
  const skill=writeAsset(owner,{kind:'skill',name:'변환',payload:{content:'# 변환',requiresScripts:true}});
  assert.throws(()=>pins({nodes:[createBlock('instruction.skill',{config:{assetId:skill.id}})],edges:[]},owner),/스크립트/);
});

test('an old link rotation leaves the current published edition and visibility intact',()=>{
  const owner=user('share-revision-owner');
  const item=writeAsset(owner,{kind:'document',name:'규정',payload:{content:'3권'}});
  const first=assetShare(owner,item.id,'link',false,1);
  writeAsset(owner,{id:item.id,baseVersion:1,name:'규정',payload:{content:'5권'}});
  const second=assetShare(owner,item.id,'link',false,2);
  assert.throws(()=>assetShare(owner,item.id,'link',true,1,first.revision),{status:409});
  assert.equal(assetList(owner).find(asset=>asset.id===item.id)?.publicVersion,2);
  const rotated=assetShare(owner,item.id,'link',true,undefined,second.revision);
  assert.equal(rotated.publicVersion,2);
  assert.deepEqual(rotated.releasedVersions,[2,1]);
  assert.notEqual(rotated.token,second.token);
  assetShare(owner,item.id,'private',false);
  assert.throws(()=>assetShare(owner,item.id,'link',true,2,rotated.revision),{status:409});
  assert.equal(assetList(owner).find(asset=>asset.id===item.id)?.visibility,'private');
});

test('a replay recovers the same private copy of either an edition or a conflicted draft',()=>{
  const owner=user('retry-copy-owner');
  const original=writeAsset(owner,{kind:'document',name:'규정',payload:{content:'3권'}});
  const draft={kind:'document',name:'규정 사본',payload:{content:'7권'},requestKey:'retry-draft-copy'};
  const saved=writeAsset(owner,draft);
  assert.equal(writeAsset(owner,draft).id,saved.id);
  writeAsset(owner,{id:saved.id,baseVersion:1,name:'새 규정',payload:{content:'9권'}});
  const receipt=writeAsset(owner,draft);
  assert.equal(receipt.version,1);
  assert.equal(receipt.name,draft.name);
  assert.equal(readAsset(owner,receipt.id,receipt.version).payload.content,'7권');
  assert.throws(()=>writeAsset(owner,{...draft,payload:{content:'9권'}}),{status:409});
  const copy=copyAsset(owner,original.id,1,undefined,'retry-edition-copy');
  assert.equal(copyAsset(owner,original.id,1,undefined,'retry-edition-copy').id,copy.id);
  assert.equal(assetList(owner).filter(item=>item.mine).length,3);
});

test('retrying an edition save returns that edition even after another edit',()=>{
  const owner=user('retry-edition-owner');
  const original=writeAsset(owner,{kind:'document',name:'규정',payload:{content:'3권'}});
  const edit={id:original.id,baseVersion:1,name:'둘째 판 규정',payload:{content:'5권'},requestKey:'retry-existing-edition'};
  assert.equal(writeAsset(owner,edit).version,2);
  writeAsset(owner,{...edit,baseVersion:2,name:'셋째 판 규정',payload:{content:'7권'},requestKey:'different-edition'});
  const replay=writeAsset(owner,edit);
  assert.equal(replay.version,2);
  assert.equal(replay.name,edit.name);
  assert.equal(readAsset(owner,original.id).version,3);
  assert.throws(()=>writeAsset(owner,{...edit,requestKey:'stale-save'}),{status:409});
  assert.throws(()=>writeAsset(owner,{...edit,baseVersion:3}),{status:409});
});

test('canvas excerpts show only the requested readable document edition',()=>{
  const owner=user('preview-owner'),peer=user('preview-reader');
  const source=writeAsset(owner,{kind:'document',name:'이용규정',payload:{content:'대출 한도는 3권입니다. 다음 문장입니다.'}});
  const shared=assetShare(owner,source.id,'link',false);
  writeAsset(owner,{id:source.id,baseVersion:1,name:'이용규정',payload:{content:'대출 한도는 5권입니다.'}});
  const first={id:source.id,version:1,token:shared.token};
  const second={...first,version:2};
  const skill=writeAsset(owner,{kind:'skill',name:'지침',payload:{content:'내부 지침'}});
  assert.deepEqual(documentPreviews(owner,[first,second,{id:skill.id}]),['대출 한도는 3권입니다.','대출 한도는 5권입니다.','']);
  assert.deepEqual(documentPreviews(peer,[first,second,{id:'missing'}]),['대출 한도는 3권입니다.','','']);
  assetShare(owner,source.id,'link',true);
  assert.deepEqual(documentPreviews(peer,[first]),['']);
});
