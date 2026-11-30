import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { guideAddress } from './navigation';
import { libraryRule } from './content';
import { AnnotatedGuideCapture } from './GuideCreationVisual';
import { GuideVisual } from './GuideVisual';
import styles from './FirstGuideStart.module.css';

const scenes = [
  {voice:'방문자의 질문', explanation:'AI 안내원은 어디서 답을 찾을까요?',
    alt:'도서관 데스크에 도착한 방문객이 신청서를 내밀며 안내원에게 묻습니다.', action:'이용규정 펼치기'},
  {voice:'도서관 이용규정', explanation:'안내원에게 연결해 둔 자료입니다. 이 한 줄로 어떻게 답할까요?',
    alt:'펼쳐진 이용규정에서 안내원의 손가락이 밑줄 친 한 문장을 짚습니다.', action:'안내원의 답 보기'},
  {voice:'AI 안내원의 답', explanation:'안내원이 규정에서 찾은 준비물을 알려줬습니다. 예제를 열고 같은 질문을 보내 보세요.',
    alt:'도서관 데스크에서 방문객과 안내원이 웃으며 신분증을 확인합니다.', action:'처음부터 다시 보기'},
] as const;

export function FirstGuideStart({headingRef, title, modelReady, workButton}: {
  headingRef: Ref<HTMLHeadingElement>; title: string; modelReady: boolean; workButton: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const story = useRef<HTMLElement>(null);
  const turned = useRef(false);
  const scene = scenes[index];
  const finished = index === scenes.length - 1;

  function turn(page: number) {
    turned.current = true;
    setIndex(page);
  }

  useLayoutEffect(() => {
    if (turned.current) {
      story.current?.querySelector('h2')?.focus({preventScroll:true});
      turned.current = false;
    }
  }, [index]);

  return <section className={styles.intro} aria-labelledby="desk-name" ref={story} data-scene={index}>
    <figure className={styles.plate}>
      <Image unoptimized loading="eager" src="/guide/visuals/library-story.webp" alt={scene.alt} width={1536} height={1024}/>
    </figure>
    <section className={styles.leaf}>
      <header className={styles.runningHead}>
        <strong id="desk-name">도서관 안내 데스크</strong>
        <small>장면 {index + 1} / {scenes.length}</small>
      </header>
      <section className={styles.dialogue} aria-label={scene.voice}>
        <p className={styles.voice}>{scene.voice}</p>
        <h2 id="guide-chapter-title" tabIndex={-1} ref={headingRef}>
          {index === 0 ? title : index === 1 ? libraryRule : <>첫 회원증을 만드실 땐 <em>신분증</em>을 챙겨 오세요.</>}
        </h2>
        <p className={styles.prompt}>{scene.explanation}</p>
      </section>
      <footer className={styles.controls}>
        <nav className={styles.actions} aria-label="이야기 체험">
          {finished && workButton}
          <button type="button" className={finished ? styles.replay : styles.next} onClick={() => turn(finished ? 0 : index + 1)}>
            {finished && <RotateCcw size={16} aria-hidden="true"/>}{scene.action}{!finished && <ArrowRight size={18} aria-hidden="true"/>}
          </button>
          {index > 0 && <button className={styles.previous} type="button" aria-label="이전 장면" title="이전 장면" onClick={() => turn(index - 1)}>
            <ArrowLeft size={18} aria-hidden="true"/>
          </button>}
          {!finished && workButton}
        </nav>
        <p className={styles.connection}>{modelReady ? '모델 설정됨 · 예제에서 질문을 실행할 수 있어요.' :
          '모델 설정 필요 · 예제는 열어 볼 수 있어요.'}</p>
      </footer>
    </section>
  </section>;
}

const quickSteps = [
  {step:2, image:'quick-open', width:268, height:63, title:'시험 실행 열기', action:'시험 실행', text:'편집기 오른쪽 위에서 누르세요. 오른쪽 패널에 질문 입력란이 열립니다.',
    alt:'편집기 위쪽의 시험 실행 버튼', mark:[54.44,15.57,40.91,69.86], fromRight:true},
  {step:3, image:'quick-question', width:330, height:245, title:'질문 보내기', action:'질문 실행', text:'회원증 예시 질문을 그대로 보내세요. ‘보낸 질문’에서 방금 보낸 문장을 확인할 수 있습니다.',
    alt:'회원증 질문이 채워진 입력란과 오른쪽 아래 질문 실행 버튼', mark:[63.99,79.22,34.2,17.96], fromRight:true},
  {step:4, image:'quick-answer', width:500, height:230, title:'답변 확인하기', action:'완료된 답변', text:'‘완료’가 보이면 답에서 준비물을 찾으세요. 이용규정에 적힌 신분증을 안내하면 성공입니다.',
    alt:'완료된 실행에 표시된 신분증 준비 안내', mark:[5.1,49.8,85.5,33]},
] as const;

export function FirstGuideSteps({onStep}: {onStep:(number:number) => void}) {
  return <section aria-labelledby="first-guide-quick" className={styles.quick}>
    <h3 id="first-guide-quick">예제를 연 뒤 따라 할 세 단계</h3>
    <ol>{quickSteps.map((item, i) => <li key={item.image}>
      <GuideVisual compact title={item.title} description={item.text} dialogSize="form"
        captionTitle={<a className={styles.stepTitle} href={guideAddress('start',item.step)} onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onStep(item.step);
      }}>
        {item.title}<ArrowRight size={16} aria-hidden="true" />
        </a>}>
        <AnnotatedGuideCapture number={i + 1} capture={item} />
      </GuideVisual>
    </li>)}</ol>
  </section>;
}
