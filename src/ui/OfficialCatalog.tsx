import { useId, useRef, useState, type SubmitEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Field } from '@astryxdesign/core/Field';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  OFFICIAL_CATALOG_DESCRIPTION_LIMIT,
  type OfficialCatalog,
  type OfficialCatalogItem,
  type OfficialCatalogKind,
} from '../domain/official-catalog';

type Props = {
  kind: OfficialCatalogKind;
  catalog: OfficialCatalog;
  busy: boolean;
  onSet: (item: OfficialCatalogItem, listed: boolean, description?: string) => Promise<boolean>;
};

const formControl = {
  inlineSize: '100%',
  minBlockSize: 'var(--control-height)',
  paddingInline: 'var(--space-3)',
  background: 'var(--color-background-surface)',
  border: 'thin solid var(--color-border-emphasized)',
  borderRadius: 'var(--radius-element)',
};

export default function OfficialCatalogManagement({kind, catalog, busy, onSet}: Props) {
  const fieldId = useId();
  const summary = useRef<HTMLElement>(null);
  const [candidateId, setCandidateId] = useState('');
  const [listedId, setListedId] = useState('');
  const [description, setDescription] = useState('');
  const [notice, setNotice] = useState('');
  const candidates = catalog.candidates.filter(item => item.kind === kind);
  const managedIds = new Set(catalog.manageable);
  const listed = catalog.items.filter(item => item.kind === kind && managedIds.has(kind + ':' + item.id));
  const candidate = candidates.find(item => item.id === candidateId);
  const selected = listed.find(item => item.id === listedId);

  async function add(event: SubmitEvent<HTMLElement>) {
    event.preventDefault();
    const introduction = description.trim();
    if (busy || !candidate || !introduction) return;
    setNotice('');
    if (await onSet(candidate, true, introduction === candidate.description ? undefined : introduction)) {
      setCandidateId('');
      setDescription('');
      setNotice('‘' + candidate.title + '’ 항목을 공식으로 지정했습니다.');
      summary.current?.focus();
    }
  }

  async function remove(event: SubmitEvent<HTMLElement>) {
    event.preventDefault();
    if (busy || !selected) return;
    setNotice('');
    if (await onSet(selected, false)) {
      setListedId('');
      setNotice('‘' + selected.title + '’의 공식 지정을 해제했습니다.');
      summary.current?.focus();
    }
  }

  return <details className="official-management">
    <summary ref={summary}>공식 목록 관리</summary>
    <VStack gap={4} className="official-management-fields">
      {candidates.length ? <HStack as="form" onSubmit={add} gap={3} align="end" wrap="wrap">
        <Field label="게시된 항목" inputID={fieldId + '-candidate'} className="official-management-field">
          <select id={fieldId + '-candidate'} style={formControl} value={candidate?.id ?? ''}
            disabled={busy} required onChange={event => {
              const id = event.target.value;
              setCandidateId(id);
              setDescription(candidates.find(item => item.id === id)?.description ?? '');
            }}>
            <option value="">선택하세요</option>
            {candidates.map(item => <option key={item.id} value={item.id}>{item.title} · {item.version}판</option>)}
          </select>
        </Field>
        <Field label="한 줄 소개" inputID={fieldId + '-description'} className="official-management-field">
          <input id={fieldId + '-description'} style={formControl} value={candidate ? description : ''}
            required disabled={busy || !candidate} maxLength={OFFICIAL_CATALOG_DESCRIPTION_LIMIT}
            onChange={event => setDescription(event.target.value)} />
        </Field>
        <Button type="submit" label="목록에 올리기" variant="primary" isDisabled={busy || !candidate || !description.trim()} />
      </HStack> : <Text color="secondary">내 {kind === 'agent' ? 'Agent' : 'Skill'}을 모두에게 공개로 게시하면 공식으로 지정할 수 있습니다.</Text>}
      {listed.length > 0 && <HStack as="form" onSubmit={remove} gap={3} align="end" wrap="wrap">
        <Field label="공식 지정된 항목" inputID={fieldId + '-listed'} className="official-management-field">
          <select id={fieldId + '-listed'} style={formControl} value={selected?.id ?? ''}
            disabled={busy} required onChange={event => setListedId(event.target.value)}>
            <option value="">선택하세요</option>
            {listed.map(item => <option key={item.id} value={item.id}>{item.title} · {item.version}판</option>)}
          </select>
        </Field>
        <Button type="submit" label="목록에서 내리기" isDisabled={busy || !selected} />
      </HStack>}
      <Text as="p" role="status">{notice}</Text>
    </VStack>
  </details>;
}
