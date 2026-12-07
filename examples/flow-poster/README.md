# 흐름무늬 포스터 제작기

물길처럼 굽이치는 선을 직접 그리는 웹 예제입니다. `algorithmic-art` Skill의 시드 재현과 흐름장 원리를 적용했습니다. [무늬를 만드는 규칙](PHILOSOPHY.md) · [동봉한 원본과 라이선스](THIRD_PARTY_NOTICES.md)

## 브라우저에서 열기

**예제 → 예제 프로젝트 → 흐름무늬 포스터 제작기**에서 **웹 데모 열기**를 누르거나 프로젝트 ZIP을 풀어 `poster.html`을 엽니다. ZIP에서 꺼낸 HTML 한 파일로 실행할 수 있습니다.

1. **시드**를 바꿔 다른 무늬를 만들고, 처음 값인 `314159`로 돌아와 결과를 대조합니다.
2. **선 밀도**, **굽이**, **색 조합**을 조절해 무늬를 고릅니다. **초기화**는 페이지를 열었을 때의 설정으로 되돌립니다.
3. **PNG 내려받기**를 눌러 1,200 × 900 이미지 파일을 저장합니다.

## OpenCode에서 내 설정으로 만들기

ZIP을 푼 `flow-poster` 폴더를 OpenCode로 열고 `/flow-poster`를 입력합니다. 동봉한 설정으로 제작기를 만든 뒤 `output/flow-poster-result.zip`에 저장합니다. 프로젝트의 OpenCode 실행기는 Python 3.11 이상과 도구 호출을 지원하는 로컬 모델을 사용합니다. 기본 설정은 이 PC의 `qwen3:8b`입니다.

`sample-preset.json`을 복사해 원하는 값을 적고 `/flow-poster "C:\work\poster-preset.json"`처럼 경로를 전달합니다. 생략한 항목에는 샘플값을 사용합니다.

| 키 | 값 | 샘플 |
| --- | --- | --- |
| `seed` | 1~999999 사이 정수 | 314159 |
| `density` | 160~1000 사이 정수 | 520 |
| `curl` | 0~100 사이 정수 | 58 |
| `palette` | `tide`, `copper`, `lichen` | `tide` |

결과 ZIP의 `preset.json`에는 페이지를 처음 열었을 때의 설정이 들어 있습니다. Python만으로 결과를 확인하려면 이 폴더에서 `python -B -X utf8 generate_for_agent.py`를 실행합니다.
