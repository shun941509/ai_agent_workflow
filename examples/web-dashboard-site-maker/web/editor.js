import { action, dataTable, element, feedback, readCSV, request } from "./dashboard.js";

const fieldNames = { date: "날짜 열", branch: "지점 열", status: "상태 열", amount: "금액 열" };
const widgetNames = { kpi: "지표 카드", line: "선 차트", bar: "막대 차트", table: "표" };
const sampleMapping = { date: "주문일", branch: "지점", status: "상태", amount: "금액" };

function selectedOptions(control, choices, selection) {
  control.replaceChildren(...choices.map(([label, value]) => new Option(label, value)));
  control.value = selection;
  if (control.selectedIndex < 0) control.selectedIndex = 0;
}

function savePayload(project) {
  const { name, text, mapping } = project.dataset;
  return { ...project, dataset: { name, text, mapping } };
}

export function bindEditor(app) {
  const editorStatus = document.querySelector("#editor-status");
  const title = document.querySelector("#project-title");
  const datasetInfo = document.querySelector("#dataset-info");
  const importInput = document.querySelector("#import-file");
  const mapForm = document.querySelector("#map-fields");
  const mapFields = document.querySelector("#column-fields");
  const sourcePreview = document.querySelector("#source-preview");
  const dataSample = document.querySelector("#data-sample");
  const saveButton = document.querySelector("#save-project");
  const setDefaults = document.querySelector("#set-defaults");
  const editForm = document.querySelector("#edit-widget");
  const widgetTitle = document.querySelector("#widget-title");
  const widgetAggregate = document.querySelector("#widget-aggregate");
  const widgetGroup = document.querySelector("#widget-group");
  const widgetExclude = document.querySelector("#widget-exclude");
  const dialog = document.querySelector("#export-dialog");
  const exportStatus = document.querySelector("#export-status");
  const download = document.querySelector("#download-zip");
  let dirty = false;
  let pending = null;
  let inputVersion = 0;
  let draftChanges = 0;
  let editingWidget = null;
  let draggedWidget = null;
  let droppedWidget = null;

  function notice(message, error) {
    feedback(editorStatus, message, error);
  }

  function edit(next) {
    dirty = true;
    draftChanges += 1;
    app.setData({ ...app.data, ...next });
  }

  function presentDataset(dataset, sampleRows = dataset.rows.slice(0, 5), suffix = "") {
    datasetInfo.textContent = dataset.name + " · " + (dataset.count ?? dataset.rows.length).toLocaleString("ko-KR") + "건" + suffix;
    sourcePreview.replaceChildren(dataTable("CSV 앞부분", dataset.columns, sampleRows));
    dataSample.hidden = false;
  }

  function applyDataset(dataset) {
    const filters = { ...app.data.filters };
    if (filters.branch && !dataset.rows.some(row => row[dataset.mapping.branch] === filters.branch)) filters.branch = "";
    edit({ dataset, filters });
    presentDataset(dataset);
    mapForm.hidden = true;
    pending = null;
    if (editingWidget) showWidget(editingWidget);
  }

  title.value = app.data.title;
  title.addEventListener("input", () => edit({ title: title.value }));
  presentDataset(app.data.dataset);

  document.querySelector("#load-sample").addEventListener("click", async event => {
    const button = event.currentTarget;
    const selectedVersion = ++inputVersion;
    button.disabled = true;
    try {
      const project = await request("/api/sample");
      if (selectedVersion !== inputVersion) return;
      importInput.value = "";
      applyDataset(project.dataset);
      notice("샘플 주문 6건을 불러왔습니다. 설계 저장으로 변경을 저장하세요.");
    } catch (error) {
      if (selectedVersion === inputVersion) notice(error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  importInput.addEventListener("change", async () => {
    const selectedVersion = ++inputVersion;
    pending = null;
    mapForm.hidden = true;
    if (!importInput.files.length) return;
    try {
      const file = await readCSV(importInput.files[0]);
      const sample = await request("/api/inspect", { text: file.text });
      if (selectedVersion !== inputVersion) return;
      pending = file;
      mapFields.replaceChildren();
      for (const [role, name] of Object.entries(fieldNames)) {
        const label = element("label", name, "field");
        const select = element("select");
        const current = app.data.dataset.mapping[role];
        const selected = sample.columns.includes(current) ? current : sampleMapping[role];
        select.name = role;
        select.setAttribute("aria-label", name);
        select.required = true;
        selectedOptions(select, [["열 선택", ""], ...sample.columns.map(column => [column, column])], selected);
        label.append(select);
        mapFields.append(label);
      }
      presentDataset({ ...sample, name: file.name }, sample.rows, " · 적용 대기");
      dataSample.open = true;
      mapForm.hidden = false;
      notice("열을 연결하고 이 데이터 적용을 누르세요.");
    } catch (error) {
      if (selectedVersion === inputVersion) {
        presentDataset(app.data.dataset);
        notice(error.message, true);
      }
    }
  });

  mapForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!pending) return;
    const selectedVersion = inputVersion;
    const button = mapForm.querySelector("button");
    button.disabled = true;
    try {
      const mapping = Object.fromEntries(new FormData(mapForm));
      const result = await request("/api/validate-data", { ...pending, mapping });
      if (selectedVersion !== inputVersion) return;
      applyDataset(result);
      notice("CSV를 적용했습니다. 설계 저장으로 변경을 저장하세요.");
    } catch (error) {
      if (selectedVersion === inputVersion) notice(error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  async function save() {
    saveButton.disabled = true;
    setDefaults.disabled = true;
    const savingVersion = draftChanges;
    try {
      const saved = await request("/api/project", savePayload(app.data));
      if (savingVersion === draftChanges) {
        app.setData(saved);
        title.value = saved.title;
        dirty = false;
        notice("설계를 저장했습니다. 미리보기와 ZIP에 이 판을 사용합니다.");
      } else {
        app.setData({ ...app.data, revision: saved.revision });
        notice("설계를 저장했습니다. 저장 중에 편집한 내용은 다시 저장하세요.");
      }
    } catch (error) {
      notice(error.message, true);
    } finally {
      saveButton.disabled = false;
      setDefaults.disabled = false;
    }
  }

  saveButton.addEventListener("click", save);
  setDefaults.addEventListener("click", () => {
    const filters = app.applyFilters();
    if (filters) {
      edit({ filters });
      save();
    }
  });

  function checkSaved(event) {
    if (!dirty) return true;
    event?.preventDefault();
    notice("먼저 설계 저장을 눌러 변경을 저장하세요.", true);
    saveButton.focus();
    return false;
  }

  document.querySelector("#preview-link").addEventListener("click", checkSaved);
  document.querySelector("#open-export").addEventListener("click", () => {
    if (!checkSaved()) return;
    const { name, rows, range } = app.data.dataset;
    document.querySelector("#export-data").textContent = name + " · " + rows.length.toLocaleString("ko-KR") +
      "행 · " + (range.length ? range.join(" ~ ") : "날짜 없음");
    feedback(exportStatus, "");
    dialog.showModal();
  });

  download.addEventListener("click", async () => {
    download.disabled = true;
    try {
      const response = await fetch("/api/export?revision=" + app.data.revision);
      if (!response.ok) throw new Error((await response.json()).error);
      const url = URL.createObjectURL(await response.blob());
      const link = element("a");
      link.href = url;
      link.download = "generated-dashboard-site.zip";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      dialog.close();
      notice("완성 사이트 ZIP을 내려받았습니다.");
    } catch (error) {
      feedback(exportStatus, error.message, true);
    } finally {
      download.disabled = false;
    }
  });

  function newWidget() {
    const type = document.querySelector("#widget-type").value;
    if (app.data.widgets.length >= 16) {
      notice("화면 요소는 최대 16개까지 만들 수 있습니다.", true);
      return;
    }
    const widget = {
      id: crypto.randomUUID(), type, title: widgetNames[type], group: type === "line" ? "date" : "status",
      aggregate: "count", exclude: "", size: type === "table" ? 2 : 1, height: 1,
    };
    edit({ widgets: [...app.data.widgets, widget] });
    showWidget(widget.id, true);
  }

  function showWidget(id, focus = false) {
    const widget = app.data.widgets.find(item => item.id === id);
    if (!widget) return;
    editingWidget = id;
    document.querySelector("#widget-being-edited").textContent = widgetNames[widget.type] + " 편집";
    widgetTitle.value = widget.title;
    widgetAggregate.value = widget.aggregate;
    const columnChoices = Object.keys(fieldNames).filter(key => key !== "amount")
      .map(key => [app.data.dataset.mapping[key], key]);
    selectedOptions(widgetGroup, columnChoices, widget.group);
    const status = app.data.dataset.mapping.status;
    const values = [...new Set(app.data.dataset.rows.map(row => row[status]))];
    if (widget.exclude && !values.includes(widget.exclude)) values.push(widget.exclude);
    selectedOptions(widgetExclude, [["제외 없음", ""], ...values.map(value => [value, value])], widget.exclude);
    document.querySelector("#widget-mapping").hidden = widget.type === "table";
    document.querySelector("#widget-group-field").hidden = widget.type === "kpi";
    editForm.hidden = false;
    if (focus) widgetTitle.focus();
  }

  function changeWidget(id, changes, focusSelector) {
    edit({ widgets: app.data.widgets.map(widget => widget.id === id ? { ...widget, ...changes } : widget) });
    if (focusSelector) app.grid.querySelector('[data-widget="' + id + '"] ' + focusSelector)?.focus();
  }

  function reorderWidget(id, index, focusSelector) {
    const widgets = [...app.data.widgets];
    const current = widgets.findIndex(widget => widget.id === id);
    if (current < 0 || index < 0 || index >= widgets.length || index === current) return;
    const [widget] = widgets.splice(current, 1);
    widgets.splice(index, 0, widget);
    edit({ widgets });
    notice(widget.title + " 위치를 바꿨습니다.");
    if (focusSelector) {
      const card = app.grid.querySelector('[data-widget="' + id + '"]');
      const control = card.querySelector(focusSelector);
      (control.disabled ? card.querySelector(".widget-edit") : control).focus();
    }
  }

  document.querySelector("#add-widget").addEventListener("click", newWidget);
  editForm.addEventListener("submit", event => {
    event.preventDefault();
    if (!editingWidget) return;
    const title = widgetTitle.value.trim();
    if (!title) {
      notice("화면 요소 제목을 입력하세요.", true);
      widgetTitle.focus();
      return;
    }
    changeWidget(editingWidget, {
      title, aggregate: widgetAggregate.value, group: widgetGroup.value, exclude: widgetExclude.value,
    });
    notice("화면 요소 설정을 적용했습니다. 설계 저장으로 변경을 저장하세요.");
  });

  document.querySelector("#delete-widget").addEventListener("click", () => {
    if (!editingWidget) return;
    if (app.data.widgets.length === 1) {
      notice("화면 요소를 한 개 이상 남겨 주세요.", true);
      return;
    }
    edit({ widgets: app.data.widgets.filter(widget => widget.id !== editingWidget) });
    editingWidget = null;
    editForm.hidden = true;
    document.querySelector("#add-widget").focus();
  });

  function controls(widget) {
    const group = element("section", undefined, "widget-tools");
    const index = app.data.widgets.findIndex(item => item.id === widget.id);
    const button = (label, description, run, className) => {
      const control = action(label, run, className);
      control.setAttribute("aria-label", widget.title + " " + description);
      group.append(control);
      return control;
    };
    button("편집", "편집", () => showWidget(widget.id, true), "widget-edit");
    const previous = button("앞으로", "앞으로 이동", () => reorderWidget(widget.id, index - 1, ".forward"), "forward");
    const next = button("뒤로", "뒤로 이동", () => reorderWidget(widget.id, index + 1, ".backward"), "backward");
    previous.disabled = index === 0;
    next.disabled = index === app.data.widgets.length - 1;
    const drag = button("끌기", "끌어서 이동", () => notice("마우스로 끌거나, 앞으로·뒤로 버튼으로 순서를 변경하세요."), "drag-handle");
    drag.draggable = true;
    drag.addEventListener("dragstart", event => {
      draggedWidget = widget.id;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", widget.id);
    });
    drag.addEventListener("dragend", clearDrag);
    button("너비", "너비 변경", () => changeWidget(widget.id, { size: 3 - widget.size }, ".width-toggle"), "width-toggle");
    button("높이", "높이 변경", () => changeWidget(widget.id, { height: 3 - widget.height }, ".height-toggle"), "height-toggle");
    const resize = button("크기", "끌어서 크기 조절", () => notice("마우스로 끌거나, 너비·높이 버튼으로 크기를 변경하세요."), "resize-handle");
    let startPoint;
    resize.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      startPoint = [event.clientX, event.clientY];
      resize.setPointerCapture(event.pointerId);
    });
    resize.addEventListener("pointercancel", () => { startPoint = null; });
    resize.addEventListener("pointerup", event => {
      if (!startPoint) return;
      const horizontal = event.clientX - startPoint[0];
      const vertical = event.clientY - startPoint[1];
      startPoint = null;
      const changes = {};
      if (Math.abs(horizontal) > 28) changes.size = horizontal > 0 ? 2 : 1;
      if (Math.abs(vertical) > 28) changes.height = vertical > 0 ? 2 : 1;
      if (Object.keys(changes).length) changeWidget(widget.id, changes, ".resize-handle");
    });
    return group;
  }

  function clearDrag() {
    if (droppedWidget) droppedWidget.removeAttribute("data-drop-target");
    droppedWidget = null;
    draggedWidget = null;
  }

  app.grid.addEventListener("dragover", event => {
    const card = event.target.closest(".widget");
    if (!draggedWidget || !card || card.dataset.widget === draggedWidget) return;
    event.preventDefault();
    if (droppedWidget && droppedWidget !== card) droppedWidget.removeAttribute("data-drop-target");
    droppedWidget = card;
    card.dataset.dropTarget = "true";
    event.dataTransfer.dropEffect = "move";
  });

  app.grid.addEventListener("drop", event => {
    const card = event.target.closest(".widget");
    if (!draggedWidget || !card) return;
    event.preventDefault();
    const target = app.data.widgets.findIndex(widget => widget.id === card.dataset.widget);
    const moved = draggedWidget;
    clearDrag();
    reorderWidget(moved, target, ".drag-handle");
  });
  app.setControls(controls);
}
