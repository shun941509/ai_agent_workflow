"""제작기 ZIP의 파일 경계·로컬 의존성·문서 링크."""
import ast
from pathlib import Path
import re
import sys
import tempfile
import unittest
from urllib.parse import urlsplit
from zipfile import ZipFile

from package_project import AGENT_SKILL, ROOT, FOLDER, agent_entries, build, release_files


class PackageTests(unittest.TestCase):
    def test_reproducible_archive_without_personal_data(self):
        names = release_files()
        skill_files = agent_entries(*AGENT_SKILL)
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "maker.zip"
            self.assertEqual(build(target), len(names) + len(skill_files))
            first = target.read_bytes()
            with ZipFile(target) as archive:
                self.assertEqual(archive.namelist(), [f"{FOLDER}/{name}" for name in sorted((*names, *skill_files))])
                for name, expected in skill_files.items():
                    self.assertEqual(archive.read(f"{FOLDER}/{name}"), expected)
                for name in names:
                    self.assertNotIn("__pycache__", Path(name).parts)
                    self.assertNotIn("data", Path(name).parts)
                    self.assertNotIn(Path(name).suffix, {".sqlite3", ".db", ".pyc", ".zip"})
                    self.assertEqual(archive.read(f"{FOLDER}/{name}"), (ROOT / name).read_bytes())
            build(target)
            self.assertEqual(first, target.read_bytes())

    def test_all_document_links_resolve_in_package(self):
        names = set(release_files())
        for name in sorted(names):
            if not name.endswith(".md"):
                continue
            doc = ROOT / name
            for target in re.findall(r"\[[^\]]+\]\(([^)]+)\)", doc.read_text(encoding="utf-8")):
                url = urlsplit(target)
                self.assertFalse(url.netloc or url.scheme, target)
                if url.path:
                    path = (doc.parent / url.path).resolve().relative_to(ROOT).as_posix()
                    self.assertIn(path, names, name)

    def test_runtime_imports_are_local_or_standard(self):
        for program, allowed, modules in [
            (ROOT, {"server", "blueprint"}, "server"),
            (ROOT / "blueprint", {"runtime"}, "runtime"),
        ]:
            for file in [program / "run.py", *(program / modules).glob("*.py")]:
                for statement in ast.walk(ast.parse(file.read_text(encoding="utf-8"))):
                    if isinstance(statement, ast.Import):
                        names = [alias.name for alias in statement.names]
                    elif isinstance(statement, ast.ImportFrom) and not statement.level:
                        names = [statement.module]
                    else:
                        continue
                    for name in names:
                        self.assertIn(name.split(".")[0], sys.stdlib_module_names | allowed, file)
