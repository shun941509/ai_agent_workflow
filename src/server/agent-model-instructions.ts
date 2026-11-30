import {exportModelBindingError, type ExportModelBinding} from '../domain/agent-export';

function modelLabel({modelId, envVar}: ExportModelBinding) {
  const model = modelId ? '`' + modelId + '`' : '실행 시 지정';
  const key = envVar ? '`' + envVar + '`' : '실행 시 인증 확인';
  return '모델 ID ' + model + ' · API 키 환경변수 ' + key;
}

const modelChoice = '준비되지 않았거나 이 단계만 따로 실행할 수 없으면 사용자에게 ‘모델 지정’ 또는 ‘이번에는 메인 모델로 진행’ 중 하나를 선택받을 때까지 이 단계를 보류하세요. 모델을 지정하면 로컬 설정을 확인한 뒤 재개하세요. 메인 모델 선택은 이번 단계의 이번 실행에만 적용하세요.';

export function modelStepInstructions(binding: ExportModelBinding) {
  return ['별도 모델 · ' + modelLabel(binding),
    '이 단계의 호출에 지정한 모델과 인증을 적용하고 실행 도구에서 적용 여부를 확인한 뒤 작업하세요. 위임할 때는 호출 전에 확인하고 작업 번호와 적용할 모델을 함께 전달하세요. ' + modelChoice];
}

export function modelReadme(bindings: ExportModelBinding[]) {
  if (!bindings.length) return [];
  const lines = ['', '<a id="step-models"></a>', '', '## 블록별 모델 설정', '',
    '아래 단계에서 사용할 모델과 인증을 확인하세요. 다른 AI 단계는 코딩 도구의 메인 모델로 실행합니다.', ''];
  for (const binding of bindings) {
    const label = binding.step.replace(/\s+/g, ' ').trim().replace(/[\\`*_\[\]<>]/g, '\\$&');
    lines.push('- ' + label + ' — ' + modelLabel(binding));
  }
  lines.push('', 'ZIP을 푼 최상위 폴더의 `.env`를 로컬 편집기로 여세요. 사용할 환경변수의 등호 오른쪽에 실제 API 키를 입력하고 저장하세요. 실행 시 지정할 변수는 같은 파일에 추가할 수 있습니다.',
    '사용할 코딩 도구의 로컬 실행 설정에서 이 폴더의 `.env`를 불러오고, 해당 모델의 인증 설정이 지정된 환경변수를 이름으로 참조하도록 연결하세요. 도구가 지원하는 환경변수 로딩 방식을 확인하세요. 변수 이름을 비워 둔 단계는 그 모델에 연결된 기존 로그인이나 키 없는 로컬 인증을 사용할 수 있습니다. 키 값은 채팅·명령 출력·작업 기록에 남기지 마세요.',
    '별도 모델을 쓰는 단계에 도달하면 그 단계의 호출이나 독립 세션에서 모델을 선택하세요. 병렬 단계와 후속 단계는 각자 지정된 모델을 사용합니다. ' + modelChoice);
  return lines;
}

export function modelEnvTemplate(bindings: ExportModelBinding[]) {
  const names = new Set<string>();
  for (const {modelId, envVar} of bindings) {
    const error = exportModelBindingError(modelId ?? '', envVar ?? '');
    if (error) throw Error(error);
    if (envVar) names.add(envVar);
  }
  return [...names].map(name => name + '=\n').join('');
}
