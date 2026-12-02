const byId = id => document.getElementById(id);
const form = byId('guide-form');
const source = byId('source-body');
const groups = {chapters: '단원', checks: '체크 항목', faq: 'FAQ'};
const links = [byId('preview-link'), byId('download-link')];
let draft;
let revision;
let busy = false;
let dirty = false;

async function request(path, data) {
  const response = await fetch(path, data === undefined ? {} : {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(data),
  });
  const body = await response.json();
  if (!response.ok) throw Error(body.error || '요청을 완료할 수 없습니다.');
  return body;
}

function reflect() {
  byId('guide-fields').disabled = busy || !draft;
  byId('source-fields').disabled = busy;
  byId('sample').disabled = busy;
  byId('save').disabled = busy || !draft;
  for (const link of links) link.setAttribute('aria-disabled', String(busy || dirty || !revision));
}

function note(message) {
  byId('status').textContent = message;
}

async function run(task) {
  if (busy) return;
  const error = byId('error');
  error.hidden = true;
  busy = true;
  reflect();
  try {
    await task();
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
    error.focus();
  } finally {
    busy = false;
    reflect();
  }
}

function changed() {
  dirty = true;
  note('저장할 변경 내용이 있습니다.');
  reflect();
}

function showReview(items) {
  byId('review').hidden = !items.length;
  byId('review-list').replaceChildren(...items.map(item => node('li', item)));
}

function node(tag, label) {
  const element = document.createElement(tag);
  if (label) element.textContent = label;
  return element;
}

function field(row, key, label, multiline = false) {
  const wrapper = node('label', label);
  const input = node(multiline ? 'textarea' : 'input');
  input.value = row[key];
  if (multiline) input.rows = 4;
  input.addEventListener('input', () => {
    row[key] = input.value;
    changed();
  });
  wrapper.append(input);
  return wrapper;
}

function renderRows(key, focusId) {
  const rows = draft[key];
  const list = byId(key);
  list.replaceChildren();
  let refocus;
  rows.forEach((row, index) => {
    const item = node('li');
    const heading = node('h4', row.title || row.text || `${groups[key]} ${index + 1}`);
    heading.tabIndex = -1;
    const header = node('header');
    header.className = 'section-head';
    const actions = node('section');
    actions.className = 'actions';
    actions.setAttribute('aria-label', `${groups[key]} ${index + 1} 편집 도구`);
    const controls = [];
    const action = (name, handler, disabled = false) => {
      const button = node('button', name);
      button.type = 'button';
      button.disabled = disabled;
      controls.push(button);
      button.addEventListener('click', handler);
      actions.append(button);
    };
    const reorder = difference => {
      const next = index + difference;
      [rows[index], rows[next]] = [rows[next], rows[index]];
      renderRows(key, row.id);
      changed();
    };
    if (key === 'chapters') {
      action('앞으로 이동', () => reorder(-1), index === 0);
      action('뒤로 이동', () => reorder(1), index === rows.length - 1);
    }
    action('삭제', () => {
      rows.splice(index, 1);
      renderRows(key, rows[Math.min(index, rows.length - 1)]?.id);
      if (!rows.length) form.querySelector(`[data-add="${key}"]`).focus();
      changed();
    }, key === 'chapters' && rows.length === 1);
    const mainField = key === 'checks' ? 'text' : 'title';
    const title = field(row, mainField, key === 'checks' ? '체크할 내용' : `${groups[key]} 제목`);
    function updateLabels() {
      heading.textContent = row[mainField].trim() || `${groups[key]} ${index + 1}`;
      for (const button of controls) button.setAttribute('aria-label', `${heading.textContent} ${button.textContent}`);
    }
    updateLabels();
    title.addEventListener('input', updateLabels);
    header.append(heading, actions);
    item.append(header, title);
    if (key !== 'checks') item.append(field(row, 'body', key === 'faq' ? 'FAQ 답변' : '단원 본문', true));
    list.append(item);
    if (row.id === focusId) refocus = heading;
  });
  refocus?.focus();
}

function load(guide) {
  draft = guide;
  for (const input of form.querySelectorAll('[data-field]')) input.value = guide[input.dataset.field] || '';
  for (const key of Object.keys(groups)) renderRows(key);
}

byId('sample').addEventListener('click', () => run(async () => {
  const {guide} = await request('/api/sample');
  load(guide);
  source.value = '';
  byId('source-file').value = '';
  showReview([]);
  changed();
  note('샘플을 불러왔습니다. 가이드 저장을 눌러 적용하세요.');
}));

byId('source-file').addEventListener('change', () => run(async () => {
  const file = byId('source-file').files[0];
  if (!file) return;
  if (file.size > 160000) throw Error('40,000자 이하의 Markdown 파일을 선택하세요.');
  let content;
  try {
    content = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer());
  } catch {
    throw Error('UTF-8로 저장한 Markdown 파일을 선택하세요.');
  }
  if (content.length > 40000) throw Error('40,000자 이하의 Markdown 파일을 선택하세요.');
  source.value = content;
  note('파일을 읽었습니다. 목차 초안 만들기를 눌러 단원을 구성하세요.');
}));

byId('source-form').addEventListener('submit', event => {
  event.preventDefault();
  void run(async () => {
    const {guide, review} = await request('/api/outline', {source: source.value});
    load(guide);
    showReview(review);
    changed();
    note('목차 초안을 만들었습니다. 내용을 확인하고 가이드를 저장하세요.');
  });
});

form.addEventListener('input', event => {
  const key = event.target.dataset.field;
  if (key) {
    draft[key] = event.target.value;
    changed();
  }
});

for (const button of form.querySelectorAll('[data-add]')) {
  button.addEventListener('click', () => {
    const key = button.dataset.add;
    const id = `i-${crypto.randomUUID()}`;
    const row = key === 'checks' ? {id, text: ''} : {id, title: '', body: ''};
    draft[key].push(row);
    renderRows(key, id);
    changed();
  });
}

form.addEventListener('submit', event => {
  event.preventDefault();
  void run(async () => {
    const saved = await request('/api/guide', {guide: draft, revision});
    revision = saved.revision;
    dirty = false;
    load(saved.guide);
    note('가이드를 저장했습니다. 미리보기와 완성 사이트 ZIP을 열 수 있습니다.');
  });
});

for (const link of links) link.addEventListener('click', event => {
  if (link.getAttribute('aria-disabled') === 'true') event.preventDefault();
});

void run(async () => {
  const saved = await request('/api/guide');
  revision = saved.revision;
  load(saved.guide);
  note('저장된 가이드를 열었습니다.');
});
