"""초기화와 작업별 트랜잭션. 요청 사이에 연결을 공유하지 않는다."""
from contextlib import closing, contextmanager
from pathlib import Path
import sqlite3

from .model import RequestError, timestamp

SQL_DIR = Path(__file__).resolve().parent
APPLICATION_ID = 1464095572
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
        application = db.execute("PRAGMA application_id").fetchone()[0]
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if (application, version) == (APPLICATION_ID, SCHEMA_VERSION):
            return
        if application or version or db.execute("SELECT 1 FROM sqlite_master LIMIT 1").fetchone():
            raise ValueError("다른 형식의 데이터베이스입니다. 새 경로를 지정하세요.")
        for name in ("schema.sql", "seed.sql"):
            statement = ""
            for line in (SQL_DIR / name).read_text(encoding="utf-8").splitlines(keepends=True):
                statement += line
                if sqlite3.complete_statement(statement):
                    db.execute(statement)
                    statement = ""
            if statement.strip():
                raise ValueError(f"{name}에 미완성 SQL 문장이 있습니다.")
        db.execute(f"PRAGMA application_id = {APPLICATION_ID}")
        db.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")


def list_tasks(path, query, status, priority):
    clauses = []
    arguments = []
    if query:
        clauses.append("(instr(lower(title), lower(?)) > 0 OR instr(lower(description), lower(?)) > 0)")
        arguments.extend([query, query])
    for column, value in (("status", status), ("priority", priority)):
        if value:
            clauses.append(f"{column} = ?")
            arguments.append(value)
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    with connection(path) as db:
        rows = db.execute("SELECT * FROM tasks" + where + " ORDER BY id DESC", arguments)
        return [dict(row) for row in rows]


def find_task(db, task_id):
    row = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    if row is None:
        raise RequestError(404, "작업을 찾을 수 없습니다.")
    return dict(row)


def get_task(path, task_id):
    with connection(path) as db:
        return find_task(db, task_id)


def create_task(path, values):
    now = timestamp()
    with connection(path, write=True) as db:
        cursor = db.execute(
            "INSERT INTO tasks (title, description, status, priority, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, ?, ?)", (*values, now, now)
        )
        return find_task(db, cursor.lastrowid)


def check_version(db, task_id, if_match):
    task = find_task(db, task_id)
    if if_match is not None and if_match != f'"{task["updated_at"]}"':
        raise RequestError(412, "다른 화면에서 작업이 변경되었습니다. 최신 작업을 다시 열어 주세요.")
    return task["updated_at"]


def update_task(path, task_id, values, if_match):
    with connection(path, write=True) as db:
        previous = check_version(db, task_id, if_match)
        db.execute(
            "UPDATE tasks SET title=?, description=?, status=?, priority=?, updated_at=? WHERE id=?",
            (*values, timestamp(after=previous), task_id)
        )
        return find_task(db, task_id)


def delete_task(path, task_id, if_match):
    with connection(path, write=True) as db:
        check_version(db, task_id, if_match)
        db.execute("DELETE FROM tasks WHERE id=?", (task_id,))
