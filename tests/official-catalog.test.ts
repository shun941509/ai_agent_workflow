import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test, {after, type TestContext} from 'node:test';
import {assetShare, readLibraryAsset, writeAsset} from '../src/server/assets';
import {deleteAsset, listTrashedAssets, restoreAsset} from '../src/server/asset-trash';
import {authenticate, type User} from '../src/server/auth';
import {db} from '../src/server/db';
import {listOfficialCatalog, setOfficialCatalog} from '../src/server/official-catalog';
import {createProject, openProject, publish, revoke, saveProject, snapshot} from '../src/server/projects';

const directory = mkdtempSync(join(tmpdir(), 'studio-official-catalog-'));
process.env.STUDIO_DATA_DIR = directory;
after(() => {
  db().close();
  rmSync(directory, {recursive:true, force:true});
});

const member = (name: string) => authenticate('signup', name, 'catalog-test-password', '').user;

function operators(t: TestContext, ...users: User[]) {
  const previous = process.env.STUDIO_ADMIN_IDS;
  process.env.STUDIO_ADMIN_IDS = users.map(user => user.id).join(',');
  t.after(() => {
    if (previous === undefined) delete process.env.STUDIO_ADMIN_IDS;
    else process.env.STUDIO_ADMIN_IDS = previous;
  });
}

function createPublishedAgent(user: User, title: string) {
  const agent = createProject(user, {lesson:'intro', title});
  const version = snapshot(user, {id:agent.id, revision:agent.revision}).number;
  publish(user, {id:agent.id, version, visibility:'public'});
  return {agent, version};
}

const skillBody = (description: string) => `---\nname: example-skill\ndescription: ${description}\n---\n\n작업 순서를 확인합니다.`;

test('운영자의 공개 소유 항목만 후보에 나타나고 등록된 목록은 계정에 관계없이 동일하다', t => {
  const owner = member('catalog-owner'), otherOperator = member('catalog-other-admin'), reader = member('catalog-reader');
  operators(t, owner, otherOperator, owner);
  const {agent} = createPublishedAgent(owner, '공식 회의록');
  const {agent:otherAgent} = createPublishedAgent(otherOperator, '다른 관리자의 Agent');
  createPublishedAgent(reader, '공식 목록에 제출할 수 없는 Agent');
  const privateAgent = createProject(owner, {lesson:'intro', title:'비공개 Agent'});
  assert.throws(() => listOfficialCatalog({...reader, login:null}), {status:401});
  assert.deepEqual(listOfficialCatalog(reader), {items:[], candidates:[], manageable:[]});
  assert.deepEqual(listOfficialCatalog(owner).candidates.map(item => item.id), [agent.id]);
  assert.throws(() => setOfficialCatalog(reader, {kind:'agent', id:agent.id, listed:true}), {status:403});
  assert.throws(() => setOfficialCatalog(owner, {kind:'agent', id:privateAgent.id, listed:true}), {status:409});
  assert.throws(() => setOfficialCatalog(owner, {kind:'agent', id:otherAgent.id, listed:true}), {status:403});

  const selection = {kind:'agent', id:agent.id, listed:true};
  const description = '회의 메모에서 결정과 후속 작업을 정리합니다.';
  setOfficialCatalog(owner, {...selection, description:` ${description} `});
  setOfficialCatalog(owner, selection);
  setOfficialCatalog(otherOperator, {kind:'agent', id:otherAgent.id, listed:true});
  const ownCatalog = listOfficialCatalog(owner);
  assert.equal(ownCatalog.items.find(item => item.id === agent.id)?.description, description);
  assert.deepEqual(ownCatalog.manageable, [`agent:${agent.id}`]);
  assert.deepEqual(listOfficialCatalog(otherOperator).manageable, [`agent:${otherAgent.id}`]);
  assert.deepEqual(listOfficialCatalog(reader), {items:ownCatalog.items, candidates:[], manageable:[]});
  assert.throws(() => setOfficialCatalog(otherOperator, {...selection, listed:false}), {status:403});

  setOfficialCatalog(owner, {...selection, listed:false});
  assert.ok(!listOfficialCatalog(reader).items.some(item => item.id === agent.id));
  assert.equal(openProject(reader, agent.id, undefined, true).publicVersion, 1);
});

test('공식 Agent는 초안 대신 게시 버전을 제공하며 공유 철회 뒤에는 다시 등록해야 한다', t => {
  const owner = member('catalog-release-owner'), reader = member('catalog-release-reader');
  operators(t, owner);
  const {agent, version} = createPublishedAgent(owner, '첫 게시 이름');
  setOfficialCatalog(owner, {kind:'agent', id:agent.id, listed:true});
  const purpose = '개정된 규칙을 안내합니다.';
  const draft = saveProject(owner, {id:agent.id, revision:agent.revision, title:'두 번째 게시 이름',
    graph:{...agent.graph, agentScope:{mode:'dedicated', purpose}}});
  assert.equal(openProject(owner, agent.id).title, draft.title);
  const published = openProject(owner, agent.id, undefined, true);
  assert.equal(published.title, '첫 게시 이름');
  assert.equal(published.mine, false);
  assert.equal(published.token, undefined);
  assert.equal(published.revision, undefined);
  assert.equal(listOfficialCatalog(reader).items[0]?.version, version);
  const nextVersion = snapshot(owner, {id:agent.id, revision:draft.revision}).number;
  publish(owner, {id:agent.id, version:nextVersion, visibility:'public'});
  assert.deepEqual(listOfficialCatalog(reader).items, [{kind:'agent', id:agent.id, title:draft.title,
    description:purpose, version:nextVersion}]);

  revoke(owner, agent.id);
  assert.deepEqual(listOfficialCatalog(reader).items, []);
  assert.throws(() => openProject(owner, agent.id, undefined, true), {status:403});
  publish(owner, {id:agent.id, version:nextVersion, visibility:'public'});
  assert.deepEqual(listOfficialCatalog(reader).items, []);
  assert.deepEqual(listOfficialCatalog(owner).candidates.map(item => item.id), [agent.id]);
});

test('공식 Skill은 공개된 연결 가능 판을 따르며 목록에서 내려도 공유판은 사용할 수 있다', t => {
  const owner = member('catalog-skill-owner'), reader = member('catalog-skill-reader');
  operators(t, owner);
  const skill = writeAsset(owner, {name:'첫 Skill', kind:'skill', payload:{content:skillBody('검토 순서를 정리합니다.')}});
  const scriptSkill = writeAsset(owner, {name:'실행 요구 Skill', kind:'skill',
    payload:{content:skillBody('스크립트를 실행합니다.'), requiresScripts:true}});
  const document = writeAsset(owner, {name:'일반 문서', kind:'document', payload:{content:'문서 본문'}});
  for (const asset of [skill, scriptSkill, document]) assetShare(owner, asset.id, 'public', false, 1);
  assert.deepEqual(listOfficialCatalog(owner).candidates.map(item => item.id), [skill.id]);
  assert.throws(() => setOfficialCatalog(owner, {kind:'skill', id:document.id, listed:true}), {status:403});
  assert.throws(() => setOfficialCatalog(owner, {kind:'skill', id:scriptSkill.id, listed:true}), {status:409});
  const selection = {kind:'skill', id:skill.id, listed:true};
  setOfficialCatalog(owner, selection);
  writeAsset(owner, {id:skill.id, baseVersion:1, name:'두 번째 Skill', payload:{content:skillBody('새 질문을 분류합니다.')}});
  assert.deepEqual(listOfficialCatalog(reader).items, [{kind:'skill', id:skill.id, title:'첫 Skill',
    description:'검토 순서를 정리합니다.', version:1}]);
  const shared = assetShare(owner, skill.id, 'public', false, 2);
  assert.deepEqual(listOfficialCatalog(reader).items, [{kind:'skill', id:skill.id, title:'두 번째 Skill',
    description:'새 질문을 분류합니다.', version:2}]);
  setOfficialCatalog(owner, {...selection, listed:false});
  assert.deepEqual(listOfficialCatalog(reader).items, []);
  assert.equal(readLibraryAsset(reader, skill.id, 2, undefined, true).version, 2);

  setOfficialCatalog(owner, selection);
  assert.ok(shared.revision);
  deleteAsset(owner, {id:skill.id, revision:shared.revision});
  assert.deepEqual(listOfficialCatalog(reader).items, []);
  const trashed = listTrashedAssets(owner).find(item => item.id === skill.id);
  assert.ok(trashed);
  restoreAsset(owner, {id:skill.id, revision:trashed.revision});
  assetShare(owner, skill.id, 'public', false, 2);
  assert.deepEqual(listOfficialCatalog(reader).items, []);
});
