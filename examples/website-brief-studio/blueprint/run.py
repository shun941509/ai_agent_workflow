"""확인한 사이트 구성을 로컬 브라우저에 제공한다."""
import argparse
import configparser
import json
import logging
from pathlib import Path
import sqlite3

from runtime.http import LocalServer
from runtime.storage import initialize

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description="내 사이트 로컬 서버")
    parser.add_argument("--port", type=int, help="로컬 포트")
    parser.add_argument("--db", type=Path, help="SQLite 파일 경로")
    parser.add_argument("--init-only", action="store_true", help="저장소만 준비하고 종료")
    options = parser.parse_args()
    try:
        config = configparser.ConfigParser(interpolation=None)
        with (ROOT / "config.ini").open(encoding="utf-8-sig") as source:
            config.read_file(source)
        port = config["server"].getint("port") if options.port is None else options.port
        if port is None or not 1 <= port <= 65535:
            raise ValueError("포트는 1~65535 범위여야 합니다.")
        database = (ROOT / (options.db or config["storage"]["database"])).resolve()
        web = ROOT / "web"
        if database.is_relative_to(web.resolve()):
            raise ValueError("DB는 web 폴더 밖에 두세요.")
        plan = json.loads((ROOT / "site.json").read_text(encoding="utf-8"))
        initialize(database)
        if options.init_only:
            print(f"저장소 준비 완료: {database}")
            return
        logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
        with LocalServer(port, database, web, plan) as server:
            print(f"브라우저에 http://127.0.0.1:{port} 을 입력하세요. 종료하려면 Ctrl+C를 누르세요.", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
    except (OSError, TypeError, ValueError, KeyError, sqlite3.Error, configparser.Error) as error:
        parser.exit(1, f"사이트를 실행할 수 없습니다. {error}\n")


if __name__ == "__main__":
    main()
