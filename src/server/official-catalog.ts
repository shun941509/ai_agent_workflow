import {
  OFFICIAL_CATALOG_DESCRIPTION_LIMIT,
  type OfficialCatalog,
  type OfficialCatalogItem,
  type OfficialCatalogKind,
} from '../domain/official-catalog';
import {authoredSkillDescription} from './agent-skill-export';
import type {User} from './auth';
import {all, one, set, tx} from './db';
import {requireThat, stringArg, StudioError} from './errors';
import {isStudioOperator, studioOperatorIds} from './operators';

type CatalogRow = Omit<OfficialCatalogItem, 'description'> & {
  owner: string;
  listed: number;
  description: string | null;
  descriptionSource: string | null;
};

function catalogRows(owner: string | null, target?: Pick<OfficialCatalogItem, 'kind' | 'id'>) {
  return all<CatalogRow>(`WITH operators AS (SELECT DISTINCT value AS id FROM json_each(?)), eligible AS (
      SELECT p.id, p.owner, 'agent' AS kind, v.title, v.number AS version,
        c.project IS NOT NULL AS listed, c.description,
        CASE WHEN c.description IS NULL THEN json_extract(v.graph, '$.agentScope.purpose') END AS descriptionSource
      FROM active_projects p
      JOIN operators o ON o.id=p.owner
      JOIN versions v ON v.project=p.id AND v.number=p.public_version
      LEFT JOIN official_agents c ON c.project=p.id
      WHERE p.visibility='public' AND (c.project IS NOT NULL OR p.owner=?)
      UNION ALL
      SELECT a.id, a.owner, 'skill',
        coalesce(n.name, CASE WHEN a.version=p.version THEN a.name ELSE '이전 자료판' END), p.version,
        c.asset IS NOT NULL, c.description,
        CASE WHEN c.description IS NULL THEN substr(json_extract(v.payload, '$.content'),1,16384) END
      FROM active_assets a
      JOIN operators o ON o.id=a.owner
      JOIN asset_publications p ON p.asset=a.id
      JOIN asset_versions v ON v.asset=a.id AND v.number=p.version
      JOIN asset_releases r ON r.asset=a.id AND r.version=p.version
      LEFT JOIN asset_edition_names n ON n.asset=a.id AND n.version=p.version
      LEFT JOIN asset_release_audiences s ON s.asset=a.id AND s.version=p.version
      LEFT JOIN official_skills c ON c.asset=a.id
      WHERE a.visibility='public' AND a.kind='skill' AND (c.asset IS NOT NULL OR a.owner=?)
        AND coalesce(s.audience,'public')='public'
        AND coalesce(json_extract(v.payload, '$.requiresScripts'),0)=0
    )
    SELECT * FROM eligible WHERE (? IS NULL OR (kind=? AND id=?))
    ORDER BY title COLLATE NOCASE, kind, id`,
  JSON.stringify(studioOperatorIds()), owner, owner, target?.kind ?? null, target?.kind ?? null, target?.id ?? null);
}

function singleLine(text: string) {
  return text.replace(/\s+/gu, ' ').trim();
}

function defaultDescription(row: CatalogRow) {
  const source = typeof row.descriptionSource === 'string' ? row.descriptionSource : '';
  if (row.kind === 'agent') {
    return singleLine(source).slice(0, OFFICIAL_CATALOG_DESCRIPTION_LIMIT) || '게시된 Agent를 실행합니다.';
  }
  try {
    return singleLine(authoredSkillDescription(source) ?? '').slice(0, OFFICIAL_CATALOG_DESCRIPTION_LIMIT)
      || '내 Workflow에 연결할 작업 지침입니다.';
  } catch (error) {
    if (!(error instanceof StudioError)) throw error;
    return '내 Workflow에 연결할 작업 지침입니다.';
  }
}

export function listOfficialCatalog(user: User): OfficialCatalog {
  requireThat(user.login, 401, '작업실을 이용하려면 로그인하세요.');
  const owner = isStudioOperator(user) ? user.id : null;
  const result: OfficialCatalog = {items: [], candidates: [], manageable: []};
  for (const row of catalogRows(owner)) {
    const {id, kind, title, version} = row;
    const item = {id, kind, title, version, description: row.description ?? defaultDescription(row)};
    if (row.listed) {
      result.items.push(item);
      if (row.owner === owner) result.manageable.push(`${kind}:${id}`);
    } else {
      result.candidates.push(item);
    }
  }
  return result;
}

const membership = {
  agent: {table: 'official_agents', reference: 'project'},
  skill: {table: 'official_skills', reference: 'asset'},
} as const satisfies Record<OfficialCatalogKind, {table: string; reference: string}>;

export function setOfficialCatalog(user: User, request: {kind?: unknown; id?: unknown; listed?: unknown; description?: unknown}) {
  requireThat(isStudioOperator(user), 403, '작업실 운영 관리자만 공식 목록을 관리할 수 있습니다.');
  const {kind, listed} = request;
  requireThat(kind === 'agent' || kind === 'skill', 400, 'Agent 또는 Skill을 선택하세요.');
  requireThat(typeof listed === 'boolean', 400, '공식 목록에 표시할지 확인하세요.');
  const id = stringArg(request.id, '항목 번호', 150);
  const {table, reference} = membership[kind];

  return tx(() => {
    const owns = kind === 'agent'
      ? one('SELECT 1 FROM active_projects WHERE id=? AND owner=?', id, user.id)
      : one("SELECT 1 FROM active_assets WHERE id=? AND owner=? AND kind='skill'", id, user.id);
    requireThat(owns, 403, '내가 소유한 Agent와 Skill만 공식 목록에서 관리할 수 있습니다.');
    if (listed) {
      requireThat(catalogRows(user.id, {kind, id})[0], 409, '사용 가능한 판을 모두에게 공개로 게시한 뒤 공식 목록에 올리세요.');
      const {description} = request;
      requireThat(description === undefined || (typeof description === 'string'
        && description.length <= OFFICIAL_CATALOG_DESCRIPTION_LIMIT), 400, '한 줄 소개는 200자까지 입력할 수 있습니다.');
      set(`INSERT INTO ${table} (${reference},description) VALUES (?,?)
        ON CONFLICT(${reference}) DO UPDATE SET description=excluded.description WHERE ?`,
      id, description === undefined ? null : singleLine(description) || null, description === undefined ? 0 : 1);
    } else {
      set(`DELETE FROM ${table} WHERE ${reference}=?`, id);
    }
    return listOfficialCatalog(user);
  });
}
