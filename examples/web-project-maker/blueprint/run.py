"""선택한 입력 항목으로 구성된 로컬 웹앱을 시작한다."""
import argparse
import configparser
import logging
from pathlib import Path
import sqlite3

from runtime.database import initialize
from runtime.http import LocalServer
from runtime.model import load_definition

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description="내 프로젝트 로컬 서버")
    parser.add_argument("--port", type=int, help="로컬 포트 (1~65535)")
    parser.add_argument("--db", type=Path, help="SQLite 파일 경로")
    parser.add_argument("--init-only", action="store_true", help="저장소만 준비하고 종료")
    args = parser.parse_args()
    try:
        config = configparser.ConfigParser(interpolation=None)
        with (ROOT / "config.ini").open(encoding="utf-8-sig") as file:
            config.read_file(file)
        port = args.port if args.port is not None else config["server"].getint("port")
        if port is None or not 1 <= port <= 65535:
            raise ValueError("포트는 1~65535 범위여야 합니다.")
        path = (ROOT / (args.db or config["storage"]["database"])).resolve()
        if path.is_relative_to(ROOT / "web"):
            raise ValueError("데이터베이스 경로는 web 폴더 밖에 지정하세요.")
        definition = load_definition(ROOT / "project.json")
        initialize(path, definition)
        if args.init_only:
            print(f"저장소 준비 완료: {path}")
            return
        logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
        with LocalServer(port, path, ROOT / "web", definition) as server:
            print(f"브라우저에서 http://127.0.0.1:{port} 을 여세요. 종료하려면 Ctrl+C를 누르세요.", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
    except (OSError, ValueError, TypeError, KeyError, sqlite3.Error, configparser.Error) as error:
        parser.exit(1, f"실행할 수 없습니다. 설정·파일 권한·포트 사용 여부를 확인하세요. {error}\n")


if __name__ == "__main__":
    main()
