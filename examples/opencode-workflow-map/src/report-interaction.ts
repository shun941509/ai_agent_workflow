// This script is embedded verbatim so the saved file also works without a server.
export const interaction = String.raw`
'use strict';
(() => {
  const picker = document.getElementById('feature-select');
  if (!picker) return;
  const { features, excerpts } = JSON.parse(document.getElementById('report-data').textContent);
  const canvas = document.getElementById('diagram');
  const panel = document.getElementById('inspector');
  const scale = document.getElementById('scale');
  let feature;
  let choice;

  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function jumpButton(label, kind, index) {
    const button = element('button', label, 'jump');
    button.type = 'button';
    button.dataset[kind] = index;
    return button;
  }
  function addEvidence(title, ref) {
    const section = element('section', undefined, 'evidence');
    section.append(element('h3', title));
    const entry = excerpts[ref];
    if (entry) {
      section.append(element('code', entry.path + ':' + entry.line, 'location'));
      if (entry.lines.length) {
        const list = element('ol', undefined, 'source');
        list.start = entry.start;
        entry.lines.forEach((code, offset) => {
          const line = entry.start + offset;
          const row = element('li');
          if (line === entry.line) {
            row.className = 'active-line';
            row.setAttribute('aria-label', '근거 줄 ' + line);
          }
          row.append(element('code', code || ' '));
          list.append(row);
        });
        section.append(list);
      } else section.append(element('p', '이 위치의 원문을 읽을 수 없습니다.', 'muted'));
    } else section.append(element('p', '분석 결과에 별도의 근거 위치가 없습니다.', 'muted'));
    panel.append(section);
  }
  function edgeTitle(edge) {
    return feature.nodes[edge.from].label + ' → ' + feature.nodes[edge.to].label;
  }
  function select(kind, index, focusGraph) {
    const selected = kind === 'node' ? feature.nodes[index] : feature.edges[index];
    if (!selected) return;
    if (choice) choice.setAttribute('aria-pressed', 'false');
    choice = canvas.querySelector('[data-' + kind + '="' + index + '"]');
    if (choice) {
      choice.setAttribute('aria-pressed', 'true');
      if (focusGraph) choice.focus();
    }
    panel.replaceChildren();
    const head = element('header', undefined, 'detail-title');
    const origin = kind === 'edge' ? feature.nodes[selected.from] : null;
    const destination = kind === 'edge' ? feature.nodes[selected.to] : null;
    const type = kind === 'node' ? selected.kind :
      (origin.kind === 'Agent' && destination.kind === 'Agent' ? 'Agent 전달' : '단계 연결');
    head.append(element('p', type, 'item-type'));
    head.append(element('h2', kind === 'node' ? selected.label : edgeTitle(selected)));
    panel.append(head);
    if (kind === 'edge') {
      if (origin.kind === '조건 분기' || selected.optional || selected.label) {
        const block = element('section', undefined, 'condition');
        const isBranch = origin.kind === '조건 분기';
        const label = selected.label || (selected.optional ? '조건부 연결 · 조건식 미확인' : '');
        block.append(element('h3', isBranch || selected.optional ? '분기 조건' : '연결 표시'),
          element('p', isBranch ? [origin.label, label].filter(Boolean).join(' · ') : label));
        panel.append(block);
      }
      addEvidence('전달 근거', selected.source);
      const navigation = element('nav', undefined, 'relations');
      navigation.setAttribute('aria-label', '연결된 단계');
      navigation.append(element('h3', '연결된 단계'),
        jumpButton('보내는 단계 · ' + feature.nodes[selected.from].label, 'node', selected.from),
        jumpButton('받는 단계 · ' + feature.nodes[selected.to].label, 'node', selected.to));
      panel.append(navigation);
      return;
    }
    if (selected.description) panel.append(element('p', selected.description, 'description'));
    addEvidence(selected.definition !== null ? '호출 위치' : '근거 코드', selected.source);
    if (selected.definition !== null) addEvidence('정의 위치', selected.definition);
    const navigation = element('nav', undefined, 'relations');
    navigation.setAttribute('aria-label', '이 단계의 연결');
    feature.edges.forEach((edge, i) => {
      if (edge.from !== index && edge.to !== index) return;
      if (!feature.nodes[edge.from] || !feature.nodes[edge.to]) return;
      let label = edge.from === index ? '→ ' + feature.nodes[edge.to].label : '← ' + feature.nodes[edge.from].label;
      if (edge.label) label += ' · ' + edge.label;
      else if (edge.optional) label += ' · 조건부';
      navigation.append(jumpButton(label, 'edge', i));
    });
    if (navigation.childElementCount) {
      navigation.prepend(element('h3', '연결 살펴보기'));
      panel.append(navigation);
    }
  }
  function activate(event, focusGraph) {
    const control = event.target.closest('[data-node],[data-edge]');
    if (!control) return;
    const kind = control.hasAttribute('data-node') ? 'node' : 'edge';
    select(kind, Number(control.dataset[kind]), focusGraph);
  }
  canvas.addEventListener('click', event => activate(event, false));
  canvas.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-edge]')) {
      event.preventDefault();
      activate(event, false);
    }
  });
  panel.addEventListener('click', event => activate(event, true));
  scale.addEventListener('click', () => {
    const fit = canvas.classList.toggle('fit');
    scale.setAttribute('aria-pressed', String(fit));
    scale.textContent = fit ? '원래 크기' : '전체 보기';
  });
  function openFlow() {
    const index = Number(picker.value);
    feature = features[index];
    choice = undefined;
    canvas.replaceChildren(document.getElementById('graph-' + index).content.cloneNode(true));
    canvas.scrollTo(0, 0);
    if (feature.entry !== null) select('node', feature.entry, false);
    else panel.replaceChildren(element('p', '선택할 수 있는 단계가 없습니다.'));
  }
  picker.addEventListener('change', openFlow);
  openFlow();
})();
`;
