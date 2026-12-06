"""배포 목록의 파일만 읽어 재생성 가능한 ZIP을 만든다."""
import argparse
import sys
from pathlib import Path
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent
if not (ROOT / "project_skill_package.py").is_file():
    sys.path.insert(0, str(ROOT.parent / "agent-project-kit"))
from project_skill_package import agent_entries

AGENT_SKILL = ("development-ledger", "development-task-ledger.zip")
FOLDER = "web-development-starter"
RELEASE_FILES = (
    ".opencode/skills/development-ledger/SKILL.md", "generate_for_agent.py",
    ".gitignore", "AGENTS.md", "API_SPEC.md", "ARCHITECTURE.md", "CHANGELOG.md",
    "DEVELOPMENT_GUIDE.md", "GLOSSARY.md", "PROJECT_SPEC.md", "README.md",
    "SKILL_USAGE.md", "TEST_REPORT.md", "config.ini", "package_project.py", "run.py",
    "start.cmd", "docs/adr/0001-offline-runtime.md",
    "server/__init__.py", "server/database.py", "server/http.py", "server/model.py",
    "server/schema.sql", "server/seed.sql", "tests/browser.cjs", "tests/test_api.py",
    "tests/test_database.py", "tests/test_distribution.py", "web/api.js", "web/app.js", "web/editor.js",
    "web/favicon.png", "web/index.html", "web/styles.css", "web/theme.js",
    "web/vendor/astryx-base.css", "web/vendor/LICENSE-Astryx.txt",
)


def build(destination):
    if destination.suffix.lower() != ".zip":
        raise ValueError("출력 파일 이름은 .zip으로 끝나야 합니다.")
    with tempfile.NamedTemporaryFile(dir=destination.parent, suffix=".tmp", delete=False) as temp:
        pending = Path(temp.name)
    try:
        with zipfile.ZipFile(pending, "w") as archive:
            additions = agent_entries(*AGENT_SKILL)
            for name in sorted((*RELEASE_FILES, *additions)):
                if name in additions:
                    content = additions[name]
                else:
                    source = (ROOT / name).resolve(strict=True)
                    if not source.is_relative_to(ROOT):
                        raise ValueError(f"프로젝트 밖의 파일입니다: {name}")
                    content = source.read_bytes()
                entry = zipfile.ZipInfo(f"{FOLDER}/{name}", date_time=(1980, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, content, compress_type=zipfile.ZIP_DEFLATED)
        with zipfile.ZipFile(pending) as archive:
            if archive.testzip() is not None:
                raise ValueError("ZIP 무결성 검사에 실패했습니다.")
        pending.replace(destination)
    finally:
        pending.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, nargs="?", default=ROOT.parent / f"{FOLDER}.zip")
    args = parser.parse_args()
    try:
        build(args.output.resolve())
    except (ValueError, OSError, zipfile.BadZipFile) as error:
        parser.exit(1, f"ZIP을 만들 수 없습니다. {error}\n")
    print(f"ZIP 생성 완료: {args.output.resolve()}")
