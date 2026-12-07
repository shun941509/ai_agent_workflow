"""Prepare the bundled Windows Python environment without a package index."""

import hashlib
import json
import msvcrt
import os
from pathlib import Path
import platform
import subprocess
import sys
import time
import venv


ROOT = Path(__file__).resolve().parent


def runtime_python():
    if (sys.platform != "win32" or sys.implementation.name != "cpython"
            or sys.version_info[:2] != (3, 13) or sys.maxsize <= 2**32
            or platform.machine().lower() not in {"amd64", "x86_64"}):
        raise ValueError("Windows x64용 CPython 3.13에서 실행하세요.")

    requirements = ROOT / "requirements.lock"
    locked = requirements.read_bytes()
    digest = hashlib.sha256(locked).hexdigest()[:16]
    expected = dict(line.split()[0].split("==", 1) for line in locked.decode("utf-8").splitlines()
                    if line.startswith(("shap==", "scikit-learn==")))
    if set(expected) != {"shap", "scikit-learn"}:
        raise ValueError("requirements.lock에서 SHAP과 scikit-learn 버전을 확인하세요.")
    runtime = ROOT / ".runtime"
    runtime.mkdir(exist_ok=True)
    if runtime.resolve() != runtime:
        raise ValueError("프로젝트 안의 .runtime 폴더를 사용하세요.")

    environment = runtime / ("cp313-" + digest)
    if environment.resolve() != environment:
        raise ValueError("프로젝트 안의 Python 환경을 사용하세요.")

    python = environment / "Scripts" / "python.exe"
    ready = environment / ".ready"
    lock_path = runtime / (digest + ".lock")
    if lock_path.resolve() != lock_path:
        raise ValueError("프로젝트 안의 잠금 파일을 사용하세요.")

    with lock_path.open("a+b") as lock:
        if lock.tell() == 0:
            lock.write(b"0")
            lock.flush()
        deadline = time.monotonic() + 120
        while True:
            lock.seek(0)
            try:
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
                break
            except OSError:
                if time.monotonic() >= deadline:
                    raise ValueError("다른 실행에서 Python 환경을 준비하고 있습니다.") from None
                time.sleep(0.25)

        if not ready.is_file() or not python.is_file():
            wheels = ROOT / "wheels"
            if not wheels.is_dir() or wheels.resolve() != wheels:
                raise ValueError("ZIP을 모두 풀고 동봉된 wheels 폴더를 확인하세요.")
            venv.EnvBuilder(with_pip=True).create(environment)
            install_env = {name: value for name, value in os.environ.items() if not name.upper().startswith("PIP_")}
            install_env["PIP_CONFIG_FILE"] = os.devnull
            install = subprocess.run(
                [str(python), "-I", "-B", "-m", "pip", "--disable-pip-version-check", "install",
                 "--no-index", "--no-cache-dir", "--no-input", "--require-hashes", "--only-binary=:all:",
                 "--find-links", str(wheels), "-r", str(requirements)],
                env=install_env,
                encoding="utf-8", errors="replace", capture_output=True, timeout=180,
            )
            if install.returncode:
                raise ValueError("동봉 패키지를 설치하지 못했습니다. " + install.stderr.strip())
            verify = subprocess.run(
                [str(python), "-I", "-B", "-c", "import json, shap, sklearn; "
                 "print(json.dumps({'shap': shap.__version__, 'scikit-learn': sklearn.__version__}, sort_keys=True))"],
                encoding="utf-8", errors="replace", capture_output=True, timeout=30,
            )
            if verify.returncode or verify.stdout.strip() != json.dumps(expected, sort_keys=True):
                raise ValueError("동봉 SHAP과 scikit-learn 실행 환경을 확인하지 못했습니다. " + verify.stderr.strip())
            ready.write_text(digest, encoding="ascii")

    return python


if __name__ == "__main__":
    try:
        print(json.dumps({"python": str(runtime_python())}))
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        sys.exit(str(error))
