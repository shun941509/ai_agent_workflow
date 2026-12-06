---
name: development-ledger
description: 개발 작업을 등록하고 검색하는 로컬 작업 대장 ZIP을 샘플이나 JSON 작업 목록에서 만들 때 사용합니다.
---

## 개발 작업 대장 만들기

- `/development-ledger`는 샘플 여섯 건으로 시작합니다. 사용자가 JSON 파일을 지정하면 파일의 배열을 초기 작업 목록으로 사용합니다. 각 작업의 `title`은 필수입니다. `description`, `status`(`todo`, `doing`, `done`), `priority`(`low`, `normal`, `high`)도 지정할 수 있습니다.
- 이 Skill 실행이 별도 SQLite 데이터베이스와 실행 소스를 `output/development-task-ledger.zip`에 저장합니다. 기존 작업 대장의 데이터는 건드리지 않습니다.
- Skill 결과의 `output` 경로를 확인해 안내하세요. 압축을 푼 폴더에서 `start.cmd`를 열면 그 사본의 데이터를 사용할 수 있습니다. 저장에 실패하면 결과에 표시된 이유를 알려 주세요.
