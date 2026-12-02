import { request } from "./api.js";
import { createEditor, themes } from "./editor.js";

const byId = id => document.getElementById(id);
const brief = byId("brief");
const projectList = byId("projects");
const preview = byId("preview");
const stageButtons = [...document.querySelectorAll("[data-stage]")];
const snapshot = value => JSON.stringify(value);
const dateFormat = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric" });

let stage = "brief";
let project;
let plan;
let planSource = "";
let proposal = "";
let busy = false;
let conflict = false;
let listRequest;
let listTimer;
const editor = createEditor(() => {
  if (!conflict) byId("error").textContent = "";
  sync();
});

const source = () => brief.value.trim();
const dirty = () => source() !== (project?.brief ?? "") || snapshot(plan) !== snapshot(project?.plan);
const planReady = () => Boolean(plan) && planSource === source();
const siteReady = () => Boolean(project) && !dirty();
const url = id => "/api/projects/" + id;

function sync() {
  for (const button of stageButtons) {
    const target = button.dataset.stage;
    button.disabled = busy || (target === "plan" && !planReady()) || (target === "site" && !siteReady());
    if (target === stage) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  }
  for (const id of ["new", "sample", "brief", "analyze", "download", "delete", "plan-fields"]) byId(id).disabled = busy;
  for (const button of document.querySelectorAll("[data-go]")) button.disabled = busy;
  byId("save").disabled = busy || conflict || !planReady();
  byId("reload").hidden = !conflict;
  byId("reload").disabled = busy;
  for (const button of projectList.querySelectorAll("button")) {
    button.disabled = busy;
    if (Number(button.dataset.id) === project?.id) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
  byId("brief-count").textContent = [...brief.value].length.toLocaleString("ko-KR") + " / 4,000자";
}

function go(target) {
  if ((target === "plan" && !planReady()) || (target === "site" && !siteReady())) return;
  stage = target;
  for (const button of stageButtons) byId("stage-" + button.dataset.stage).hidden = button.dataset.stage !== stage;
  sync();
  const heading = byId(stage + "-heading");
  heading.focus();
  heading.scrollIntoView({ block: "nearest" });
}

function replaceProject(value) {
  project = value;
  brief.value = value?.brief ?? "";
  brief.setCustomValidity("");
  plan = value ? structuredClone(value.plan) : undefined;
  planSource = source();
  proposal = snapshot(plan);
  conflict = false;
  byId("error").textContent = "";
  editor.show(plan);
  preview.removeAttribute("src");
  if (project) loadPreview();
  go(project ? "site" : "brief");
}

function loadPreview() {
  if (siteReady()) preview.src = url(project.id) + "/preview?page=home";
}

function confirm(title, message, action) {
  const dialog = byId("confirm");
  byId("confirm-title").textContent = title;
  byId("confirm-message").textContent = message;
  byId("confirm-accept").textContent = action;
  dialog.returnValue = "cancel";
  return new Promise(resolve => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "accept"), { once: true });
    dialog.showModal();
  });
}

function discardEdits() {
  return !dirty() || confirm("변경 내용 버리기", "저장하지 않은 변경 내용이 있습니다. 변경 내용을 버리고 이동할까요?", "변경 버리기");
}

async function perform(loading, work) {
  if (busy) return;
  const errorText = byId("error");
  const status = byId("status");
  busy = true;
  errorText.textContent = "";
  status.textContent = loading;
  sync();
  try {
    status.textContent = await work() || "";
  } catch (error) {
    status.textContent = "";
    if (project && [404, 412].includes(error.status)) conflict = true;
    errorText.textContent = error.message || "요청을 처리하지 못했습니다.";
    errorText.focus();
  } finally {
    busy = false;
    sync();
  }
}

function projectOption(value) {
  const row = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "project-option";
  button.dataset.id = value.id;
  const title = document.createElement("strong");
  title.textContent = value.plan.title;
  const detail = document.createElement("small");
  detail.className = "hint";
  detail.textContent = themes[value.plan.theme] + " · " + dateFormat.format(new Date(value.updated_at)) + " 수정";
  button.setAttribute("aria-label", value.plan.title);
  button.append(title, detail);
  button.addEventListener("click", () => openProject(value.id));
  row.append(button);
  return row;
}

async function refreshProjects() {
  clearTimeout(listTimer);
  listRequest?.abort();
  const controller = new AbortController();
  listRequest = controller;
  projectList.setAttribute("aria-busy", "true");
  const note = byId("list-note");
  const retry = byId("retry-list");
  note.textContent = "프로젝트를 불러오는 중…";
  retry.hidden = true;
  try {
    const query = new URLSearchParams({ q: byId("search").value.trim(), theme: byId("theme-filter").value });
    const { projects } = await request("/api/projects?" + query, { signal: controller.signal });
    if (controller.signal.aborted) return;
    projectList.replaceChildren(...projects.map(projectOption));
    note.textContent = projects.length ? projects.length + "개 프로젝트" : "검색 조건에 맞는 프로젝트가 없습니다.";
    sync();
  } catch (error) {
    if (controller.signal.aborted) return;
    projectList.replaceChildren();
    note.textContent = error.message;
    retry.hidden = false;
  } finally {
    if (!controller.signal.aborted) projectList.removeAttribute("aria-busy");
  }
}

async function openProject(id) {
  if (!(await discardEdits())) return;
  await perform("저장한 프로젝트를 여는 중…", async () => {
    const result = await request(url(id));
    replaceProject(result.project);
  });
}

function startDownload(blob, id) {
  const link = document.createElement("a");
  const objectUrl = URL.createObjectURL(blob);
  link.href = objectUrl;
  link.download = "website-" + id + ".zip";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

byId("new").addEventListener("click", async () => {
  if (await discardEdits()) {
    byId("status").textContent = "";
    replaceProject();
    brief.focus();
  }
});
byId("sample").addEventListener("click", async () => {
  if (source() && !(await confirm("샘플로 바꾸기", "요구사항 입력 내용을 샘플로 바꿀까요?", "샘플 입력"))) return;
  await perform("샘플을 불러오는 중…", async () => {
    brief.value = (await request("/api/sample")).brief;
    brief.setCustomValidity("");
    return "샘플을 불러왔습니다.";
  });
  if (!byId("error").textContent) brief.focus();
});
brief.addEventListener("input", () => {
  brief.setCustomValidity("");
  byId("status").textContent = "";
  sync();
});
byId("brief-form").addEventListener("submit", async event => {
  event.preventDefault();
  const value = source();
  if (!value || [...value].length > 4000) {
    brief.setCustomValidity("웹사이트 요구사항을 1~4,000자로 입력해 주세요.");
    brief.reportValidity();
    return;
  }
  if (plan && snapshot(plan) !== proposal && !(await confirm(
    "구성안 다시 제안 받기", "현재 편집한 구성안은 새 제안으로 바뀝니다. 원문으로 다시 제안 받을까요?", "다시 제안 받기"
  ))) return;
  await perform("요구사항에서 구성안을 만드는 중…", async () => {
    plan = (await request("/api/analyze", { method: "POST", body: { brief: value } })).plan;
    planSource = value;
    proposal = snapshot(plan);
    editor.show(plan);
    go("plan");
    return "제안한 페이지와 콘텐츠를 확인해 주세요.";
  });
});
byId("plan-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy || conflict || !planReady()) return;
  try {
    editor.validate();
  } catch (error) {
    byId("error").textContent = error.message;
    return;
  }
  await perform("확인한 구성안으로 사이트를 만드는 중…", async () => {
    const result = await request(project ? url(project.id) : "/api/projects", {
      method: project ? "PUT" : "POST",
      revision: project?.revision,
      body: { brief: source(), plan }
    });
    replaceProject(result.project);
    refreshProjects();
    return "사이트를 만들었습니다. 페이지를 둘러보거나 ZIP을 내려받을 수 있습니다.";
  });
});
byId("download").addEventListener("click", () => perform("웹사이트 ZIP을 준비하는 중…", async () => {
  const id = project.id;
  const blob = await request(url(id) + "/download.zip", { zip: true, revision: project.revision });
  startDownload(blob, id);
  return "웹사이트 ZIP 다운로드를 시작했습니다.";
}));
byId("delete").addEventListener("click", async () => {
  if (!(await confirm("프로젝트 삭제", "‘" + project.plan.title + "’ 프로젝트를 삭제할까요?", "삭제 확인"))) return;
  await perform("프로젝트를 삭제하는 중…", async () => {
    await request(url(project.id), { method: "DELETE", revision: project.revision });
    replaceProject();
    refreshProjects();
    return "프로젝트를 삭제했습니다.";
  });
});
byId("reload").addEventListener("click", () => openProject(project.id));
byId("refresh").addEventListener("click", loadPreview);
for (const id of ["wide", "narrow"]) {
  byId(id).addEventListener("click", () => {
    byId("preview-area").dataset.size = id;
    byId("wide").setAttribute("aria-pressed", String(id === "wide"));
    byId("narrow").setAttribute("aria-pressed", String(id === "narrow"));
  });
}
byId("search").addEventListener("input", () => {
  clearTimeout(listTimer);
  listRequest?.abort();
  listTimer = setTimeout(refreshProjects, 200);
});
byId("filters").addEventListener("submit", event => { event.preventDefault(); refreshProjects(); });
byId("theme-filter").addEventListener("change", refreshProjects);
byId("retry-list").addEventListener("click", refreshProjects);
for (const button of stageButtons) button.addEventListener("click", () => go(button.dataset.stage));
for (const button of document.querySelectorAll("[data-go]")) button.addEventListener("click", () => go(button.dataset.go));
window.addEventListener("beforeunload", event => {
  if (!dirty()) return;
  event.preventDefault();
  event.returnValue = true;
});

sync();
refreshProjects();
