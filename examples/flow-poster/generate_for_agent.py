"""로컬 시드 설정으로 브라우저에서 여는 포스터 제작기 ZIP을 만듭니다."""

import argparse
import json
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parent
SAMPLE = ROOT / "sample-preset.json"
OUTPUT_NAME = "flow-poster-result.zip"
PALETTES = {"tide", "copper", "lichen"}
NUMBER_RANGES = {"seed": (1, 999999), "density": (160, 1000), "curl": (0, 100)}
SCRIPTS = ("vendor/p5.min.js", "poster-art.js", "poster-app.js")


def load_preset(source):
    defaults = json.loads(SAMPLE.read_text(encoding="utf-8"))
    with source.open("rb") as stream:
        content = stream.read(16385)
    if len(content) > 16384:
        raise ValueError("설정 JSON은 16 KiB 이하여야 합니다.")
    values = json.loads(content.decode("utf-8-sig"))
    if not isinstance(values, dict) or values.keys() - defaults.keys():
        raise ValueError("설정은 seed, density, curl, palette만 가진 JSON 객체여야 합니다.")
    preset = {**defaults, **values}
    for name, (low, high) in NUMBER_RANGES.items():
        value = preset[name]
        if type(value) is not int or not low <= value <= high:
            raise ValueError(f"{name} 값은 {low}~{high} 사이의 정수여야 합니다.")
    if not isinstance(preset["palette"], str) or preset["palette"] not in PALETTES:
        raise ValueError("palette 값은 tide, copper, lichen 중 하나여야 합니다.")
    return preset


def inline_script(source):
    return re.sub(r"</script", lambda match: "<\\/" + match.group()[2:], source, flags=re.IGNORECASE)


def render_poster(preset):
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    license_text = (ROOT / "vendor/p5-LICENSE.txt").read_text(encoding="utf-8")
    page = page.replace("</body>", f'<script type="text/plain" id="p5-license">\n{license_text}\n</script>\n</body>', 1)
    for name in SCRIPTS:
        tag = f'<script src="{name}"></script>'
        if page.count(tag) != 1:
            raise ValueError(f"포스터 원본의 스크립트 연결을 확인하세요. {name}")
        script = inline_script((ROOT / name).read_text(encoding="utf-8"))
        page = page.replace(tag, f"<script>\n{script}\n</script>", 1)
    placeholder = "window.FLOW_POSTER_PRESET = null;"
    if page.count(placeholder) != 1:
        raise ValueError("포스터 원본의 시작 설정 위치를 확인하세요.")
    return page.replace(placeholder, "window.FLOW_POSTER_PRESET = " + json.dumps(preset) + ";", 1).encode("utf-8")


def publish_zip(destination, entries):
    with NamedTemporaryFile(dir=destination.parent, delete=False) as handle:
        pending = Path(handle.name)
    try:
        with ZipFile(pending, "w") as archive:
            for name, content in sorted(entries.items()):
                archive.writestr(ZipInfo(name), content, compress_type=ZIP_DEFLATED)
        pending.replace(destination)
    finally:
        pending.unlink(missing_ok=True)


def generate(source):
    preset = load_preset(source)
    files = {
        "poster.html": render_poster(preset),
        "preset.json": (json.dumps(preset, indent=2) + "\n").encode("utf-8"),
        "PHILOSOPHY.md": (ROOT / "PHILOSOPHY.md").read_bytes(),
        "THIRD_PARTY_NOTICES.md": (ROOT / "THIRD_PARTY_NOTICES.md").read_bytes(),
        "p5-LICENSE.txt": (ROOT / "vendor/p5-LICENSE.txt").read_bytes(),
    }
    output = ROOT / "output"
    output.mkdir(exist_ok=True)
    if output.resolve() != output:
        raise ValueError("프로젝트 안에 있는 실제 output 폴더를 사용하세요.")
    destination = output / OUTPUT_NAME
    publish_zip(destination, files)
    return destination


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("preset", nargs="?", type=Path, default=SAMPLE)
    try:
        result = generate(parser.parse_args().preset)
    except (OSError, ValueError) as error:
        parser.exit(1, f"포스터를 만들지 못했습니다. {error}\n")
    print(f"output={result}")
