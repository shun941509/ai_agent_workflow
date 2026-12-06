# 이미지 무손실 최적화

로컬 PNG와 JPEG의 픽셀값, 형식과 해상도를 보존하고 파일 용량이 줄어든 사본만 저장합니다. Agent와 동봉 Skill, 실행기가 모두 이 폴더에서 동작합니다.

## 동봉 샘플 실행

1. ZIP을 모두 풀고 OpenCode에서 이 폴더를 엽니다. Windows x64, Python 3.11 이상, 도구 호출을 지원하는 이 PC의 모델이 필요합니다. 기본값은 `http://127.0.0.1:11434/v1`의 `qwen3:8b`입니다. 다른 로컬 모델을 쓰려면 `opencode.json`에서 모델 ID와 루프백 주소를 맞춥니다.
2. `/image-lossless-optimize`를 입력합니다. Agent가 [동봉 Skill](.opencode/skills/image-lossless-optimize/SKILL.md)을 호출하면 실제 실행기가 `samples/`의 PNG와 JPEG를 검사합니다. 샘플 PNG는 같은 이미지 데이터에 낮은 압축률을 적용한 파일이고 JPEG 샘플은 이미 최적화한 파일입니다.
3. `output/optimized-images.zip`을 풉니다. 용량을 줄인 이미지 사본과 파일별 결과가 담긴 `report.csv`를 엽니다. Agent가 알려 주는 저장 위치와 처리 수를 대조할 수 있습니다.

## 내 이미지 처리

```text
/image-lossless-optimize "C:\업무 자료\사진 폴더"
/image-lossless-optimize "C:\업무 자료\샘플 사진.jpg"
```

폴더를 지정하면 바로 아래의 `.png`, `.jpg`, `.jpeg` 파일을 확인합니다. 이미지는 파일당 64 MiB까지 읽습니다. 압축을 푼 PNG 이미지 데이터는 128 MiB, JPEG는 4,000만 픽셀까지 처리합니다. APNG, 여러 이미지가 담긴 JPEG, 읽을 수 없는 이미지와 같은 예외는 결과표에서 사유를 확인할 수 있습니다. 심볼릭 링크는 폴더 안에서 발견하면 건너뜁니다. 입력에는 이 PC의 드라이브에 직접 저장한 파일이나 폴더를 지정하세요.

PNG는 이미지 데이터의 압축을 다시 수행한 후 압축을 풀었을 때의 행 데이터가 원본과 정확히 같은지 비교합니다. 이미지 데이터 외 청크는 원본을 보존합니다. JPEG는 동봉 `jpegtran`으로 엔트로피 부호화를 최적화한 후, 같은 로컬 디코더로 양쪽 픽셀을 대조합니다. 원본은 읽기 전용으로 처리하고 결과 ZIP에는 바이트가 줄고 검증을 통과한 사본만 넣습니다.

`report.csv`에는 원래 파일명, 형식, 너비와 높이, 판정, 전후 용량(바이트), 절감 바이트와 비율, 처리 사유를 표시합니다. **원본 유지**는 검사는 통과했으나 용량이 줄지 않은 경우입니다. 대상 파일을 선택할 수 없어 실행 전체가 실패하면 이전 결과 ZIP을 보존합니다.

외부 MCP 설정은 필요 없습니다. 템플릿 안의 Skill과 스크립트, 동봉 JPEG 실행기가 PC에서 실행합니다. OpenCode를 거치지 않고 재현하려면 이 폴더에서 `python -B -X utf8 generate_for_agent.py`를 실행합니다. [JPEG 실행기 출처와 라이선스](bin/PROVENANCE.md)

## 검증과 재배포

템플릿 폴더에서 `python -B -m unittest discover -s tests -v`로 처리 결과를 검사합니다. 저장소 루트에서는 `python -B -X utf8 examples/image-lossless-optimize/package_project.py public/image-lossless-optimize.zip`으로 배포 ZIP을 갱신합니다.
