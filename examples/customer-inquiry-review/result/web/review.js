const element = (id) => document.getElementById(id);
const labels = { pending: '검토 대기', confirmed: '확정', deferred: '보류' };
const buttons = ['approve', 'correct', 'defer'];
const work = { inquiries: [], selected: null, saving: false };
const queue = element('inquiries');
const category = element('category');
const feedback = element('feedback');

function create(tag, content, className) {
  const node = document.createElement(tag);
  node.textContent = content;
  if (className) node.className = className;
  return node;
}

function selected() {
  return work.inquiries.find((item) => item.id === work.selected);
}

function setFeedback(message, error = false) {
  feedback.textContent = message;
  feedback.dataset.error = String(error);
}

function showInbox() {
  const counts = { pending: 0, confirmed: 0, deferred: 0 };
  const rows = document.createDocumentFragment();
  for (const inquiry of work.inquiries) {
    counts[inquiry.state]++;
    const row = create('li', '');
    const button = create('button', '', 'queue-item');
    button.type = 'button';
    button.dataset.id = inquiry.id;
    button.setAttribute('aria-pressed', String(inquiry.id === work.selected));
    const meta = create('span', '', 'queue-meta');
    const status = create('span', labels[inquiry.state], 'state');
    status.dataset.state = inquiry.state;
    meta.append(create('strong', inquiry.id, 'queue-id'), status);
    button.append(meta, create('span', inquiry.text, 'queue-text'));
    row.append(button);
    rows.append(row);
  }
  queue.replaceChildren(rows);
  for (const [state, count] of Object.entries(counts)) element(`${state}-count`).textContent = count;
}

function showDecisionControls(inquiry) {
  category.disabled = work.saving;
  element('approve').disabled = work.saving || inquiry.suggestions.length !== 1;
  element('correct').disabled = work.saving || category.value === '';
  element('defer').disabled = work.saving || inquiry.state === 'deferred';
}

function showInquiry() {
  const inquiry = selected();
  if (!inquiry) return;
  element('inquiry-title').textContent = inquiry.id;
  const state = element('current-state');
  state.dataset.state = inquiry.state;
  state.textContent = inquiry.category ? `${labels[inquiry.state]} · ${inquiry.category}` : labels[inquiry.state];
  element('source-text').textContent = inquiry.text;
  const proposals = inquiry.suggestions;
  const messages = ['맞는 분류가 제안되지 않았습니다. 분류를 직접 고르거나 보류하세요.',
    '원문에서 아래 분류와 관련된 문구를 찾았습니다.',
    '두 가지 이상의 분류가 제안되었습니다. 문의의 주된 목적을 보고 하나를 고르세요.'];
  element('proposal-note').textContent = messages[Math.min(proposals.length, 2)];
  const rows = proposals.map((proposal) => {
    const row = create('li', '', 'proposal');
    row.append(create('strong', proposal.category), create('q', proposal.evidence));
    return row;
  });
  element('proposals').replaceChildren(...rows);
  category.value = inquiry.category || '';
  showDecisionControls(inquiry);
}

async function readInbox() {
  const response = await fetch('/api/review');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  work.inquiries = data.inquiries;
  work.selected = data.inquiries.some((item) => item.id === work.selected) ? work.selected : data.inquiries[0]?.id;
  const placeholder = create('option', '분류 선택');
  placeholder.value = '';
  const options = data.categories.map((value) => {
    const option = create('option', value);
    option.value = value;
    return option;
  });
  category.replaceChildren(placeholder, ...options);
  showInbox();
  showInquiry();
  element('workspace').hidden = false;
}

async function save(action) {
  const inquiry = selected();
  if (work.saving || !inquiry) return;
  work.saving = true;
  showDecisionControls(inquiry);
  setFeedback('저장 중입니다.');
  try {
    const response = await fetch('/api/decisions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: inquiry.id, revision: inquiry.revision, action, category: category.value || null }),
    });
    const result = await response.json();
    if (response.status === 409) await readInbox();
    if (!response.ok) throw new Error(result.error);
    Object.assign(inquiry, result);
    showInbox();
    if (work.selected === inquiry.id) {
      showInquiry();
      setFeedback(result.category ? `${result.category} 분류를 확정했습니다.` : '이 문의를 보류했습니다.');
    }
  } catch (error) {
    if (work.selected === inquiry.id) setFeedback(error.message || '검토 결과를 저장할 수 없습니다.', true);
  } finally {
    work.saving = false;
    if (selected()) showDecisionControls(selected());
    if (work.selected === inquiry.id) {
      const control = element(action);
      if (!control.disabled) control.focus();
      else category.focus();
    }
  }
}

queue.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-id]');
  if (!button || button.dataset.id === work.selected) return;
  work.selected = button.dataset.id;
  queue.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  showInquiry();
  setFeedback('');
});

category.addEventListener('change', () => showDecisionControls(selected()));
for (const id of buttons) element(id).addEventListener('click', () => void save(id));
readInbox().catch((error) => {
  const notice = element('load-error');
  notice.textContent = error.message || '검토 목록을 열 수 없습니다.';
  notice.hidden = false;
});
