import { ArrowUpRight, Download, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ExternalSkillGuide } from '../domain/external-skill-guides';
import { api, message } from './client';
import styles from './ExternalSkillGuides.module.css';

export default function ExternalSkillGuides() {
  const [guides, setGuides] = useState<ExternalSkillGuide[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api<ExternalSkillGuide[]>('skillGuides.list', {}, controller.signal).then(items => {
      if (!controller.signal.aborted) setGuides(items);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(message(cause));
    });
    return () => controller.abort();
  }, [attempt]);

  const term = query.trim().toLocaleLowerCase();
  const results = guides?.filter(({ name, description, useCase }) =>
    [name, description, useCase].some(text => text?.toLocaleLowerCase().includes(term)));

  return <section className={styles.catalog} aria-labelledby="external-skills-title">
    <header className={styles.head}>
      <h1 id="external-skills-title">외부 Skill 추천</h1>
      <p>작업에 맞는 Skill을 찾아 가이드를 읽거나 HTML로 내려받으세요.</p>
    </header>
    <section className={styles.directory} aria-labelledby="external-skills-title">
    {Boolean(guides?.length) && <section className={styles.searchBar} aria-label="가이드 찾기">
      <label htmlFor="skill-guide-search">
        <Search aria-hidden="true" size={17} />
        가이드 찾기
      </label>
      <input id="skill-guide-search" type="search" value={query} onChange={event => setQuery(event.target.value)}
        placeholder="이름이나 작업으로 검색" />
      <p role="status"><strong>{results?.length.toLocaleString()}</strong>개 가이드</p>
    </section>}
    <div className={styles.list}>
      {error ? <div className={styles.status}>
        <p role="alert">{error}</p>
        <button className="btn" onClick={() => { setError(''); setAttempt(value => value + 1); }}>다시 불러오기</button>
      </div> : guides === null ? <p className={styles.status} role="status">가이드를 불러오는 중입니다…</p>
        : guides.length === 0 && <p className={styles.status}>등록된 가이드가 없습니다.</p>}
      {Boolean(guides?.length) && results?.length === 0 && <p className={styles.status}>검색어와 일치하는 가이드가 없습니다.</p>}
      {results?.map(guide => {
        const url = '/skill-books/' + encodeURIComponent(guide.id);
        return <article key={guide.id} className={styles.book} aria-labelledby={'guide-' + guide.id}>
          <header className={styles.title}>
            <h2 id={'guide-' + guide.id}>{guide.name}</h2>
            {guide.source && <a href={guide.source} target="_blank" rel="noopener noreferrer" aria-label={guide.name + ' 원본 저장소 (새 탭)'}>
              원본 저장소 <ArrowUpRight size={14} aria-hidden="true" />
            </a>}
          </header>
          <section className={styles.synopsis} aria-label={guide.name+' 활용 안내'}>
            {guide.useCase && <p>{guide.useCase}</p>}
            {guide.description && <p className={styles.description}>{guide.description}</p>}
          </section>
          <footer className={styles.actions}>
            <a href={url} target="_blank" rel="noopener noreferrer"
              aria-label={guide.name + ' 가이드 열기 (새 탭)'}>
              가이드 열기 <ArrowUpRight size={16} aria-hidden="true" />
            </a>
            <a href={url + '?download=1'} download={guide.fileName}
              aria-label={guide.name + ' HTML 다운로드'}>
              <Download size={15} aria-hidden="true" /> HTML 다운로드
            </a>
          </footer>
        </article>;
      })}
    </div>
    </section>
  </section>;
}
