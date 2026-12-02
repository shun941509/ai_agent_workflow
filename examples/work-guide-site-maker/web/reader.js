const checklist = document.querySelector('#checklist');
if (checklist) {
  const inputs = [...checklist.querySelectorAll('input[type="checkbox"]')];
  const progress = document.querySelector('#progress');
  const status = document.querySelector('#check-status');
  let confirmed = new Set(inputs.filter(input => input.checked).map(input => input.value));
  let queue = Promise.resolve();
  let latest = 0;

  for (const input of inputs) input.addEventListener('change', () => {
    const number = ++latest;
    const change = {id: input.value, checked: input.checked};
    queue = queue.then(async () => {
      try {
        const response = await fetch('/api/checks', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(change),
        });
        if (!response.ok) throw Error('체크 상태를 저장하지 못했습니다.');
        confirmed = new Set((await response.json()).checked);
        status.textContent = '';
      } catch {
        status.textContent = '체크 상태를 저장하지 못했습니다. 다시 선택해 주세요.';
      }
      if (number === latest) {
        for (const item of inputs) item.checked = confirmed.has(item.value);
        progress.textContent = `${confirmed.size}/${inputs.length}`;
      }
    });
  });
}
