import copy
from http.client import HTTPConnection
import json
from pathlib import Path
import tempfile
from threading import Thread
import unittest

from runtime import database
from runtime.http import LocalServer
from runtime.model import load_definition, record_values, RequestError, samples


class RecordTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db = Path(folder.name) / "records.sqlite3"
        self.spec = load_definition(Path(__file__).resolve().parents[1] / "project.json")
        database.initialize(self.db, self.spec)
        self.example = next(samples(self.spec))

    def test_definition_and_samples(self):
        keys = [f["key"] for f in self.spec["fields"]]
        self.assertEqual(keys, [f"f{i + 1}" for i in range(len(keys))])
        self.assertEqual(len(database.listed(self.db, "", "")), 2)
        self.assertEqual(record_values(self.spec, {"values": self.example}), self.example)

    def test_changes_and_stale_version(self):
        created = database.create(self.db, self.example)
        changed = database.change(self.db, created["id"], '"1"', self.example)
        self.assertEqual(changed["revision"], 2)
        for version, status in [(None, 428), ('"1"', 412)]:
            with self.assertRaises(RequestError) as error:
                database.change(self.db, created["id"], version)
            self.assertEqual(error.exception.status, status)
        database.change(self.db, created["id"], '"2"')
        with self.assertRaises(RequestError):
            database.get(self.db, created["id"])

    def test_validation(self):
        with self.assertRaises(RequestError):
            record_values(self.spec, {"values": {"extra": "x"}})
        for field in self.spec["fields"]:
            bad = {"text": False, "number": "3", "date": "2001-02-29"}[field["kind"]]
            with self.assertRaises(RequestError):
                record_values(self.spec, {"values": {**self.example, field["key"]: bad}})
            empty = {**self.example, field["key"]: None}
            if field["required"]:
                with self.assertRaises(RequestError):
                    record_values(self.spec, {"values": empty})
            else:
                self.assertIsNone(record_values(self.spec, {"values": empty})[field["key"]])

    def test_search_and_reopen(self):
        first = self.spec["fields"][0]["key"]
        value = str(self.example[first])
        self.assertTrue(database.listed(self.db, value, first))
        for row in database.listed(self.db, "", ""):
            database.change(self.db, row["id"], '"1"')
        database.initialize(self.db, self.spec)
        self.assertEqual(database.listed(self.db, "", ""), [])
        other = copy.deepcopy(self.spec)
        other["fields"][0]["required"] = not other["fields"][0]["required"]
        with self.assertRaises(ValueError):
            database.initialize(self.db, other)

    def test_search_visible_small_numbers(self):
        field = self.spec["fields"][0]["key"]
        for value, terms in [(0.00001, ["0.00001", ".0000", "1e-05"]),
                             (-0.000001, ["-0.000001", "-0.000"]),
                             (1.52e-8, ["1.52e-8", "52e-8"])]:
            row = database.create(self.db, {**self.example, field: value})
            for query in terms:
                self.assertIn(row, database.listed(self.db, query, field))
                self.assertIn(row, database.listed(self.db, query, ""))

    def test_text_codepoints_and_search(self):
        spec = {"fields": [{"key": "f1", "label": "이름", "kind": "text", "required": True}]}
        text = "📦" * 200
        values = record_values(spec, {"values": {"f1": text}})
        row = database.create(self.db, {**self.example, "f1": values["f1"]})
        self.assertIn(row, database.listed(self.db, text, "f1"))
        with self.assertRaises(RequestError):
            record_values(spec, {"values": {"f1": text + "가"}})

    def test_http_contract(self):
        root = Path(__file__).resolve().parents[1]
        with LocalServer(0, self.db, root / "web", self.spec) as server:
            thread = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True)
            thread.start()
            def request(method, path, payload=None, headers=None):
                conn = HTTPConnection(*server.server_address, timeout=5)
                try:
                    body = None if payload is None else json.dumps(payload).encode()
                    conn.request(method, path, body, {"Content-Type": "application/json", **(headers or {})})
                    response = conn.getresponse()
                    content = response.read()
                    return response.status, response.getheader("ETag"), json.loads(content) if content else None
                finally:
                    conn.close()
            try:
                self.assertEqual(request("GET", "/api/schema")[2], self.spec)
                self.assertEqual(len(request("GET", "/api/records")[2]["records"]), 2)
                status, tag, data = request("POST", "/api/records", {"values": self.example})
                self.assertEqual(status, 201)
                path = "/api/records/" + str(data["record"]["id"])
                self.assertEqual(request("GET", path)[2]["record"]["values"], self.example)
                status, newer, _ = request("PUT", path, {"values": self.example}, {"If-Match": tag})
                self.assertEqual(status, 200)
                self.assertEqual(request("DELETE", path, headers={"If-Match": tag})[0], 412)
                self.assertEqual(request("DELETE", path, headers={"If-Match": newer})[0], 204)
                self.assertEqual(request("GET", path)[0], 404)
                self.assertEqual(request("POST", "/api/records", {"values": {"unknown": 1}})[0], 400)
            finally:
                server.shutdown()
                thread.join()


if __name__ == "__main__":
    unittest.main()
