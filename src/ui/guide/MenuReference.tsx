import { useId, useState, type Ref } from 'react';
import { ArrowRight } from 'lucide-react';
import { workspaceLabels, type WorkspaceDestination } from '../WorkspaceNav';
import { Icon, type IconName } from '../editor/Icons';
import { guideAddress } from './navigation';
import styles from './MenuReference.module.css';

type MenuTask = {
  menu: WorkspaceDestination;
  icon: IconName;
  goal: string;
  steps: [string, string, string];
  result: string;
};

const tasks: MenuTask[] = [
  { menu:'home', icon:'home', goal:'새 Agent 만들기',
    steps:['작업실 홈에서 ‘새 Agent 만들기’를 누르세요.', '‘Agent 이름’에 맡길 일을 적으세요. 예를 들어 ‘회원증 안내’라고 적습니다.', '‘예제 템플릿에서 시작’을 누르고 예제를 선택한 뒤 내 사본을 만드세요.'],
    result:'입력한 이름으로 편집기를 열고 사본의 지시와 자료를 고칠 수 있습니다.' },
  { menu:'editor', icon:'workflow', goal:'내 설계로 질문 시험하기',
    steps:['작업하던 프로젝트를 여세요. 처음이라면 ‘예제 템플릿’에서 실습 사본을 먼저 만드세요.', '상단의 ‘시험 실행’을 누르고 ‘Agent에게 보낼 질문’을 확인하세요.', '‘질문 실행’을 누르고 완료된 답변이 연결한 자료와 일치하는지 읽어 보세요.'],
    result:'질문과 답변이 한 실행 기록에 남습니다. 실제 AI 답변을 받으려면 모델 연결이 필요합니다.' },
  { menu:'local-flows', icon:'share', goal:'외부 프로젝트의 Agent 흐름 확인하기',
    steps:['작업 화면에서 ‘Workflow 편집기’ 바로 아래의 ‘외부 프로젝트 흐름도’를 여세요.', '‘프로젝트 폴더 선택’을 눌러 살펴볼 Agent 프로젝트의 폴더를 고르세요.', '흐름도에서 Agent를 누르고 ‘근거 코드’의 파일과 줄 번호를 확인하세요.'],
    result:'같은 탭에서 다른 메뉴에 다녀와도 선택한 폴더와 마지막으로 본 Agent를 이어서 확인할 수 있습니다.' },
  { menu:'projects', icon:'folder', goal:'예전에 만든 설계 찾기',
    steps:['‘내 Agent’를 여세요.', '‘Agent 이름 검색’에 이름의 일부를 입력하세요.', '검색 결과에서 편집할 프로젝트 이름을 누르세요.'],
    result:'선택한 프로젝트의 저장된 블록과 연결선이 편집기에 나타납니다.' },
  { menu:'assets', icon:'file', goal:'Agent가 읽을 원문 등록하기',
    steps:['‘도구 및 자료’에서 ‘자료 등록’을 누르세요.', '‘참고 자료’를 고르고 ‘이름’과 ‘자료 본문’을 입력하세요.', '‘등록’을 누른 뒤 자료의 이름과 저장된 판을 확인하세요.'],
    result:'자료 목록에 원문이 보관됩니다. 편집기에서 참고할 자료판으로 선택할 수 있습니다.' },
  { menu:'shared', icon:'users', goal:'공유받은 Agent에 질문하기',
    steps:['‘공유 Agent’를 여세요. 운영자가 지정한 Agent만 찾으려면 ‘공식만 보기’를 선택하세요.', '목록에서 게시 버전을 확인하고 ‘Agent 사용’을 누르세요. 비밀 링크를 받았다면 그 링크를 여세요.', '실행 화면에서 질문을 입력하고 ‘질문 실행’을 누르세요.'],
    result:'만든 사람이 게시한 설계로 대화가 시작됩니다.' },
  { menu:'shared-assets', icon:'layers', goal:'공유받은 자료 연결하기',
    steps:['‘공유 도구 및 자료’를 여세요. ‘모두에게 공개’에서 ‘공식만 보기’를 선택해 공식 Skill을 찾거나 ‘직접 받은 자료’를 여세요.', 'Skill은 목록에서, 다른 자료는 상세에서 ‘내 Workflow에 연결’을 누르세요. 이어서 내 프로젝트를 고르세요.', '‘연결할 블록’ 목록이 있으면 블록을 고르세요. 마지막으로 ‘선택한 판 연결’을 누르세요.'],
    result:'선택한 자료판이 프로젝트에 연결됩니다. 새 블록이 추가됐다면 실행 경로에 연결한 뒤 편집기에서 저장하세요.' },
  { menu:'templates', icon:'book', goal:'완성 예제로 연습하기',
    steps:['‘예제 템플릿’을 여세요.', '‘실습 수준’에서 ‘입문’을 고르고 ‘질문에서 답변까지’를 누르세요.', '예제의 질문과 결과를 읽고 ‘내 사본으로 시작’을 누르세요.'],
    result:'질문, 자료, 답변 블록이 연결된 내 실습 사본이 열립니다.' },
  { menu:'example-projects', icon:'grid', goal:'예제 프로젝트 내려받기',
    steps:['예제 메뉴에서 ‘예제 프로젝트’를 여세요.', '프로젝트 목록에서 예제를 골라 미리보기와 사용 순서를 확인하세요.', 'ZIP을 내려받고 압축을 푼 폴더를 OpenCode에서 여세요.'],
    result:'프로젝트 미리보기에 표시된 명령으로 예제를 실행할 수 있습니다.' },
  { menu:'guide', icon:'info', goal:'처음부터 따라 해 보기',
    steps:['도움말 아래 ‘가이드’를 여세요.', '‘처음 시작하기’에서 모델 준비 상태와 완성할 결과를 확인하세요.', '‘예제로 시작하기’를 누르세요. 이미 실습 사본이 있으면 ‘예제 편집기 열기’를 누르세요.'],
    result:'회원증 질문을 보내고 답변을 확인할 도서관 안내 예제가 열립니다.' },
  { menu:'skill-guides', icon:'skill', goal:'업무에 맞는 Skill 배우기',
    steps:['‘외부 Skill 추천’을 여세요.', '‘가이드 찾기’에 내가 할 일이나 Skill 이름을 입력하세요.', '원하는 항목의 ‘가이드 열기’를 누르세요.'],
    result:'새 탭에서 해당 Skill의 사용 방법과 예시를 읽을 수 있습니다.' },
];

export function MenuReference({headingRef, onOpen}: {
  headingRef: Ref<HTMLHeadingElement>;
  onOpen: (menu: WorkspaceDestination) => void;
}) {
  const [selected, setSelected] = useState<WorkspaceDestination>('home');
  const group = useId();
  const task = tasks.find(item => item.menu === selected)!;
  const menuName = workspaceLabels[task.menu];
  const href = selected === 'guide' ? guideAddress('start', 1) : selected === 'home' ? '/' : '/?view=' + selected;
  return <section className={styles.reference} aria-labelledby="guide-menu-reference">
    <h2 ref={headingRef} tabIndex={-1} id="guide-menu-reference">메뉴별 사용법</h2>
    <p>할 일을 고르면 어느 화면에서 시작하고 어떤 순서로 누를지 볼 수 있습니다.</p>
    <section className={styles.finder}>
      <label className={styles.compactPicker}>하고 싶은 일
        <select value={selected} aria-controls={group + '-route'}
          onChange={event => setSelected(event.target.value as WorkspaceDestination)}>
          {tasks.map(item => <option key={item.menu} value={item.menu}>{item.goal}</option>)}
        </select>
      </label>
      <fieldset className={styles.index}>
        <legend>하고 싶은 일</legend>
        {tasks.map(item => <label key={item.menu}>
          <input type="radio" name={group} checked={item.menu === selected} aria-controls={group + '-route'}
            onChange={() => setSelected(item.menu)} />
          <Icon name={item.icon} /><span>{item.goal}</span><ArrowRight aria-hidden="true" size={15} />
        </label>)}
      </fieldset>
      <section className={styles.route} id={group + '-route'} aria-labelledby={group + '-menu'}>
        <header><Icon name={task.icon} /><h3 id={group + '-menu'}>{menuName}</h3></header>
        <ol>{task.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <section className={styles.result}><h4>여기까지 하면</h4><p>{task.result}</p></section>
        <a href={href} onClick={event => {
          if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          onOpen(selected);
        }}>{menuName} 열기 <ArrowRight aria-hidden="true" size={16} /></a>
      </section>
    </section>
  </section>;
}
