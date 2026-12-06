"""문서와 정적 자산, 런타임 의존성 및 배포본의 일관성."""
import ast
from contextlib import closing
from html.parser import HTMLParser
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from urllib.parse import unquote, urlsplit
import zipfile

from package_project import AGENT_SKILL, FOLDER, RELEASE_FILES, ROOT, agent_entries, build


class AssetParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.targets = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in {"src", "href", "action", "poster"} and value:
                self.targets.append(value)


class DistributionTests(unittest.TestCase):
    def test_runtime_python_imports_are_local_or_standard(self):
        for source in [ROOT / "run.py", *(ROOT / "server").glob("*.py")]:
            tree = ast.parse(source.read_text(encoding="utf-8"))
            for statement in ast.walk(tree):
                if isinstance(statement, ast.Import):
                    names = [alias.name for alias in statement.names]
                elif isinstance(statement, ast.ImportFrom) and not statement.level:
                    names = [statement.module]
                else:
                    continue
                for name in names:
                    self.assertIn(name.split(".")[0], sys.stdlib_module_names | {"server"}, source)

    def test_page_assets_are_packaged_locally(self):
        web = ROOT / "web"
        parser = AssetParser()
        parser.feed((web / "index.html").read_text(encoding="utf-8"))
        targets = [(web, value) for value in parser.targets]
        for css in web.rglob("*.css"):
            rules = re.sub(r"/\*.*?\*/", "", css.read_text(encoding="utf-8"), flags=re.S)
            self.assertNotIn("@import", rules, css)
            targets.extend((css.parent, value.strip(" '\"")) for value in re.findall(r"url\(([^)]+)\)", rules))
        for base, value in targets:
            url = urlsplit(value)
            self.assertFalse(url.netloc or url.scheme, value)
            if url.path:
                asset = (web if url.path.startswith("/") else base) / unquote(url.path.lstrip("/"))
                self.assertIn(asset.resolve().relative_to(ROOT).as_posix(), RELEASE_FILES)
                self.assertTrue(asset.is_file(), asset)

    def test_document_links_resolve_in_archive(self):
        for name in RELEASE_FILES:
            if not name.endswith(".md"):
                continue
            source = ROOT / name
            for target in re.findall(r"\[[^\]]+\]\(([^)]+)\)", source.read_text(encoding="utf-8")):
                url = urlsplit(target)
                self.assertFalse(url.netloc or url.scheme, target)
                if url.path:
                    relative = (source.parent / unquote(url.path)).resolve().relative_to(ROOT).as_posix()
                    self.assertIn(relative, RELEASE_FILES, name)

    def test_archive_matches_source_and_is_repeatable(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / "starter.zip"
            build(archive)
            first = archive.read_bytes()
            with zipfile.ZipFile(archive) as reader:
                skill_files = agent_entries(*AGENT_SKILL)
                names = [f"{FOLDER}/{name}" for name in sorted((*RELEASE_FILES, *skill_files))]
                for name, expected in skill_files.items():
                    self.assertEqual(reader.read(f"{FOLDER}/{name}"), expected)
                self.assertEqual(reader.namelist(), names)
                self.assertFalse(any(name.endswith((".sqlite3", ".db", ".log", ".pyc")) for name in names))
                for name in RELEASE_FILES:
                    self.assertEqual(reader.read(f"{FOLDER}/{name}"), (ROOT / name).read_bytes(), name)
            build(archive)
            self.assertEqual(first, archive.read_bytes())

    def test_agent_generation_uses_a_fresh_task_database(self):
        with tempfile.TemporaryDirectory() as directory:
            scratch = Path(directory)
            original = scratch / "starter.zip"
            build(original)
            with zipfile.ZipFile(original) as package:
                package.extractall(scratch)
            project = scratch / FOLDER
            input_file = scratch / "작업 목록.json"
            original_data = '[{"title":"릴리스 점검","status":"doing","priority":"high"}]'
            input_file.write_text(original_data, encoding="utf-8")
            command = [sys.executable, "-B", "-X", "utf8", "generate_for_agent.py"]
            sample = subprocess.run(command, cwd=project, check=True, capture_output=True, text=True, encoding="utf-8")
            result = project / "output" / "development-task-ledger.zip"
            self.assertTrue(sample.stdout.startswith("output="))
            with zipfile.ZipFile(result) as package:
                sample_site = scratch / "sample"
                package.extractall(sample_site)
            with closing(sqlite3.connect(sample_site / "data" / "tasks.sqlite3")) as db:
                self.assertEqual(db.execute("SELECT count(*) FROM tasks").fetchone()[0], 6)
            subprocess.run([*command, str(input_file)], cwd=project, check=True, capture_output=True)
            self.assertEqual(input_file.read_text(encoding="utf-8"), original_data)
            previous = result.read_bytes()
            with zipfile.ZipFile(result) as package:
                product = scratch / "product"
                self.assertIn("start.cmd", package.namelist())
                package.extractall(product)
            subprocess.run([sys.executable, "-B", "run.py", "--init-only"], cwd=product, check=True, capture_output=True)
            with closing(sqlite3.connect(product / "data" / "tasks.sqlite3")) as db:
                self.assertEqual(db.execute("SELECT title, status, priority FROM tasks").fetchall(),
                                 [("릴리스 점검", "doing", "high")])
            input_file.write_text('{"bad":true}', encoding="utf-8")
            failed = subprocess.run([*command, str(input_file)], cwd=project, capture_output=True)
            self.assertNotEqual(failed.returncode, 0)
            self.assertEqual(result.read_bytes(), previous)
