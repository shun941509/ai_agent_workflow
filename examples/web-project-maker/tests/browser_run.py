"""제작기를 종료한 뒤 내려받은 두 번째 ZIP으로 브라우저 시험을 계속한다."""
from contextlib import contextmanager
from http.client import HTTPConnection
from pathlib import Path, PurePosixPath
import socket
import subprocess
import sys
import tempfile
import time
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def serve(folder, db, ready_path):
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    with tempfile.TemporaryFile() as log:
        child = subprocess.Popen([sys.executable, "-B", "run.py", "--db", str(db), "--port", str(port)],
                                 cwd=folder, stdout=log, stderr=log)
        try:
            for _ in range(60):
                if child.poll() is not None:
                    log.seek(0)
                    raise RuntimeError(log.read().decode(errors="replace"))
                conn = HTTPConnection("127.0.0.1", port, timeout=1)
                try:
                    conn.request("GET", ready_path)
                    if conn.getresponse().status == 200:
                        break
                except OSError:
                    pass
                finally:
                    conn.close()
                time.sleep(.1)
            else:
                raise RuntimeError("시험 서버 시작 시간 초과")
            yield f"http://127.0.0.1:{port}"
        finally:
            child.terminate()
            child.wait(timeout=10)


def browser(stage, origin, archive):
    subprocess.run(["node", str(ROOT / "tests" / "browser.cjs"), stage, origin, str(archive)],
                   check=True, cwd=ROOT)


def main():
    with tempfile.TemporaryDirectory() as scratch:
        scratch = Path(scratch)
        archive = scratch / "download.zip"
        with serve(ROOT, scratch / "maker.sqlite3", "/api/projects") as maker:
            browser("maker", maker, archive)
        with ZipFile(archive) as source:
            if source.testzip() is not None:
                raise ValueError("내려받은 ZIP의 CRC 오류")
            for name in source.namelist():
                parts = PurePosixPath(name).parts
                if not parts or parts[0] != "generated-web-app" or ".." in parts or "\\" in name or ":" in name:
                    raise ValueError("예상하지 않은 ZIP 경로")
            source.extractall(scratch)
        app = scratch / "generated-web-app"
        subprocess.run([sys.executable, "-B", "-m", "unittest", "discover", "-s", "tests", "-v"], cwd=app, check=True)
        with serve(app, scratch / "records.sqlite3", "/api/schema") as generated:
            browser("app", generated, archive)


if __name__ == "__main__":
    main()
