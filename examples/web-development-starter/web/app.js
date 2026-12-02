import { request } from "./api.js";
import { createEditor } from "./editor.js";

const statusNames = { todo: "할 일", doing: "진행 중", done: "완료" };
const priorityNames = { low: "낮음", normal: "보통", high: "높음" };
const rows = document.querySelector("#rows");
const rowTemplate = document.querySelector("#task-row");
const statusButtons = [...document.querySelectorAll(".status-board button")];
const search = document.querySelector("#search");
const priority = document.querySelector("#priority-filter");
const resultCount = document.querySelector("#result-count");
const message = document.querySelector("#list-message");
const messageText = document.querySelector("#list-message-text");
const listAction = document.querySelector("#list-action");
const notice = document.querySelector("#notice");
const add = document.querySelector("#add");
const tableRegion = document.querySelector(".table-scroll");
const formatter = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" });
let selectedStatus = "";
let activeLoad;
let needsTotals = true;
let debounce;

const openEditor = createEditor(async (id, text) => {
  notice.textContent = text;
  add.focus();
  if (await load(true) && document.activeElement === add && id) {
    document.querySelector(`button[data-id="${id}"]`)?.focus();
  }
});

function taskRow(task) {
  const row = rowTemplate.content.cloneNode(true);
  row.querySelector(".task-id").textContent = "#" + String(task.id).padStart(3, "0");
  const edit = row.querySelector(".task-title");
  edit.textContent = task.title;
  edit.dataset.id = String(task.id);
  edit.addEventListener("click", () => openEditor(task));
  row.querySelector(".excerpt").textContent = task.description;
  row.querySelector(".state-mark").classList.add(task.status);
  row.querySelector(".status b").textContent = statusNames[task.status];
  row.querySelector(".level").classList.add(task.priority);
  row.querySelector(".priority b").textContent = priorityNames[task.priority];
  const time = row.querySelector("time");
  const date = new Date(task.updated_at);
  time.dateTime = task.updated_at;
  time.textContent = formatter.format(date);
  time.title = date.toLocaleString("ko-KR");
  return row;
}

function updateTotals(tasks) {
  const totals = { "": tasks.length, todo: 0, doing: 0, done: 0 };
  for (const task of tasks) totals[task.status] += 1;
  for (const button of statusButtons) button.querySelector("strong").textContent = String(totals[button.dataset.status]);
}

function listMessage(text = "", actionLabel = "", callback = null) {
  message.hidden = !text;
  messageText.textContent = text;
  listAction.hidden = !actionLabel;
  listAction.textContent = actionLabel;
  listAction.onclick = callback;
}

function chooseStatus(status) {
  selectedStatus = status;
  for (const button of statusButtons) button.setAttribute("aria-pressed", String(button.dataset.status === status));
}

function clearFilters() {
  search.value = "";
  priority.value = "";
  chooseStatus("");
  search.focus();
  load();
}

async function load(refreshTotals = false) {
  clearTimeout(debounce);
  activeLoad?.abort();
  const controller = new AbortController();
  activeLoad = controller;
  needsTotals ||= refreshTotals;
  const query = new URLSearchParams();
  const term = search.value.trim();
  if (term) query.set("q", term);
  if (selectedStatus) query.set("status", selectedStatus);
  if (priority.value) query.set("priority", priority.value);
  rows.replaceChildren();
  resultCount.textContent = "";
  tableRegion.setAttribute("aria-busy", "true");
  listMessage("작업을 불러오는 중입니다.");
  try {
    if ([...term].length > 120) throw new Error("검색어를 120자 이하로 입력해 주세요.");
    const options = { signal: controller.signal };
    const [list, all] = await Promise.all([
      request("/api/tasks" + (query.size ? "?" + query : ""), options),
      query.size && needsTotals ? request("/api/tasks", options) : null
    ]);
    if (controller.signal.aborted) return false;
    if (!query.size || all) {
      updateTotals((all || list).tasks);
      needsTotals = false;
    }
    const fragment = document.createDocumentFragment();
    for (const task of list.tasks) fragment.append(taskRow(task));
    rows.replaceChildren(fragment);
    resultCount.textContent = list.tasks.length + "건";
    if (list.tasks.length) listMessage();
    else if (query.size) listMessage("조건에 맞는 작업이 없습니다.", "필터 초기화", clearFilters);
    else listMessage("등록된 작업이 없습니다.", "첫 작업 등록", () => openEditor());
    return true;
  } catch (failure) {
    if (controller.signal.aborted) return false;
    if ([...term].length > 120) listMessage(failure.message, "필터 초기화", clearFilters);
    else listMessage(failure.message, "다시 시도", () => load(true));
    return false;
  } finally {
    if (!controller.signal.aborted) tableRegion.setAttribute("aria-busy", "false");
  }
}

add.addEventListener("click", () => openEditor());
document.querySelector("#filters").addEventListener("submit", (event) => {
  event.preventDefault();
  load();
});
search.addEventListener("input", () => {
  activeLoad?.abort();
  clearTimeout(debounce);
  notice.textContent = "";
  debounce = setTimeout(load, 180);
});
priority.addEventListener("change", () => { notice.textContent = ""; load(); });
for (const button of statusButtons) {
  button.addEventListener("click", () => {
    notice.textContent = "";
    chooseStatus(button.dataset.status);
    load();
  });
}
document.querySelector("#refresh").addEventListener("click", () => { notice.textContent = ""; load(true); });
load();
