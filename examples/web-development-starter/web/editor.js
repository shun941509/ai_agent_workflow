import { request } from "./api.js";

// Editing and deletion share one native dialog and the same saved version.
export function createEditor(onChange) {
  const dialog = document.querySelector("#editor");
  const form = document.querySelector("#task-form");
  const title = form.elements.title;
  const description = form.elements.description;
  const fields = document.querySelector("#fields");
  const heading = document.querySelector("#editor-title");
  const error = document.querySelector("#form-error");
  const prompt = document.querySelector("#delete-prompt");
  const remove = document.querySelector("#remove");
  const cancel = document.querySelector("#cancel");
  const reload = document.querySelector("#reload-item");
  const save = document.querySelector("#save");
  let current = null;
  let deleting = false;
  let busy = false;

  function showFields() {
    deleting = false;
    fields.hidden = false;
    prompt.hidden = true;
    remove.hidden = !current;
    heading.textContent = current ? "작업 편집" : "새 작업";
    save.textContent = "저장";
    save.classList.remove("confirm-delete");
    save.disabled = false;
    error.textContent = "";
    reload.hidden = true;
    title.setCustomValidity("");
    description.setCustomValidity("");
  }

  function fill(task) {
    current = task;
    form.reset();
    showFields();
    if (task) {
      for (const name of ["title", "description", "status", "priority"]) form.elements[name].value = task[name];
    }
  }

  function setBusy(working) {
    busy = working;
    fields.disabled = working;
    for (const button of [remove, reload, cancel, save]) button.disabled = working;
  }

  function report(failure) {
    error.textContent = failure.message;
    if (failure.status === 412) {
      error.textContent += " 서버에 저장된 내용을 열면 현재 입력한 내용이 바뀝니다.";
      reload.hidden = false;
      save.disabled = true;
      reload.focus();
    }
    if (failure.status === 404) {
      error.textContent += " 창을 닫고 목록을 새로고침해 주세요.";
      reload.hidden = true;
      save.disabled = true;
    }
  }

  title.addEventListener("input", () => title.setCustomValidity(""));
  description.addEventListener("input", () => description.setCustomValidity(""));
  remove.addEventListener("click", () => {
    deleting = true;
    fields.hidden = true;
    remove.hidden = true;
    reload.hidden = true;
    error.textContent = "";
    heading.textContent = "작업 삭제";
    prompt.textContent = "‘" + current.title + "’ 작업을 삭제할까요? 삭제한 작업은 복구할 수 없습니다.";
    prompt.hidden = false;
    save.textContent = "삭제 확인";
    save.classList.add("confirm-delete");
    cancel.focus();
  });
  cancel.addEventListener("click", () => {
    if (deleting) {
      showFields();
      remove.focus();
    } else dialog.close();
  });
  dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
  reload.addEventListener("click", async () => {
    setBusy(true);
    try {
      const { task } = await request("/api/tasks/" + current.id);
      fill(task);
      setBusy(false);
      title.focus();
    } catch (failure) {
      setBusy(false);
      report(failure);
    }
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || save.disabled) return;
    const data = {
      title: title.value.trim(), description: description.value.trim(),
      status: form.elements.status.value, priority: form.elements.priority.value
    };
    if (!deleting) {
      title.setCustomValidity(!data.title || [...data.title].length > 120 ? "작업명을 1자 이상 120자 이하로 입력해 주세요." : "");
      description.setCustomValidity([...data.description].length > 2000 ? "설명을 2,000자 이하로 입력해 주세요." : "");
      if (!form.reportValidity()) return;
    }
    setBusy(true);
    const method = deleting ? "DELETE" : current ? "PUT" : "POST";
    save.textContent = deleting ? "삭제 중…" : "저장 중…";
    try {
      const result = await request(current ? "/api/tasks/" + current.id : "/api/tasks", {
        method, version: current?.updated_at, task: deleting ? undefined : data
      });
      setBusy(false);
      dialog.close();
      onChange(result?.task?.id, deleting ? "작업을 삭제했습니다." : "작업을 저장했습니다.");
    } catch (failure) {
      setBusy(false);
      save.textContent = deleting ? "삭제 확인" : "저장";
      report(failure);
    }
  });
  // Validation runs explicitly on save. The delete confirmation ignores draft fields.
  form.noValidate = true;
  return (task = null) => {
    fill(task);
    dialog.showModal();
    title.focus();
  };
}
