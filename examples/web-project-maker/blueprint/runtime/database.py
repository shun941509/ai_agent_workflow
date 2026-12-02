"""JSON 필드 값을 SQLite 트랜잭션으로 관리한다."""
from contextlib import closing, contextmanager
from decimal import Decimal
import hashlib
import json
from pathlib import Path
import sqlite3

from .model import RequestError, samples

APPLICATION_ID = 1463898695
VERSION = 1


@contextmanager
def connect(path, *, write=False):
    with closing(sqlite3.connect(path, timeout=5)) as db:
        db.row_factory = sqlite3.Row
        with db:
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db


def initialize(path, definition):
    # 필드 순서나 형식이 다른 대장을 같은 DB로 열지 않는다.
    signature = hashlib.sha256(json.dumps(definition["fields"], sort_keys=True).encode()).hexdigest()
    path.parent.mkdir(parents=True, exist_ok=True)
    with connect(path, write=True) as db:
        app = db.execute("PRAGMA application_id").fetchone()[0]
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if (app, version) == (APPLICATION_ID, VERSION):
            saved = db.execute("SELECT signature FROM definition").fetchone()
            if not saved or saved[0] != signature:
                raise ValueError("입력 항목 구성이 다른 DB입니다. --db에 새 파일을 지정하세요.")
            return
        if app or version or db.execute("SELECT 1 FROM sqlite_master LIMIT 1").fetchone():
            raise ValueError("이 앱에서 사용할 수 없는 데이터베이스입니다.")
        for stmt in Path(__file__).with_name("schema.sql").read_text(encoding="utf-8").split(";"):
            if stmt.strip():
                db.execute(stmt)
        db.execute("INSERT INTO definition VALUES (?)", (signature,))
        db.executemany("INSERT INTO records (payload) VALUES (?)", [(encode(row),) for row in samples(definition)])
        db.execute(f"PRAGMA application_id={APPLICATION_ID}")
        db.execute(f"PRAGMA user_version={VERSION}")


def encode(values):
    return json.dumps(values, ensure_ascii=False, allow_nan=False)


def unpack(row):
    if row is None:
        raise RequestError(404, "레코드를 찾을 수 없습니다.")
    return {"id": row["id"], "revision": row["revision"], "values": json.loads(row["payload"])}


def searchable_text(value):
    if not isinstance(value, float):
        return str(value).casefold()
    # 브라우저는 현재 허용 범위에서 절댓값 1e-6 이상인 수를 소수 표기로 표시한다.
    if value.is_integer():
        return str(int(value))
    number = str(value)
    if abs(value) >= 1e-6:
        return format(Decimal(number), "f")
    mantissa, exponent = number.split("e")
    return f"{mantissa}e{int(exponent)}"


def listed(path, query, field):
    with connect(path) as db:
        items = [unpack(row) for row in db.execute("SELECT * FROM records ORDER BY id DESC")]
    if not query:
        return items
    search = query.casefold()
    def matches(item):
        values = item["values"]
        candidates = [values[field]] if field else values.values()
        return any(search in searchable_text(value) or search in str(value).casefold()
                   for value in candidates if value is not None)
    return [item for item in items if matches(item)]


def find(db, ident):
    return unpack(db.execute("SELECT * FROM records WHERE id=?", (ident,)).fetchone())


def get(path, ident):
    with connect(path) as db:
        return find(db, ident)


def create(path, values):
    with connect(path, write=True) as db:
        cursor = db.execute("INSERT INTO records (payload) VALUES (?)", (encode(values),))
        return find(db, cursor.lastrowid)


def change(path, ident, version, values=None):
    with connect(path, write=True) as db:
        current = find(db, ident)
        if version is None:
            raise RequestError(428, "읽은 레코드의 버전을 If-Match로 전송하세요.")
        if version != f'"{current["revision"]}"':
            raise RequestError(412, "다른 창에서 변경했습니다. 창을 닫고 목록을 새로고침하세요.")
        if values is None:
            db.execute("DELETE FROM records WHERE id=?", (ident,))
            return None
        db.execute("UPDATE records SET revision=revision+1,payload=? WHERE id=?", (encode(values), ident))
        return find(db, ident)
