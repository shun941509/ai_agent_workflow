import filecmp
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path


TOOLS = Path(__file__).resolve().parent / 'bin'
MAX_PIXELS = 40_000_000
FRAME_MARKERS = frozenset((0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF))
SUPPORTED_FRAMES = frozenset((0xC0, 0xC1, 0xC2))
INVALID_JPEG = 'JPEG 파일 구조를 확인할 수 없습니다.'


@dataclass(frozen=True)
class FrameInfo:
    width: int
    height: int
    metadata: tuple[tuple[int, bytes], ...]


def _read_marker(source: bytes, position: int) -> tuple[int, int]:
    if position >= len(source) or source[position] != 0xFF:
        raise ValueError(INVALID_JPEG)
    while position < len(source) and source[position] == 0xFF:
        position += 1
    if position >= len(source):
        raise ValueError(INVALID_JPEG)
    return source[position], position + 1


def _end_of_scan(source: bytes, position: int) -> int:
    while True:
        start = source.find(b'\xff', position)
        if start < 0:
            raise ValueError(INVALID_JPEG)
        marker, position = _read_marker(source, start)
        if marker != 0 and not 0xD0 <= marker <= 0xD7:
            return start


def _frame_info(source: bytes) -> FrameInfo:
    if not source.startswith(b'\xff\xd8'):
        raise ValueError(INVALID_JPEG)
    position = 2
    width = height = 0
    seen_scan = False
    metadata: list[tuple[int, bytes]] = []

    while position < len(source):
        marker, position = _read_marker(source, position)
        if marker == 0xD9:
            if position != len(source):
                raise ValueError('JPEG 종료 표지 뒤에 추가 데이터가 있습니다.')
            if not seen_scan:
                raise ValueError(INVALID_JPEG)
            # Keep the order of repeated segments such as ICC profile parts.
            return FrameInfo(width, height, tuple(sorted(metadata, key=lambda item: item[0])))
        if marker in (0, 1) or 0xD0 <= marker <= 0xD8 or position + 2 > len(source):
            raise ValueError(INVALID_JPEG)
        length = int.from_bytes(source[position:position + 2], 'big')
        if length < 2 or position + length > len(source):
            raise ValueError(INVALID_JPEG)
        payload = source[position + 2:position + length]
        position += length

        if marker in FRAME_MARKERS:
            if marker not in SUPPORTED_FRAMES:
                raise ValueError('순차 또는 프로그레시브 허프만 JPEG를 사용할 수 있습니다.')
            if width or len(payload) < 6:
                raise ValueError(INVALID_JPEG)
            height = int.from_bytes(payload[1:3], 'big')
            width = int.from_bytes(payload[3:5], 'big')
            if not width or not height:
                raise ValueError(INVALID_JPEG)
            if width * height > MAX_PIXELS:
                raise ValueError(f'JPEG 픽셀 수가 {MAX_PIXELS:,}개를 넘습니다.')
        elif marker == 0xDA:
            if not width:
                raise ValueError(INVALID_JPEG)
            seen_scan = True
            position = _end_of_scan(source, position)
        elif 0xE0 <= marker <= 0xEF or marker == 0xFE:
            if marker == 0xE2 and payload.startswith(b'MPF\0'):
                raise ValueError('여러 사진이 담긴 MPF JPEG는 처리할 수 없습니다.')
            metadata.append((marker, payload))

    raise ValueError(INVALID_JPEG)


def _run_jpeg_tool(work: Path, name: str, *arguments: str) -> None:
    try:
        result = subprocess.run(
            [str(TOOLS / name), *arguments],
            cwd=work,
            stdin=subprocess.DEVNULL,
            capture_output=True,
            timeout=30,
            creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0),
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        raise OSError('동봉된 Windows x64 JPEG 실행기의 실행 상태를 확인할 수 없습니다.') from error
    if result.returncode in (1, 2):
        raise ValueError('JPEG 데이터를 손실 없이 읽거나 검증할 수 없습니다.')
    if result.returncode:
        raise OSError('동봉된 JPEG 실행기가 비정상적으로 종료되었습니다.')


def optimize_jpeg(source: bytes) -> tuple[bytes, int, int]:
    """Return a verified smaller JPEG or the unchanged source, with its dimensions."""
    original = _frame_info(source)
    with tempfile.TemporaryDirectory(prefix='lossless-jpeg-') as directory:
        work = Path(directory)
        (work / 'source.jpg').write_bytes(source)
        _run_jpeg_tool(work, 'jpegtran.exe', '-strict', '-copy', 'all', '-optimize',
                       '-outfile', 'candidate.jpg', 'source.jpg')
        candidate = (work / 'candidate.jpg').read_bytes()
        if len(candidate) >= len(source):
            return source, original.width, original.height

        if _frame_info(candidate) != original:
            raise ValueError('JPEG 해상도와 표시 정보를 동일하게 보존할 수 없습니다.')
        _run_jpeg_tool(work, 'djpeg.exe', '-strict', '-ppm', '-outfile', 'before.ppm', 'source.jpg')
        _run_jpeg_tool(work, 'djpeg.exe', '-strict', '-ppm', '-outfile', 'after.ppm', 'candidate.jpg')
        if not filecmp.cmp(work / 'before.ppm', work / 'after.ppm', shallow=False):
            raise ValueError('JPEG 변환 전후 픽셀값이 일치하지 않습니다.')
        return candidate, original.width, original.height
