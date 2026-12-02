"""저장한 프로젝트 선언과 배포용 원본을 결합한다."""
from io import BytesIO
import json
from pathlib import Path
import zipfile

BLUEPRINT = Path(__file__).resolve().parents[1] / "blueprint"
BLUEPRINT_FILES = (
    "README.md", "PROJECT_SPEC.md", "ARCHITECTURE.md", "API_SPEC.md",
    "DEVELOPMENT_GUIDE.md", "AGENTS.md", "SKILL_USAGE.md", "TEST_REPORT.md", "CHANGELOG.md",
    "start.cmd", "run.py", "config.ini", "runtime/__init__.py", "runtime/database.py",
    "runtime/model.py", "runtime/http.py", "runtime/schema.sql", "tests/test_records.py",
    "web/index.html", "web/styles.css", "web/app.js", "web/theme.js", "web/favicon.png",
    "web/vendor/astryx-base.css", "web/vendor/LICENSE-Astryx.txt",
)


def build_project_zip(project):
    """고정 파일명으로 된 독립 앱 ZIP을 반환한다. 사용자 DB는 읽지 않는다."""
    definition = {
        "name": project["name"],
        "fields": [{key: field[key] for key in ("label", "kind", "required")} for field in project["fields"]],
    }
    spec = (json.dumps(definition, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    output = BytesIO()
    with zipfile.ZipFile(output, "w") as archive:
        for name in sorted((*BLUEPRINT_FILES, "project.json")):
            if name == "project.json":
                content = spec
            else:
                source = (BLUEPRINT / name).resolve(strict=True)
                if not source.is_relative_to(BLUEPRINT):
                    raise OSError("프로젝트 원본 경로를 확인하세요.")
                content = source.read_bytes()
            entry = zipfile.ZipInfo("generated-web-app/" + name, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, content, compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(output) as reader:
        if reader.testzip() is not None:
            raise OSError("생성된 ZIP 무결성 검사에 실패했습니다.")
    return output.getvalue()
