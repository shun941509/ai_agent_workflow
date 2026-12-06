import {statSync} from 'node:fs';
import {resolve} from 'node:path';
import {localOpenCodeAgentGraph, localOpenCodeGuideFromGraph} from '../src/domain/local-opencode-agent';
import {localOpenCodeExamples} from '../src/domain/local-opencode-examples';
import type {User} from '../src/server/auth';
import {one} from '../src/server/db';
import {createProject, openProject, publish, snapshot} from '../src/server/projects';

const [ownerLogin, ...extra] = process.argv.slice(2);
if (!ownerLogin || extra.length) {
  throw new Error('사용법은 node --import tsx scripts/publish-local-opencode-agents.ts <소유자 로그인 이름>입니다.');
}

const database = resolve(process.env.STUDIO_DATA_DIR || '.studio-data', 'studio.sqlite');
if (!statSync(database, {throwIfNoEntry:false})?.isFile()) {
  throw new Error('작업실 데이터베이스를 찾을 수 없습니다. STUDIO_DATA_DIR을 확인하세요.');
}

const owner = one<User>('SELECT id, login FROM people WHERE login=?', ownerLogin);
if (!owner?.login) throw new Error('지정한 작업실 소유자 계정을 찾을 수 없습니다.');

const examples = Object.values(localOpenCodeExamples);
for (const example of examples) {
  if (!statSync(resolve('public', '.' + example.downloadHref), {throwIfNoEntry:false})?.isFile()) {
    throw new Error('배포 ZIP을 찾을 수 없습니다. ' + example.downloadHref);
  }
}

for (const example of examples) {
  const requestKey = 'local-opencode-guide-initial:' + example.id;
  const existing = one<{project:string}>(
    'SELECT project FROM project_creation_requests WHERE owner=? AND request_key=?', owner.id, requestKey);
  const project = existing
    ? openProject(owner, existing.project)
    : createProject(owner, {title:example.title, graph:localOpenCodeAgentGraph(example), requestKey});
  if (!project.graph || project.title !== example.title || localOpenCodeGuideFromGraph(project.graph)?.guide !== example.guide) {
    throw new Error('편집된 초안이 있습니다. 작업실에서 게시할 판을 확인하세요. ' + example.title);
  }

  if (project.visibility !== 'public' || !project.publicVersion) {
    const {number} = snapshot(owner, {id:project.id, revision:project.revision, requestKey});
    publish(owner, {id:project.id, version:number, visibility:'public',
      expectedVisibility:project.visibility, expectedPublicVersion:project.publicVersion});
  }

  const published = openProject(owner, project.id, undefined, true);
  if (!published.publicVersion || !published.graph || localOpenCodeGuideFromGraph(published.graph)?.guide !== example.guide) {
    throw new Error('게시된 사용법을 확인하세요. ' + example.title);
  }
  console.log(JSON.stringify({example:example.id, title:published.title, version:published.publicVersion, path:'/?agent=' + published.id}));
}
