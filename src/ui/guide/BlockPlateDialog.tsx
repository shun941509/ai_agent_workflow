import { useId, useState } from 'react';
import Image from 'next/image';
import { ExternalLink } from 'lucide-react';
import StudioDialog from '../StudioDialog';
import { BlockFlowDrawing } from './BlockFlowDrawing';
import { basicPlates } from './block-plates-basic';
import { advancedPlates } from './block-plates-advanced';
import photos from './block-photos.json';
import type { BlockPlate } from './block-plate-types';
import styles from './BlockPlate.module.css';

const plates: Record<string, BlockPlate> = {...basicPlates, ...advancedPlates};
type Photo = { width: number; height: number; marks: {x: number; y: number; label: string}[] };
const pictures: Record<string, Photo> = photos;

export function BlockPlateDialog({id, name, onClose}: {id: string; name: string; onClose: () => void}) {
  const [inner, setInner] = useState(false);
  const description = useId();
  const photoId = inner ? 'agent.team.inner' : id;
  const file = '/guide/blocks/' + photoId + '.webp';
  const photo = pictures[photoId];
  const plate = plates[id];
  const photoName = inner ? '팀 열기 후의 내부 캔버스' : name + ' 블록 속성';
  return <StudioDialog title={name + ' 그림 설명'} size="workspace" descriptionId={description} onClose={onClose}>
    <article className={styles.plate}>
      <p className={styles.intro} id={description}>{plate.purpose}</p>
      {id === 'agent.team' && <section className={styles.switcher} aria-label="Agent 팀 편집기 화면">
        <button type="button" aria-pressed={!inner} onClick={() => setInner(false)}>팀 열기 전 · 블록 속성</button>
        <button type="button" aria-pressed={inner} onClick={() => setInner(true)}>팀 열기 후 · 내부 캔버스</button>
      </section>}
      <section className={styles.spread} data-inner={inner}>
        <figure className={styles.photo}>
          <figcaption><strong>{photoName}</strong>
            <a href={file} target="_blank" rel="noreferrer" aria-label={photoName + ' 원본 이미지 새 탭에서 보기'}>원본 보기 <ExternalLink size={14} aria-hidden="true" /></a>
          </figcaption>
          {inner && <p className={styles.panHint}>지도를 좌우로 스크롤하면 팀의 연결을 따라갈 수 있어요.</p>}
          <section className={styles.mount} aria-label={inner ? '팀 내부 캔버스 · 좌우 스크롤' : '실제 편집기 캡처'} tabIndex={inner ? 0 : undefined}>
            <section className={styles.imagePlane}>
              <Image src={file} width={photo.width} height={photo.height} alt={photoName + '. ' + photo.marks.map(mark => mark.label).join(', ')} unoptimized />
              {photo.marks.map((mark, i) => <b key={i} aria-hidden="true" className={styles.pin} style={{left:mark.x+'%',top:mark.y+'%'}}>{i + 1}</b>)}
            </section>
          </section>
          <ol className={styles.legend} aria-label="그림 속 위치">{photo.marks.map((mark,i) => <li key={i}>{mark.label}</li>)}</ol>
        </figure>
        <section className={styles.instructions} aria-label="블록 사용법">
          <BlockFlowDrawing drawing={plate.diagram} />
          <section className={styles.procedure}>
            <h3>편집기에서 따라 하기</h3>
            <ol>{plate.steps.map(step => <li key={step}>{step}</li>)}</ol>
            <p className={styles.note}>{plate.note}</p>
          </section>
        </section>
      </section>
    </article>
  </StudioDialog>;
}
