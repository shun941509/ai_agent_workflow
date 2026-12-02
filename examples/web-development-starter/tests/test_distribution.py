"""문서와 정적 자산, 런타임 의존성 및 배포본의 일관성."""
import ast
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
import tempfile
import unittest
from urllib.parse import unquote, urlsplit
import zipfile

from package_project import build, FOLDER, RELEASE_FILES, ROOT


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
                names = [f"{FOLDER}/{name}" for name in sorted(RELEASE_FILES)]
                self.assertEqual(reader.namelist(), names)
                self.assertFalse(any(name.endswith((".sqlite3", ".db", ".log", ".pyc")) for name in names))
                for name in RELEASE_FILES:
                    self.assertEqual(reader.read(f"{FOLDER}/{name}"), (ROOT / name).read_bytes(), name)
            build(archive)
            self.assertEqual(first, archive.read_bytes())
