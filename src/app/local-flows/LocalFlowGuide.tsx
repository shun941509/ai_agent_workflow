import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { VStack } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { BookOpen, Download } from 'lucide-react';
import StudioDialog from '../../ui/StudioDialog';
import styles from './viewer.module.css';

function TemplateDownload() {
  return <Link href="/opencode-workflow-map.zip" download hasUnderline className={styles.templateDownload}>
    <Download aria-hidden="true" size="1em"/>OpenCode 템플릿 받기
  </Link>;
}

export default function LocalFlowGuide() {
  const [opened, setOpened] = useState(false);
  return <>
    <Button label="사용 가이드" icon={<BookOpen size={17} aria-hidden="true"/>} className={styles.guideButton}
      aria-haspopup="dialog" onClick={() => setOpened(true)}/>
    <TemplateDownload/>
    {opened && <StudioDialog title="외부 프로젝트 흐름도 사용 가이드" size="form" onClose={() => setOpened(false)}
      footer={<TemplateDownload/>}>
      <p>Studio에서 폴더를 열기 어려울 때는 OpenCode의 <code>workflow-reporter</code> Agent에게 흐름도 생성을 요청하세요. 이 Agent가 템플릿의 <code>workflow-map</code> Skill을 사용해 HTML을 만듭니다.</p>
      <ol className={styles.guideSteps}>
        <li><VStack gap={1}>
          <h3>OpenCode에서 템플릿 열기</h3>
          <p><strong>OpenCode 템플릿 받기</strong>로 ZIP을 내려받고 분석 대상 프로젝트 밖에 압축을 푸세요. Node.js 24 이상이 설치된 PC에서 README.md가 있는 폴더를 OpenCode로 여세요. 이 PC의 모델 연결 방법은 ZIP의 README.md에서 확인하세요.</p>
        </VStack></li>
        <li><VStack gap={2}>
          <h3>Agent에게 TypeScript 예제 흐름도 요청하기</h3>
          <p>OpenCode 대화 입력창에 아래 명령을 입력하세요.</p>
          <CodeBlock code={'/workflow-map "samples/typescript"'} language="plaintext" hasLanguageLabel={false} hasLineNumbers={false} isWrapped/>
          <p>내 프로젝트를 보려면 큰따옴표 안을 프로젝트 폴더 경로로 바꾸세요. Python 예제는 <code>"samples/python"</code>을 사용하세요.</p>
        </VStack></li>
        <li><VStack gap={1}>
          <h3>생성된 HTML에서 환불 분기 확인하기</h3>
          <p>템플릿 폴더의 <code>output/workflow.html</code>을 브라우저로 여세요. <strong>답변 작성 Agent</strong> 다음의 분기를 누르면 <code>support.ts:6</code>의 조건이 보입니다. 문의에 ‘환불’이 포함되면 <strong>환불 검토 Agent</strong>에게 초안을 넘기고, 그 밖에는 초안을 바로 반환합니다.</p>
          <p>Agent를 선택하면 호출 위치와 정의 위치가, 연결선을 선택하면 전달 조건의 근거 파일과 줄 번호가 표시됩니다.</p>
        </VStack></li>
      </ol>
    </StudioDialog>}
  </>;
}
