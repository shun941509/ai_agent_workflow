"""SQLite 프로젝트와 입력 항목을 함께 저장하고 조회한다."""
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from pathlib import Path
import sqlite3

from .model import RequestError

SQL_DIR = Path(__file__).resolve().parent
APPLICATION_ID = 0x57504D4B
SCHEMA_VERSION = 1


@contextmanager
def connection(path, *, write=False):
    with closing(sqlite3.connect(path, timeout=5)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        with db:
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db


def initialize(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with connection(path, write=True) as db:
        app = db.execute("PRAGMA application_id").fetchone()[0]
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if (app, version) == (APPLICATION_ID, SCHEMA_VERSION):
            return
        if app or version or db.execute("SELECT 1 FROM sqlite_master LIMIT 1").fetchone():
            raise ValueError("다른 형식의 데이터베이스입니다. 새 경로를 지정하세요.")
        for filename in ("schema.sql", "seed.sql"):
            statement = ""
            for line in (SQL_DIR / filename).read_text(encoding="utf-8").splitlines(keepends=True):
                statement += line
                if sqlite3.complete_statement(statement):
                    db.execute(statement)
                    statement = ""
            if statement.strip():
                raise ValueError(f"{filename}에 미완성 SQL 문장이 있습니다.")
        db.execute(f"PRAGMA application_id = {APPLICATION_ID}")
        db.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")


def read_projects(db, where="", parameters=()):
    rows = db.execute(
        """SELECT p.id, p.name, p.revision, p.updated_at, f.label, f.kind, f.required
           FROM projects p JOIN project_fields f ON f.project_id = p.id """
        + where + " ORDER BY p.updated_at DESC, p.id ASC, f.position ASC", parameters
    )
    projects = {}
    for row in rows:
        if row["id"] not in projects:
            project = {key: row[key] for key in ("id", "name", "revision", "updated_at")}
            project["fields"] = []
            projects[row["id"]] = project
        projects[row["id"]]["fields"].append({
            "label": row["label"], "kind": row["kind"], "required": bool(row["required"]),
        })
    return list(projects.values())


def list_projects(path, query="", kind=""):
    clauses, parameters = [], []
    if query:
        clauses.append("""(instr(lower(p.name), lower(?)) > 0 OR EXISTS (
            SELECT 1 FROM project_fields s WHERE s.project_id=p.id AND instr(lower(s.label), lower(?)) > 0))""")
        parameters.extend((query, query))
    if kind:
        clauses.append("EXISTS (SELECT 1 FROM project_fields k WHERE k.project_id=p.id AND k.kind=?)")
        parameters.append(kind)
    where = "WHERE " + " AND ".join(clauses) if clauses else ""
    with connection(path) as db:
        return read_projects(db, where, parameters)


def find_project(db, project_id):
    projects = read_projects(db, "WHERE p.id=?", (project_id,))
    if not projects:
        raise RequestError(404, "프로젝트를 찾을 수 없습니다.")
    return projects[0]


def get_project(path, project_id):
    with connection(path) as db:
        return find_project(db, project_id)


def insert_fields(db, project_id, fields):
    db.executemany(
        "INSERT INTO project_fields (project_id, position, label, kind, required) VALUES (?, ?, ?, ?, ?)",
        ((project_id, pos, f["label"], f["kind"], f["required"]) for pos, f in enumerate(fields)),
    )


def now():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")


def create_project(path, name, fields):
    with connection(path, write=True) as db:
        cursor = db.execute("INSERT INTO projects (name, updated_at) VALUES (?, ?)", (name, now()))
        insert_fields(db, cursor.lastrowid, fields)
        return find_project(db, cursor.lastrowid)


def check_revision(db, project_id, if_match):
    row = db.execute("SELECT revision FROM projects WHERE id=?", (project_id,)).fetchone()
    if row is None:
        raise RequestError(404, "프로젝트를 찾을 수 없습니다.")
    if if_match is None:
        raise RequestError(428, "최신 프로젝트를 열고 다시 시도하세요. If-Match가 필요합니다.")
    if if_match != f'"{row["revision"]}"':
        raise RequestError(412, "다른 창에서 설계가 변경되었습니다. 최신 프로젝트를 다시 열어 주세요.")


def update_project(path, project_id, if_match, name, fields):
    with connection(path, write=True) as db:
        check_revision(db, project_id, if_match)
        db.execute("UPDATE projects SET name=?, updated_at=?, revision=revision+1 WHERE id=?",
                   (name, now(), project_id))
        db.execute("DELETE FROM project_fields WHERE project_id=?", (project_id,))
        insert_fields(db, project_id, fields)
        return find_project(db, project_id)


def delete_project(path, project_id, if_match):
    with connection(path, write=True) as db:
        check_revision(db, project_id, if_match)
        db.execute("DELETE FROM projects WHERE id=?", (project_id,))
