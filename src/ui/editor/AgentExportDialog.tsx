import {useEffect, useId, useRef, useState} from 'react';
import type {Graph} from '../../domain';
import {activeExportPreparation, exportModelBindingError, type ExportModelBinding, type ExportPreparation, type ExportResource} from '../../domain/agent-export';
import {api, message, studioResponse} from '../client';
import {Modal} from './Modal';

const kindLabels = {document:'문서', skill:'Skill', knowledge:'지식 자료집', mcp:'MCP 도구', workflow:'하위 Workflow'};
type ExportPreview = {previewId:string; resources:ExportResource[]; preparation:ExportPreparation[]; modelBindings?:ExportModelBinding[]};

function conflictingEnvNames(bindings:ExportModelBinding[]) {
  const spellings = new Map<string,string>();
  const conflicts = new Set<string>();
  for (const {envVar} of bindings) {
    if (!envVar) continue;
    const folded = envVar.toUpperCase();
    const previous = spellings.get(folded);
    if (previous && previous !== envVar) conflicts.add(folded);
    spellings.set(folded, envVar);
  }
  return conflicts;
}

export function AgentExportDialog({projectId, title, graph, hasSourceDrafts, onClose, onDownloaded}: {
  projectId:string;
  title:string;
  graph:Graph;
  hasSourceDrafts:boolean;
  onClose:() => void;
  onDownloaded:() => void;
}) {
  const [snapshot] = useState(() => ({id:projectId, title, graph}));
  const [previewData, setPreviewData] = useState<ExportPreview | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [modelBindings, setModelBindings] = useState<ExportModelBinding[]>([]);
  const modelSectionId = useId();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const preparationHeading = useRef<HTMLHeadingElement>(null);
  const download = useRef<AbortController | null>(null);
  const previousResources = useRef<Map<string,ExportResource> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<ExportPreview>('project.exportPreview', snapshot, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        const {resources} = data;
        const earlierResources = previousResources.current;
        previousResources.current = new Map(resources.map(resource => [resource.key, resource]));
        setPreviewData(data);
        setModelBindings(previous => {
          const drafts = new Map(previous.map(binding => [JSON.stringify(binding.stepPath), binding]));
          return (data.modelBindings ?? []).map(slot => {
            const draft = drafts.get(JSON.stringify(slot.stepPath));
            return draft?.step === slot.step ? {...slot, modelId:draft.modelId, envVar:draft.envVar} : slot;
          });
        });
        setSelected(previous => resources.filter(resource => {
          if (!resource.available) return false;
          if (!earlierResources) return resource.kind !== 'mcp';
          const earlier = earlierResources.get(resource.key);
          return previous.includes(resource.key) && earlier?.mcpMode === resource.mcpMode && earlier?.mcpUrl === resource.mcpUrl;
        }).map(resource => resource.key));
      })
      .catch(cause => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [snapshot, attempt]);

  useEffect(() => () => download.current?.abort(), []);

  function setModelField(index:number, field:'modelId' | 'envVar', value:string) {
    setModelBindings(previous => previous.map((binding, i) => i === index ? {...binding, [field]:value} : binding));
  }

  const envConflicts = conflictingEnvNames(modelBindings);
  const bindingErrors = modelBindings.map(({modelId = '', envVar = ''}) => ({
    modelId:exportModelBindingError(modelId, ''),
    envVar:exportModelBindingError('', envVar) ?? (
      envConflicts.has(envVar.toUpperCase()) ? '같은 환경변수 이름은 대소문자를 일치시켜 주세요.' : undefined
    ),
  }));
  const hasBindingErrors = bindingErrors.some(({modelId, envVar}) => modelId || envVar);

  async function exportZip() {
    if (!previewData || download.current || hasBindingErrors) return;
    const controller = new AbortController();
    download.current = controller;
    setBusy(true);
    setError('');
    try {
      const request = {
        ...snapshot, selected, previewId:previewData.previewId,
        ...(modelBindings.length > 0 && {modelBindings:modelBindings.map(({stepPath, modelId, envVar}) => ({
          stepPath, modelId:modelId || undefined, envVar:envVar || undefined,
        }))}),
      };
      const response = await studioResponse('project.exportAgent', request, controller.signal);
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = (snapshot.title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'Workflow') + '.zip';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onDownloaded();
    } catch (cause) {
      if (!controller.signal.aborted) setError(message(cause));
    } finally {
      download.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const resources = previewData?.resources;
  const preparation = previewData ? activeExportPreparation(previewData.preparation, selected) : [];
  const groups = [
    {label:'ZIP에 포함할 자료', hint:'제외한 자료는 지침에 표시된 단계에서 다시 연결하세요.',
      items:resources?.filter(resource => resource.kind !== 'mcp')},
    {label:'ZIP에 포함할 MCP 연결', hint:'공유할 연결을 선택하세요. 인증이 필요한 서버는 받는 사람이 자신의 환경에서 인증합니다.',
      items:resources?.filter(resource => resource.kind === 'mcp')},
  ];
  return <Modal title="Agent 내보내기" size="form" onClose={onClose}>
    <div className="ws-export-body" role="region" aria-label="내보낼 설계와 자료" tabIndex={0}>
      <p><strong>{snapshot.title || '이름 없는 Agent'}</strong>의 현재 설계를 작업 지침으로 받습니다. 압축을 푼 폴더를 Codex, Claude Code 또는 OpenCode에서 여세요.</p>
      {hasSourceDrafts && <p className="ws-hint">편집 중인 자료 원문은 ‘변경 적용’을 마친 내용까지 포함합니다.</p>}
      {!previewData && !error && <p role="status" className="ws-hint">연결 자료를 확인하는 중…</p>}
      {previewData && modelBindings.length > 0 && <section aria-labelledby={modelSectionId}>
        <h3 id={modelSectionId}>별도 실행 모델</h3>
        <p className="ws-hint">모델 ID를 비워 두면 해당 단계에서 모델을 선택합니다. API 키가 필요하면 환경변수 이름을 지정하고, 실제 키 값은 압축을 푼 폴더의 <code>.env</code> 파일에 입력하세요.</p>
        {modelBindings.map(({stepPath, step, modelId, envVar}, index) => {
          const errors = bindingErrors[index];
          const fieldId = modelSectionId + '-' + index;
          return <fieldset className="ws-fieldset" key={JSON.stringify(stepPath)} disabled={busy}>
            <legend>{step}</legend>
            <label className="ws-field">모델 ID
              <input value={modelId ?? ''} placeholder="provider/model-name" autoComplete="off" spellCheck={false}
                aria-invalid={errors.modelId ? true : undefined} aria-describedby={errors.modelId ? fieldId + '-model-error' : undefined}
                onChange={event => setModelField(index, 'modelId', event.target.value)}/>
            </label>
            {errors.modelId && <p id={fieldId + '-model-error'} className="ws-danger" role="status">{errors.modelId}</p>}
            <label className="ws-field">API 키 환경변수 이름
              <input value={envVar ?? ''} placeholder="REVIEW_MODEL_API_KEY" autoComplete="off" spellCheck={false}
                aria-invalid={errors.envVar ? true : undefined} aria-describedby={errors.envVar ? fieldId + '-env-error' : undefined}
                onChange={event => setModelField(index, 'envVar', event.target.value)}/>
            </label>
            {errors.envVar && <p id={fieldId + '-env-error'} className="ws-danger" role="status">{errors.envVar}</p>}
          </fieldset>;
        })}
      </section>}
      {groups.map(({label, hint, items}) => items && items.length > 0 && <fieldset key={label} className="ws-fieldset ws-export-materials" disabled={busy}>
        <legend>{label}</legend>
        <p className="ws-hint">{hint}</p>
        {items.map(resource => <label key={resource.key}>
          <input type="checkbox" checked={selected.includes(resource.key)} disabled={!resource.available}
            onChange={event => setSelected(event.target.checked
              ? [...selected, resource.key] : selected.filter(key => key !== resource.key))}/>
          <span><strong>{resource.name}</strong>
            <small>{[kindLabels[resource.kind], /^\d+$/.test(resource.version) ? resource.version + '판' : resource.version,
              ...resource.steps].filter(Boolean).join(' · ')}</small>
            {resource.mcpMode === 'remote' && resource.available && <small>공유할 서버 주소 · {resource.mcpUrl}</small>}
            {resource.mcpMode === 'manual' && resource.available && <small>받는 사람이 연결할 수 있도록 README.md에 설정 방법을 담습니다.</small>}
            {!resource.available && <small>사용할 환경에서 다시 연결하세요.</small>}
          </span>
        </label>)}
      </fieldset>)}
      {resources?.length === 0 && <p className="ws-hint">이 설계에는 연결된 자료나 MCP가 없습니다.</p>}
      {preparation.length > 0 && <section className="ws-export-preparation" aria-labelledby="export-preparation-title">
        <h3 id="export-preparation-title" ref={preparationHeading} tabIndex={-1}>실행 준비</h3>
        <p className="ws-hint">지금 ZIP을 내려받을 수 있습니다. 실행 중에는 해당 단계에서 필요한 항목만 README.md의 안내에 따라 준비하세요.</p>
        <ul>
          {preparation.map(({step, stepPath, action, reason}) => <li key={JSON.stringify([stepPath ?? step, action, reason])}>
            <strong>{step}</strong>
            <p>{action}</p>
            <p className="ws-hint">{reason}</p>
          </li>)}
        </ul>
      </section>}
    </div>
    {error && <p role="alert" className="ws-danger">{error}</p>}
    <div className="ws-modal-actions ws-export-actions">
      {preparation.length > 0 && !error && <button type="button" className="ws-export-jump"
        onClick={() => preparationHeading.current?.focus()}>실행 준비 {preparation.length}건 보기</button>}
      {error && <button type="button" className="ws-btn" disabled={busy}
        onClick={() => { setError(''); setPreviewData(null); setAttempt(value => value + 1); }}>자료 다시 확인</button>}
      <button type="button" className="ws-btn ws-primary" disabled={!previewData || busy || hasBindingErrors} onClick={exportZip}>
        {busy ? 'ZIP 준비 중…' : 'ZIP 내려받기'}
      </button>
    </div>
  </Modal>;
}
