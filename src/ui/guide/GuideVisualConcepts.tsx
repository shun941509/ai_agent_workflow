import Image from 'next/image';
import {
  ArrowRight, BookOpen, Check, FolderOpen, GitBranch,
  MessageCircle, Play, Share2, type LucideIcon,
} from 'lucide-react';
import { GuideVisual } from './GuideVisual';
import styles from './GuideVisualConcepts.module.css';

function Path({parts}: {parts: readonly {name: string; text: string; icon: LucideIcon}[]}) {
  return <ol className={styles.path}>
    {parts.map(({name, text, icon: Icon}, index) => <li key={name}>
      <span className={styles.pathName}><Icon size={17} aria-hidden="true" />{name}</span>
      <span>{text}</span>
      {index < parts.length - 1 && <ArrowRight className={styles.connector} size={16} aria-hidden="true" />}
    </li>)}
  </ol>;
}

export function GuideAgentConcept() {
  return <details className={styles.disclosure}>
    <summary>Agent와 일반 채팅은 어떻게 다른가요?</summary>
    <GuideVisual title="도서관 안내원이 답을 찾는 과정"
      description="질문을 받고, 맡겨 둔 일에 맞는 자료를 읽고, 근거가 담긴 답을 돌려주는 흐름입니다.">
      <div className={styles.concept}>
        <dl className={styles.comparison}>
          <div><dt>일반 채팅의 예</dt><dd>질문을 보내 답을 받고, 궁금한 점을 이어서 묻습니다.</dd></div>
          <div><dt>이 작업실의 Agent</dt><dd>읽을 자료와 맡길 일을 미리 연결합니다. 다음 사람이 물어도 같은 순서로 일합니다.</dd></div>
        </dl>
        <Image className={styles.illustration} unoptimized src="/guide/visuals/request-to-answer.webp"
          width={1050} height={375} alt="회원증 질문을 받고 도서관 규정에서 준비물을 확인해 신분증을 가져오라고 답하는 과정" />
        <Path parts={[
          {name:'방문자의 질문', text:'회원증을 만들 때 뭘 가져가죠?', icon:MessageCircle},
          {name:'안내원의 일', text:'연결된 이용규정에서 준비물을 찾기', icon:BookOpen},
          {name:'근거를 담은 답', text:'처음 만들 때는 신분증을 가져오세요.', icon:Check},
        ]} />
        <p className={styles.note}>회의에서는 안내원에게 회의 메모와 작성 규칙을 맡길 수 있습니다. 그러면 메모가 바뀌어도 같은 형식으로 담당 업무를 정리합니다.</p>
      </div>
    </GuideVisual>
  </details>;
}

const features = [
  {icon:GitBranch, label:'Workflow 편집기', example:'질문 입력 → 도서관 안내 Agent → 답변 전달',
    description:'일을 작은 블록으로 나누고 선으로 이으면 질문이 어느 순서로 처리될지 정할 수 있습니다.'},
  {icon:FolderOpen, label:'도구 및 자료', example:'도서관 이용규정 → 안내원이 읽을 자료',
    description:'‘자료 등록’으로 문서를 보관하고 편집기에서 연결하세요. 여러 질문에 같은 원문을 참고할 수 있습니다.'},
  {icon:Play, label:'시험 실행', example:'회원증 질문 보내기 → 신분증 안내 확인',
    description:'질문을 보내 답을 읽습니다. ‘실행 기록’에서 이전 대화를 열면 작업 지시를 바꾸기 전의 답과 비교할 수 있습니다.'},
  {icon:Share2, label:'버전과 공유', example:'현재 초안 버전 저장 → 선택한 버전 게시',
    description:'시험한 설계를 버전으로 저장하고 공개 범위를 정해 게시하세요. 공유할 판을 고를 수 있습니다.'},
];

export function GuideCoreFeatures() {
  return <details className={styles.disclosure}><summary>작업실의 네 화면 살펴보기</summary>
    <GuideVisual title="설계부터 공유까지, 어디에서 무엇을 할까요?"
    description="회원증을 안내하는 예제 하나로 편집기와 자료함, 시험 실행, 버전의 역할을 살펴봅니다.">
    <ol className={styles.featureList}>
      {features.map(({icon: Icon, label, example, description}) => <li key={label}>
        <span className={styles.station}><Icon size={20} aria-hidden="true" /></span>
        <div><strong>{label}</strong><p className={styles.example}>{example}</p><p>{description}</p></div>
      </li>)}
    </ol>
  </GuideVisual></details>;
}

export { GuideUseCases } from './GuideUseCases';
