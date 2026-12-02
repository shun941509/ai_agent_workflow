const byId = id => document.getElementById(id);
const editor = byId("editor");
const confirmation = byId("confirm");
let definition;
let current;
let busy = false;
let serial = 0;
let timer;

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, { mode: "same-origin", credentials: "omit", redirect: "error", ...options });
  } catch {
    throw new Error("로컬 서버에 연결할 수 없습니다. 서버를 확인하고 다시 시도하세요.");
  }
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "요청을 처리할 수 없습니다.");
  return data;
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function setup(spec) {
  definition = spec;
  document.title = byId("name").textContent = spec.name;
  byId("columns").append(element("th", "번호"));
  for (const field of spec.fields) {
    byId("columns").append(element("th", field.label));
    byId("field").append(new Option(field.label, field.key));
    const label = element("label", field.label);
    if (field.required) {
      const star = element("small", "필수");
      star.setAttribute("aria-hidden", "true");
      label.append(star);
    }
    const input = document.createElement("input");
    input.type = field.kind;
    input.name = field.key;
    input.setAttribute("aria-label", field.label);
    input.required = field.required;
    if (field.kind === "number") { input.step = "any"; input.min = "-1000000000000"; input.max = "1000000000000"; }
    label.append(input);
    byId("inputs").append(label);
  }
  byId("columns").append(element("th", "관리"));
  for (const th of byId("columns").children) th.scope = "col";
  byId("add").disabled = false;
}

function openRecord(record = null) {
  current = record;
  byId("editor-title").textContent = record ? "레코드 편집" : "새 레코드";
  byId("error").textContent = "";
  byId("remove").hidden = !record;
  for (const field of definition.fields) {
    const input = byId("record-form").elements.namedItem(field.key);
    input.value = record?.values[field.key] ?? "";
    input.setCustomValidity("");
  }
  editor.showModal();
  byId("inputs").querySelector("input").focus();
}

function showRows(records) {
  const fragment = document.createDocumentFragment();
  for (const record of records) {
    const row = document.createElement("tr");
    row.append(element("td", String(record.id)));
    for (const field of definition.fields) row.append(element("td", record.values[field.key] ?? "—"));
    const edit = element("button", "편집");
    edit.type = "button";
    edit.dataset.id = record.id;
    edit.addEventListener("click", () => openRecord(record));
    const cell = document.createElement("td");
    cell.append(edit);
    row.append(cell);
    fragment.append(row);
  }
  byId("rows").replaceChildren(fragment);
}

async function refresh(focusId) {
  clearTimeout(timer);
  const ticket = ++serial;
  const term = byId("search").value.trim();
  if ([...term].length > 200) {
    const message = "검색어를 200자 이하로 입력하세요.";
    byId("search").setCustomValidity(message);
    byId("message").textContent = message;
    byId("rows").replaceChildren();
    byId("count").textContent = "";
    return;
  }
  byId("search").setCustomValidity("");
  byId("message").textContent = "불러오는 중…";
  try {
    const spec = definition || await request("/api/schema");
    if (ticket !== serial) return;
    if (!definition) setup(spec);
    const query = new URLSearchParams({ q: term, field: byId("field").value });
    const { records } = await request("/api/records?" + query);
    if (ticket !== serial) return;
    showRows(records);
    byId("count").textContent = records.length + "건";
    byId("message").textContent = records.length ? "" : "표시할 레코드가 없습니다.";
    if (focusId !== undefined) (document.querySelector('button[data-id="' + focusId + '"]') || byId("add")).focus();
  } catch (error) {
    if (ticket !== serial) return;
    byId("rows").replaceChildren();
    byId("count").textContent = "";
    byId("message").textContent = error.message + " 새로고침으로 다시 시도하세요.";
  }
}

function setBusy(value) {
  busy = value;
  for (const id of ["inputs", "save", "remove", "cancel", "keep", "destroy"]) byId(id).disabled = value;
}

async function commit(remove = false) {
  if (busy) return;
  const headers = {};
  if (current) headers["If-Match"] = '"' + current.revision + '"';
  let body;
  if (!remove) {
    const values = {};
    for (const field of definition.fields) {
      const input = byId("record-form").elements.namedItem(field.key);
      const value = input.value.trim();
      if (field.kind === "text" && [...value].length > 200) {
        input.setCustomValidity("200자 이하로 입력하세요.");
        input.reportValidity();
        return;
      }
      if (field.required && !value) {
        input.setCustomValidity("필수 항목입니다.");
        input.reportValidity();
        return;
      }
      values[field.key] = value === "" ? null : field.kind === "number" ? input.valueAsNumber : value;
    }
    headers["Content-Type"] = "application/json";
    body = JSON.stringify({ values });
  }
  setBusy(true);
  byId("error").textContent = "";
  try {
    const response = await request(current ? "/api/records/" + current.id : "/api/records", {
      method: remove ? "DELETE" : current ? "PUT" : "POST", headers, body
    });
    if (confirmation.open) confirmation.close();
    editor.close();
    await refresh(response?.record.id ?? 0);
  } catch (error) {
    if (confirmation.open) confirmation.close();
    byId("error").textContent = error.message;
  } finally {
    setBusy(false);
  }
}

byId("filters").addEventListener("submit", event => { event.preventDefault(); refresh(); });
byId("search").addEventListener("input", () => {
  byId("search").setCustomValidity("");
  clearTimeout(timer);
  timer = setTimeout(refresh, 180);
});
byId("field").addEventListener("change", () => refresh());
byId("reload").addEventListener("click", () => refresh());
byId("add").addEventListener("click", () => openRecord());
byId("cancel").addEventListener("click", () => editor.close());
byId("record-form").addEventListener("input", event => event.target.setCustomValidity(""));
byId("record-form").addEventListener("submit", event => { event.preventDefault(); commit(); });
byId("remove").addEventListener("click", () => {
  byId("confirm-text").textContent = current.id + "번 레코드를 삭제할까요?";
  confirmation.showModal();
});
byId("keep").addEventListener("click", () => confirmation.close());
byId("destroy").addEventListener("click", () => commit(true));
for (const dialog of [editor, confirmation]) dialog.addEventListener("cancel", event => { if (busy) event.preventDefault(); });
refresh();
