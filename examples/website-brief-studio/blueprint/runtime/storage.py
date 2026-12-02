"""문의 접수와 처리 상태를 로컬 SQLite에 보관한다."""
from contextlib import closing, contextmanager
from datetime import datetime, timezone
import sqlite3

APPLICATION_ID = 0x57534231
SCHEMA_VERSION = 1


@contextmanager
def connect(path, *, write=False):
    with closing(sqlite3.connect(path, timeout=5)) as db:
        db.row_factory = sqlite3.Row
        with db:
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db


def initialize(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with connect(path, write=True) as db:
        application = db.execute("PRAGMA application_id").fetchone()[0]
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if (application, version) == (APPLICATION_ID, SCHEMA_VERSION):
            return
        if application or version or db.execute("SELECT 1 FROM sqlite_master LIMIT 1").fetchone():
            raise ValueError("다른 형식의 SQLite 파일입니다. 새 파일을 지정하세요.")
        db.execute("""
            CREATE TABLE inquiries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
                contact TEXT NOT NULL CHECK (length(contact) <= 120),
                message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 2000),
                status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done')),
                created_at TEXT NOT NULL
            )
        """)
        db.execute("CREATE INDEX inquiries_status_id ON inquiries(status, id)")
        db.execute(f"PRAGMA application_id = {APPLICATION_ID}")
        db.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")


def create(path, name, contact, message):
    timestamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with connect(path, write=True) as db:
        result = db.execute(
            "INSERT INTO inquiries (name, contact, message, created_at) VALUES (?, ?, ?, ?)",
            (name, contact, message, timestamp),
        )
        return dict(db.execute("SELECT * FROM inquiries WHERE id=?", (result.lastrowid,)).fetchone())


def find(path, ident):
    with connect(path) as db:
        row = db.execute("SELECT * FROM inquiries WHERE id=?", (ident,)).fetchone()
        return dict(row) if row else None


def listed(path, query, status):
    with connect(path) as db:
        records = db.execute(
            "SELECT * FROM inquiries WHERE (?='' OR status=?) ORDER BY id DESC",
            (status, status),
        ).fetchall()
    query = query.casefold()
    return [
        dict(item) for item in records
        if not query or query in (item["name"] + " " + item["message"]).casefold()
    ]


def set_status(path, ident, status):
    with connect(path, write=True) as db:
        result = db.execute("UPDATE inquiries SET status=? WHERE id=?", (status, ident))
        if not result.rowcount:
            return None
        return dict(db.execute("SELECT * FROM inquiries WHERE id=?", (ident,)).fetchone())


def delete(path, ident):
    with connect(path, write=True) as db:
        return bool(db.execute("DELETE FROM inquiries WHERE id=?", (ident,)).rowcount)
