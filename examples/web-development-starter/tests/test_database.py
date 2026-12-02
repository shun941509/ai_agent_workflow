from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sqlite3
import tempfile
import unittest

from server import database


class TaskDatabaseTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "data" / "tasks.sqlite3"
        database.initialize(self.path)

    def test_seed_and_persistence(self):
        rows = database.list_tasks(self.path, "", "", "")
        self.assertEqual(len(rows), 6)
        self.assertEqual({r["status"] for r in rows}, {"todo", "doing", "done"})
        values = ("수정해서 유지", "설명", "doing", "normal")
        updated = database.update_task(self.path, rows[-1]["id"], values, None)
        database.delete_task(self.path, rows[0]["id"], None)
        database.initialize(self.path)
        self.assertEqual(database.get_task(self.path, updated["id"]), updated)
        self.assertEqual(len(database.list_tasks(self.path, "", "", "")), 5)

    def test_empty_board_stays_empty(self):
        for task in database.list_tasks(self.path, "", "", ""):
            database.delete_task(self.path, task["id"], None)
        database.initialize(self.path)
        self.assertEqual(database.list_tasks(self.path, "", "", ""), [])

    def test_foreign_schema_and_version_are_preserved(self):
        other = self.path.parent / "other.sqlite3"
        with closing(sqlite3.connect(other)) as db:
            db.execute("CREATE TABLE keep_me(value TEXT)")
            db.execute("INSERT INTO keep_me VALUES ('데이터')")
            db.commit()
        with self.assertRaises(ValueError):
            database.initialize(other)
        with closing(sqlite3.connect(other)) as db:
            self.assertEqual(db.execute("SELECT value FROM keep_me").fetchone()[0], "데이터")
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("PRAGMA user_version = 99")
        with self.assertRaises(ValueError):
            database.initialize(self.path)

    def test_database_rejects_invalid_state(self):
        with self.assertRaises(sqlite3.IntegrityError):
            database.create_task(self.path, ("할 일", "", "invalid", "normal"))
        self.assertEqual(len(database.list_tasks(self.path, "", "", "")), 6)

    def test_version_advances_if_system_clock_moves_back(self):
        ahead = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("UPDATE tasks SET updated_at = ? WHERE id = 1", (ahead,))
            db.commit()
        updated = database.update_task(self.path, 1, ("제목", "", "todo", "normal"), f'"{ahead}"')
        self.assertGreater(datetime.fromisoformat(updated["updated_at"]), datetime.fromisoformat(ahead))

    def test_two_initializers_share_one_seed(self):
        path = self.path.parent / "concurrent.sqlite3"
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(database.initialize, [path, path]))
        self.assertEqual(len(database.list_tasks(path, "", "", "")), 6)
