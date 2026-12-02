const kinds = { text: "텍스트", number: "숫자", date: "날짜" };
const fields = document.querySelector("#fields");
const projectName = document.querySelector("#project-name");
const previewFields = document.querySelector("#preview-fields");
const add = document.querySelector("#add-field");
const blankField = () => ({ label: "", kind: "text", required: true });
export const blankDesign = () => ({ name: "", fields: [blankField()] });

function fieldControl(caption, element, index, name) {
  const label = document.createElement("label");
  label.append(caption, element);
  element.dataset.field = name;
  element.setAttribute("aria-label", index + "번째 항목 " + caption);
  return label;
}

function fieldRow(field, index) {
  const row = document.createElement("li");
  row.className = "field-row";
  const name = document.createElement("input");
  name.type = "text";
  name.value = field.label;
  name.required = true;
  name.autocomplete = "off";
  const kind = document.createElement("select");
  for (const [value, label] of Object.entries(kinds)) kind.add(new Option(label, value));
  kind.value = field.kind;
  const required = document.createElement("input");
  required.type = "checkbox";
  required.checked = field.required;
  const check = fieldControl("필수", required, index, "required");
  check.className = "check";
  check.prepend(required);
  const remove = document.createElement("button");
  remove.className = "remove";
  remove.type = "button";
  remove.textContent = "제거";
  remove.setAttribute("aria-label", index + "번째 항목 제거");
  row.append(fieldControl("이름", name, index, "label"), fieldControl("형식", kind, index, "kind"), check, remove);
  return row;
}

export function readDesign() {
  return {
    name: projectName.value,
    fields: Array.from(fields.children, row => ({
      label: row.querySelector('[data-field="label"]').value,
      kind: row.querySelector("select").value,
      required: row.querySelector('[type="checkbox"]').checked
    }))
  };
}

function setFields(values) {
  fields.replaceChildren(...values.map((field, index) => fieldRow(field, index + 1)));
  for (const button of fields.querySelectorAll(".remove")) button.disabled = values.length === 1;
  add.disabled = values.length >= 8;
  document.querySelector("#count").textContent = values.length + " / 8";
}

export function updatePreview() {
  const draft = readDesign();
  document.querySelector("#preview-name").textContent = draft.name.trim() || "새 프로젝트";
  const controls = draft.fields.map((field, index) => {
    const label = document.createElement("label");
    label.textContent = (field.label.trim() || "항목 " + (index + 1)) + " ";
    const rule = document.createElement("small");
    rule.textContent = field.required ? "(필수)" : "(선택)";
    const input = document.createElement("input");
    input.type = field.kind;
    input.autocomplete = "off";
    input.required = field.required;
    if (field.kind === "number") input.step = "any";
    label.append(rule, input);
    return label;
  });
  previewFields.replaceChildren(...controls);
}

export function showDesign(project) {
  projectName.value = project.name;
  setFields(project.fields);
  projectName.setCustomValidity("");
  updatePreview();
}

export function editedDesign() {
  const draft = readDesign();
  draft.name = draft.name.trim();
  const controls = [...fields.querySelectorAll('[data-field="label"]')];
  const names = new Set();
  const printable = /^[^\p{Cc}\p{Cs}\p{Zl}\p{Zp}]+$/u;
  function check(input, message) {
    input.setCustomValidity(message);
    if (message) {
      input.focus();
      input.reportValidity();
      return false;
    }
    return true;
  }
  if (!check(projectName, !printable.test(draft.name) || [...draft.name].length > 60
    ? "프로젝트 이름을 한 줄, 1~60자로 입력해 주세요." : "")) return null;
  for (const [index, field] of draft.fields.entries()) {
    field.label = field.label.trim();
    const message = !printable.test(field.label) || [...field.label].length > 30
      ? "항목 이름을 한 줄, 1~30자로 입력해 주세요."
      : names.has(field.label) ? "각 항목에는 서로 다른 이름을 입력해 주세요." : "";
    if (!check(controls[index], message)) return null;
    names.add(field.label);
  }
  return draft;
}

export function onEdit(handler) {
  document.querySelector("#controls").addEventListener("input", event => {
    if (event.target.setCustomValidity) event.target.setCustomValidity("");
    updatePreview();
    handler();
  });
  add.addEventListener("click", () => {
    const values = readDesign().fields;
    if (values.length >= 8) return;
    setFields([...values, blankField()]);
    fields.lastElementChild.querySelector("input").focus();
    updatePreview();
    handler();
  });
  fields.addEventListener("click", event => {
    const button = event.target.closest(".remove");
    if (!button || fields.children.length <= 1) return;
    const index = Array.from(fields.children).indexOf(button.closest("li"));
    const values = readDesign().fields;
    values.splice(index, 1);
    setFields(values);
    fields.children[Math.min(index, values.length - 1)].querySelector("input").focus();
    updatePreview();
    handler();
  });
}
