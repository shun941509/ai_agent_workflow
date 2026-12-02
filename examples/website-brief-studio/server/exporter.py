"""같은 구성으로 HTML을 미리 보고 독립 사이트를 ZIP으로 배포한다."""
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from blueprint.runtime.layout import render_site

BLUEPRINT = Path(__file__).resolve().parents[1] / "blueprint"
BLUEPRINT_FILES = (
    "README.md", "config.ini", "run.py", "start.cmd", "runtime/__init__.py",
    "runtime/http.py", "runtime/layout.py", "runtime/storage.py", "tests/test_site.py",
    "web/site.css", "web/site.js", "web/LICENSE-Astryx.txt",
)


def preview_html(plan, page, base, query=None):
    return render_site(plan, page, base, query, preview=True)


def build_site_zip(plan):
    """편집기의 확인 메모를 제외한 사이트 자료만 고정된 경로에 기록한다."""
    definition = {key: plan[key] for key in ("title", "summary", "theme", "pages", "features")}
    encoded = (json.dumps(definition, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    output = BytesIO()
    with ZipFile(output, "w") as archive:
        for name in sorted((*BLUEPRINT_FILES, "site.json")):
            if name == "site.json":
                contents = encoded
            else:
                source = (BLUEPRINT / name).resolve(strict=True)
                if not source.is_relative_to(BLUEPRINT):
                    raise OSError("사이트 원본 경로를 확인하세요.")
                contents = source.read_bytes()
            entry = ZipInfo(f"generated-website/{name}", (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, contents, compress_type=ZIP_DEFLATED)
    with ZipFile(output) as archive:
        if archive.testzip() is not None:
            raise OSError("ZIP 무결성 검사에 실패했습니다.")
    return output.getvalue()
