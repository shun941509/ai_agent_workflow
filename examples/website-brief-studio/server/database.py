"""SQLite에 요구사항과 검토한 구성안을 함께 저장한다."""
from contextlib import closing, contextmanager
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3

from .analyzer import SAMPLE_BRIEF, analyze
from .model import RequestError

APPLICATION_ID = 0x57425354
SCHEMA_VERSION = 1


@contextmanager
def connection(path, *, write=False):
    with closing(sqlite3.connect(path, timeout=5)) as db:
        db.row_factory = sqlite3.Row
        with db:
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db


def initialize(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with connection(path, write=True) as db:
        identity = db.execute("PRAGMA application_id").fetchone()[0]
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if (identity, version) == (APPLICATION_ID, SCHEMA_VERSION):
            return
        if identity or version or db.execute("SELECT 1 FROM sqlite_master LIMIT 1").fetchone():
            raise ValueError("다른 형식의 데이터베이스입니다. 새 경로를 지정하세요.")
        db.execute(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))
        insert(db, SAMPLE_BRIEF, analyze(SAMPLE_BRIEF))
        db.execute(f"PRAGMA application_id = {APPLICATION_ID}")
        db.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")


def row_value(row):
    return {"id": row["id"], "revision": row["revision"], "updated_at": row["updated_at"],
            "brief": row["brief"], "plan": json.loads(row["plan"])}


def now():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")


def snapshot_values(brief, plan):
    return brief, plan["title"], plan["theme"], json.dumps(plan, ensure_ascii=False, allow_nan=False), now()


def list_projects(path, query, theme):
    with connection(path) as db:
        rows = db.execute(
            """SELECT * FROM projects
               WHERE (?='' OR theme=?) AND
                 (?='' OR instr(lower(title), lower(?))>0 OR instr(lower(brief), lower(?))>0)
               ORDER BY updated_at DESC, id DESC""",
            (theme, theme, query, query, query),
        )
        return [row_value(row) for row in rows]


def find(db, project_id):
    row = db.execute("SELECT * FROM projects WHERE id=?", (project_id,)).fetchone()
    if row is None:
        raise RequestError(404, "프로젝트를 찾을 수 없습니다.")
    return row_value(row)


def get_project(path, project_id):
    with connection(path) as db:
        return find(db, project_id)


def insert(db, brief, plan):
    cursor = db.execute("INSERT INTO projects (brief, title, theme, plan, updated_at) VALUES (?,?,?,?,?)",
                        snapshot_values(brief, plan))
    return find(db, cursor.lastrowid)


def create_project(path, brief, plan):
    with connection(path, write=True) as db:
        return insert(db, brief, plan)


def check_revision(project, version, *, required=False):
    expected = f'"{project["revision"]}"'
    if version is None and required:
        raise RequestError(428, "현재 저장된 판의 If-Match가 필요합니다.")
    if version is not None and version != expected:
        raise RequestError(412, "다른 창에서 구성안이 바뀌었습니다. 저장된 최신 판을 다시 여세요.")
    return expected


def update_project(path, project_id, version, brief, plan):
    with connection(path, write=True) as db:
        check_revision(find(db, project_id), version, required=True)
        db.execute("""UPDATE projects SET brief=?, title=?, theme=?, plan=?, updated_at=?,
                      revision=revision+1 WHERE id=?""", (*snapshot_values(brief, plan), project_id))
        return find(db, project_id)


def delete_project(path, project_id, version):
    with connection(path, write=True) as db:
        check_revision(find(db, project_id), version, required=True)
        db.execute("DELETE FROM projects WHERE id=?", (project_id,))
