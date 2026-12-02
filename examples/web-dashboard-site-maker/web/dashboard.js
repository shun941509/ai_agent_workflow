const number = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 });
const emptyFilters = { from: "", to: "", branch: "" };
const pageSize = 25;

export function selectRows(dataset, filters) {
  const { date, branch } = dataset.mapping;
  return dataset.rows.filter(row =>
    (!filters.from || row[date] >= filters.from) &&
    (!filters.to || row[date] <= filters.to) &&
    (!filters.branch || row[branch] === filters.branch));
}

function totals(rows, aggregate, column) {
  if (aggregate === "count") return rows.length;
  const cents = rows.reduce((sum, row) => sum + Math.round(row[column] * 100), 0);
  return aggregate === "average" && rows.length ? cents / rows.length / 100 : cents / 100;
}

export function widgetData(widget, rows, mapping) {
  const matching = widget.exclude ? rows.filter(row => row[mapping.status] !== widget.exclude) : rows;
  if (widget.type === "kpi") return totals(matching, widget.aggregate, mapping.amount);
  if (widget.type === "table") return rows;
  const grouped = new Map();
  const groupColumn = mapping[widget.group];
  for (const row of matching) {
    const group = row[groupColumn];
    if (!grouped.has(group)) grouped.set(group, []);
    grouped.get(group).push(row);
  }
  return [...grouped].sort(([a], [b]) => a.localeCompare(b, "ko")).map(([label, groupRows]) => ({
    label, value: totals(groupRows, widget.aggregate, mapping.amount),
  }));
}

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function action(label, activate, className) {
  const button = element("button", label, className);
  button.type = "button";
  button.addEventListener("click", activate);
  return button;
}

export function feedback(node, message, error = false) {
  node.textContent = message;
  node.dataset.error = String(error);
}

export async function request(path, body) {
  const options = body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "요청을 처리할 수 없습니다.");
  return data;
}

export async function readCSV(file) {
  if (!file || file.size > 2 * 1024 * 1024) throw new Error("2MB 이하의 UTF-8 CSV를 선택하세요.");
  try {
    return { name: file.name, text: new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()) };
  } catch {
    throw new Error("UTF-8 인코딩으로 저장한 CSV를 선택하세요.");
  }
}

export function dataTable(title, columns, rows, format = (_, value) => value) {
  const area = element("section", undefined, "table-scroll");
  area.tabIndex = 0;
  area.setAttribute("aria-label", title + " 스크롤 영역");
  const table = element("table");
  const caption = element("caption", title, "visually-hidden");
  const labels = table.createTHead().insertRow();
  for (const label of columns) {
    const header = element("th", label);
    header.scope = "col";
    labels.append(header);
  }
  const content = table.createTBody();
  table.prepend(caption);
  area.append(table);
  let index = 0;
  const navigation = element("nav", undefined, "data-control");
  navigation.setAttribute("aria-label", title + " 페이지");
  const previous = action("이전", () => { index -= pageSize; showPage(); });
  const next = action("다음", () => { index += pageSize; showPage(); });
  const position = element("p");
  navigation.append(previous, position, next);

  function showPage() {
    content.replaceChildren();
    for (const row of rows.slice(index, index + pageSize)) {
      const tr = content.insertRow();
      for (const label of columns) tr.insertCell().textContent = format(label, row[label]);
    }
    if (!rows.length) {
      const cell = content.insertRow().insertCell();
      cell.colSpan = columns.length;
      cell.textContent = "표시할 데이터가 없습니다.";
    }
    previous.disabled = index === 0;
    next.disabled = index + pageSize >= rows.length;
    position.textContent = (index + 1) + "–" + Math.min(index + pageSize, rows.length) + " / " + number.format(rows.length);
  }

  showPage();
  if (rows.length > pageSize) area.append(navigation);
  return area;
}

function metricText(value, aggregate) {
  return number.format(value) + (aggregate === "count" ? "건" : "원");
}

function drawChart(series, kind) {
  const canvas = element("canvas");
  canvas.width = 850;
  canvas.height = 290;
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const palette = getComputedStyle(document.documentElement);
  const plot = { left: 98, right: 830, top: 18, bottom: 242 };
  const width = plot.right - plot.left;
  const high = Math.max(0, ...series.map(point => point.value));
  const low = Math.min(0, ...series.map(point => point.value));
  const range = high - low || 1;
  const y = value => plot.bottom - ((value - low) / range) * (plot.bottom - plot.top);
  const step = width / series.length;
  const x = index => plot.left + (index + 0.5) * step;
  ctx.font = '20px "Segoe UI", "Malgun Gothic", sans-serif';
  ctx.textBaseline = "middle";
  ctx.strokeStyle = palette.getPropertyValue("--color-divider").trim();
  ctx.fillStyle = palette.getPropertyValue("--color-muted").trim();
  ctx.textAlign = "right";
  for (let part = 0; part <= 4; part++) {
    const amount = low + (range * part) / 4;
    ctx.beginPath();
    ctx.moveTo(plot.left, y(amount));
    ctx.lineTo(plot.right, y(amount));
    ctx.stroke();
    ctx.fillText(new Intl.NumberFormat("ko-KR", { notation: "compact", maximumFractionDigits: 1 }).format(amount), plot.left - 12, y(amount));
  }
  ctx.textAlign = "center";
  const labelInterval = Math.max(1, Math.ceil(series.length / 6));
  series.forEach(({ label }, index) => {
    if (index % labelInterval === 0) ctx.fillText(label.slice(0, 12), x(index), plot.bottom + 25, 115);
  });
  const color = palette.getPropertyValue("--color-chart").trim();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  if (kind === "bar") {
    const barWidth = Math.min(86, step * 0.56);
    series.forEach(({ value }, index) => {
      ctx.fillRect(x(index) - barWidth / 2, Math.min(y(value), y(0)), barWidth, Math.abs(y(value) - y(0)));
    });
  } else {
    ctx.beginPath();
    series.forEach(({ value }, index) => {
      if (index === 0) ctx.moveTo(x(index), y(value));
      else ctx.lineTo(x(index), y(value));
    });
    ctx.stroke();
    if (series.length <= 80) {
      series.forEach(({ value }, index) => {
        ctx.beginPath();
        ctx.arc(x(index), y(value), 4.6, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
  return canvas;
}

function widgetCard(widget, rows, dataset, controls) {
  const chart = widget.type === "line" || widget.type === "bar";
  const card = element(chart ? "figure" : "article", undefined, "widget");
  card.setAttribute("aria-label", widget.title);
  card.dataset.widget = widget.id;
  card.dataset.size = widget.size;
  card.dataset.height = widget.height;
  card.dataset.kind = widget.type;
  const heading = element("header", undefined, "widget-heading");
  heading.append(element("h2", widget.title));
  if (controls) heading.append(controls(widget));
  card.append(heading);
  const values = widgetData(widget, rows, dataset.mapping);
  if (widget.type === "kpi") {
    card.append(element("p", metricText(values, widget.aggregate), "metric-value"));
    if (widget.exclude) card.append(element("p", "상태: " + widget.exclude + " 제외", "metric-note"));
  } else if (widget.type === "table") {
    card.append(dataTable(widget.title, dataset.columns, values, (column, value) =>
      column === dataset.mapping.amount ? number.format(value) : value));
  } else if (!values.length) {
    card.append(element("p", "표시할 데이터가 없습니다.", "secondary"));
  } else {
    card.append(drawChart(values, widget.type));
    const details = element("details", undefined, "chart-details");
    const valueLabel = widget.aggregate === "count" ? "건수" : "금액";
    const groupLabel = dataset.mapping[widget.group];
    const columns = [groupLabel, valueLabel === groupLabel ? valueLabel + " 집계" : valueLabel];
    const entries = values.map(({ label, value }) => ({ [columns[0]]: label, [columns[1]]: metricText(value, widget.aggregate) }));
    details.append(element("summary", "차트 데이터 보기"),
      dataTable(widget.title + " 데이터", columns, entries));
    card.append(details);
  }
  return card;
}

function refillBranches(select, dataset) {
  const branches = [...new Set(dataset.rows.map(row => row[dataset.mapping.branch]))].sort((a, b) => a.localeCompare(b, "ko"));
  select.replaceChildren(new Option("전체 지점", ""), ...branches.map(branch => new Option(branch, branch)));
  return branches;
}

function createApp(project, mode) {
  const grid = document.querySelector("#widget-grid");
  const title = document.querySelector("#report-title");
  const source = document.querySelector("#report-source");
  const dashboardStatus = document.querySelector("#report-status");
  const filterStatus = document.querySelector("#filter-status");
  const filterForm = document.querySelector("#filter-form");
  const from = document.querySelector("#start-date");
  const to = document.querySelector("#end-date");
  const branch = document.querySelector("#branch");
  let data = project;
  let filters = { ...project.filters };
  let controls;

  function render() {
    title.textContent = data.title || "대시보드";
    const period = data.dataset.range.join(" ~ ");
    source.textContent = data.dataset.name + " · " + number.format(data.dataset.rows.length) + "건" + (period ? " · " + period : "");
    const rows = selectRows(data.dataset, filters);
    grid.replaceChildren(...data.widgets.map(widget => widgetCard(widget, rows, data.dataset, controls)));
    feedback(filterStatus, "필터 결과 " + number.format(rows.length) + "건");
  }

  function showFilters() {
    const branches = refillBranches(branch, data.dataset);
    if (filters.branch && !branches.includes(filters.branch)) filters.branch = "";
    from.value = filters.from;
    to.value = filters.to;
    branch.value = filters.branch;
  }

  function applyFilters() {
    const candidate = { from: from.value, to: to.value, branch: branch.value };
    if (candidate.from && candidate.to && candidate.from > candidate.to) {
      feedback(filterStatus, "시작일은 종료일보다 늦을 수 없습니다.", true);
      from.focus();
      return null;
    }
    filters = candidate;
    render();
    return { ...filters };
  }

  filterForm.addEventListener("submit", event => {
    event.preventDefault();
    applyFilters();
  });
  document.querySelector("#reset-filters").addEventListener("click", () => {
    filters = { ...emptyFilters, ...data.filters };
    showFilters();
    render();
  });

  showFilters();
  render();
  if (mode !== "maker") document.title = project.title;
  return {
    grid, applyFilters, render,
    get data() { return data; },
    setData(next) {
      if (data.dataset !== next.dataset) {
        data = next;
        showFilters();
      } else {
        data = next;
      }
      render();
    },
    setControls(next) { controls = next; render(); },
    showStatus(message, error) { feedback(dashboardStatus, message, error); },
  };
}

function bindViewer(app) {
  const form = document.querySelector("#replace-form");
  const field = document.querySelector("#replace-file");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      const data = await request("/api/replace", await readCSV(field.files[0]));
      app.setData(data);
      form.reset();
      app.showStatus("CSV를 교체했습니다.");
    } catch (error) {
      app.showStatus(error.message, true);
    } finally {
      button.disabled = false;
    }
  });
}

async function start() {
  const mode = document.body.dataset.mode;
  try {
    const project = await request("/api/project");
    for (const node of document.querySelectorAll("[data-" + mode + "]")) node.hidden = false;
    const app = createApp(project, mode);
    if (mode === "viewer") bindViewer(app);
    if (mode === "maker") {
      const { bindEditor } = await import("./editor.js");
      bindEditor(app);
    }
  } catch (error) {
    feedback(document.querySelector("#report-status"), "대시보드를 열 수 없습니다. " + error.message, true);
  }
}

if (typeof document !== "undefined") start();
