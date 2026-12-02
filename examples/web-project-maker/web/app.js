import { request } from "./api.js";
import { blankDesign, editedDesign, onEdit, readDesign, showDesign } from "./editor.js";

const $ = selector => document.querySelector(selector);
const list = $("#projects");
const dateFormat = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric" });
let current = null;
let busy = false;
let conflict = false;
let firstLoad = true;
let saved = "";
let timer;
let listRequest;

function dirty() {
  return JSON.stringify(readDesign()) !== saved;
}

function controls(message) {
  const changed = dirty();
  $("#controls").disabled = busy;
  $("#new").disabled = busy;
  for (const button of list.querySelectorAll("button")) button.disabled = busy;
  $("#save").disabled = busy || conflict || (!changed && Boolean(current));
  $("#download").disabled = busy || changed || !current || conflict;
  $("#delete").hidden = !current;
  $("#delete").disabled = busy || conflict;
  $("#reload").hidden = !conflict;
  $("#reload").disabled = busy;
  $("#download-note").textContent = changed || !current ? "설계를 저장하면 ZIP을 내려받을 수 있습니다." : "";
  $("#state").textContent = message || (changed ? "저장되지 않은 변경" : current ? "저장됨 · " + current.revision + "판" : "새 설계");
}

function selectDesign(project, focus = false) {
  current = project;
  conflict = false;
  $("#error").textContent = "";
  showDesign(project || blankDesign());
  saved = JSON.stringify(readDesign());
  for (const button of list.querySelectorAll("button")) {
    button.setAttribute("aria-current", String(Number(button.dataset.id) === project?.id));
  }
  controls();
  if (focus) $("#project-name").focus();
}

function report(error) {
  conflict = Boolean(current) && (error.status === 412 || error.status === 404);
  $("#error").textContent = error.message || "요청을 처리할 수 없습니다.";
}

async function action(message, work) {
  if (busy) return;
  busy = true;
  $("#error").textContent = "";
  controls(message);
  try { await work(); }
  catch (error) { report(error); }
  finally { busy = false; controls(); }
}

function confirmAction(title, message, accept) {
  const dialog = $("#confirm");
  $("#confirm-title").textContent = title;
  $("#confirm-message").textContent = message;
  $("#confirm-yes").textContent = accept;
  dialog.returnValue = "cancel";
  return new Promise(resolve => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "accept"), { once: true });
    dialog.showModal();
    dialog.querySelector('[value="cancel"]').focus();
  });
}

async function canSwitch() {
  return !dirty() || confirmAction("변경 내용 버리기", "저장되지 않은 변경 내용을 버리고 이동할까요?", "변경 버리기");
}

function listItem(project) {
  const item = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "project-choice";
  button.dataset.id = project.id;
  button.setAttribute("aria-label", project.name);
  button.setAttribute("aria-current", String(current?.id === project.id));
  button.disabled = busy;
  const name = document.createElement("strong");
  name.textContent = project.name;
  const meta = document.createElement("small");
  meta.textContent = "항목 " + project.fields.length + "개 · " + dateFormat.format(new Date(project.updated_at)) + " 수정";
  button.append(name, meta);
  button.addEventListener("click", async () => {
    if (busy || !(await canSwitch())) return;
    firstLoad = false;
    await action("설계를 여는 중", async () => {
      const result = await request("/api/projects/" + project.id);
      selectDesign(result.project);
    });
    if (!$("#error").textContent) $("#project-name").focus();
  });
  item.append(button);
  return item;
}

async function updateList() {
  clearTimeout(timer);
  listRequest?.abort();
  const controller = new AbortController();
  listRequest = controller;
  $("#list-retry").hidden = true;
  $("#list-note").textContent = "설계를 불러오는 중입니다.";
  list.setAttribute("aria-busy", "true");
  const q = $("#search").value.trim(), kind = $("#kind").value;
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (kind) params.set("kind", kind);
  try {
    const { projects } = await request("/api/projects?" + params.toString(), { signal: controller.signal });
    if (controller.signal.aborted) return;
    list.replaceChildren(...projects.map(listItem));
    $("#list-note").textContent = projects.length ? projects.length + "개 설계" : "표시할 설계가 없습니다.";
    if (firstLoad && !dirty() && !busy && !q && !kind) {
      firstLoad = false;
      selectDesign(projects.find(p => p.name === "비품 대장") || projects[0] || null);
    }
  } catch (error) {
    if (controller.signal.aborted) return;
    list.replaceChildren();
    $("#list-note").textContent = error.message;
    $("#list-retry").hidden = false;
  } finally {
    if (!controller.signal.aborted) list.setAttribute("aria-busy", "false");
  }
}

onEdit(() => {
  firstLoad = false;
  if (!conflict) $("#error").textContent = "";
  controls();
});
$("#search-form").addEventListener("submit", event => { event.preventDefault(); updateList(); });
$("#search").addEventListener("input", () => {
  listRequest?.abort();
  clearTimeout(timer);
  timer = setTimeout(updateList, 180);
});
$("#kind").addEventListener("change", updateList);
$("#list-retry").addEventListener("click", updateList);
$("#new").addEventListener("click", async () => {
  if (!(await canSwitch())) return;
  firstLoad = false;
  selectDesign(null, true);
});
$("#editor").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy || $("#save").disabled) return;
  const design = editedDesign();
  if (!design) return;
  await action("설계를 저장하는 중", async () => {
    const url = current ? "/api/projects/" + current.id : "/api/projects";
    const result = await request(url, { method: current ? "PUT" : "POST", body: design, revision: current?.revision });
    firstLoad = false;
    selectDesign(result.project);
    await updateList();
  });
  if (!$("#error").textContent && !$("#download").disabled) $("#download").focus();
});
$("#reload").addEventListener("click", async () => {
  if (!current || !(await canSwitch())) return;
  await action("저장된 설계를 여는 중", async () => {
    try { selectDesign((await request("/api/projects/" + current.id)).project); }
    catch (error) {
      if (error.status !== 404) throw error;
      selectDesign(null);
      $("#error").textContent = "다른 창에서 이 설계를 삭제했습니다. 새 설계를 작성할 수 있습니다.";
    }
    await updateList();
  });
});
$("#delete").addEventListener("click", async () => {
  if (!current || !(await confirmAction("설계 삭제", "‘" + current.name + "’ 설계를 삭제할까요? 이 작업은 되돌릴 수 없습니다.", "삭제 확인"))) return;
  await action("설계를 삭제하는 중", async () => {
    await request("/api/projects/" + current.id, { method: "DELETE", revision: current.revision });
    selectDesign(null);
    await updateList();
  });
  if (!current) $("#new").focus();
});
$("#download").addEventListener("click", async () => {
  if (!current || dirty()) return;
  await action("ZIP 준비 중", async () => {
    const data = await request("/api/projects/" + current.id + "/download.zip", { zip: true, revision: current.revision });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(data);
    link.download = "web-project-" + current.id + ".zip";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  });
  if (!$("#error").textContent) $("#state").textContent = "ZIP 다운로드 시작";
});
window.addEventListener("beforeunload", event => {
  if (!dirty()) return;
  event.preventDefault();
  event.returnValue = "";
});
selectDesign(null);
updateList();
