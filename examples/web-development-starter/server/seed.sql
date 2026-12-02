WITH samples(title, description, status, priority) AS (
    VALUES
        ('프로젝트 실행 가이드 작성', '처음 실행하는 동료가 따라 할 절차를 정리합니다.', 'done', 'normal'),
        ('작업 입력 폼 설계', '필수 입력값과 오류 문구를 정리합니다.', 'done', 'normal'),
        ('검색 결과 빈 화면 점검', '검색 결과가 없을 때 필터를 초기화할 수 있는지 확인합니다.', 'todo', 'low'),
        ('데이터베이스 초기화 검증', '재시작해도 사용자가 작성한 작업이 유지되는지 확인합니다.', 'doing', 'high'),
        ('다크 모드 대비 검토', '상태와 우선순위가 어두운 배경에서도 읽히는지 확인합니다.', 'todo', 'normal'),
        ('작업 목록 키보드 탐색 확인', '키보드로 작업을 열고 편집한 뒤 목록으로 돌아갑니다.', 'doing', 'high')
)
INSERT INTO tasks (title, description, status, priority, created_at, updated_at)
SELECT title, description, status, priority,
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM samples;
