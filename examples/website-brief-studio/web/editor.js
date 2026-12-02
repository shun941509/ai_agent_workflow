const pageNames = { home: "홈", about: "소개", services: "프로그램", schedule: "일정", faq: "FAQ", contact: "문의" };
export const themes = { calm: "차분한", warm: "따뜻한", contrast: "선명한" };
const element = id => document.getElementById(id);
const selector = element("page-selector");
const editor = element("page-editor");
const title = element("site-title");
const summary = element("site-summary");
const theme = element("theme-style");
const search = element("site-search");
const inquiries = element("site-inquiries");
const length = text => [...text.trim()].length;

function node(tag, props = {}) {
  return Object.assign(document.createElement(tag), props);
}

export function createEditor(changed) {
  let plan;
  let selected = "home";
  let excluded = new Map();
  const page = slug => plan.pages.find(entry => entry.slug === slug);

  function paintReview() {
    const review = element("review");
    review.hidden = !plan.review.length;
    element("review-items").replaceChildren(...plan.review.map(text => node("li", { textContent: text })));
  }

  function paintFeatureState() {
    inquiries.disabled = !page("contact");
    inquiries.checked = plan.features.inquiries;
    element("inquiry-note").textContent = !page("contact") ? "문의 페이지를 추가하면 문의 접수를 사용할 수 있습니다." : "";
  }

  function paintSelectors() {
    const options = Object.entries(pageNames).map(([slug, name]) => {
      const option = node("section", { className: "page-option" });
      const enabled = Boolean(page(slug));
      option.dataset.selected = String(selected === slug && enabled);
      const edit = node("button", { type: "button", textContent: name, disabled: !enabled });
      edit.id = "edit-page-" + slug;
      edit.setAttribute("aria-label", name + " 페이지 편집");
      edit.setAttribute("aria-pressed", option.dataset.selected);
      edit.addEventListener("click", () => {
        selected = slug;
        paintSelectors();
        paintPage();
        editor.querySelector("input").focus();
      });
      if (slug !== "home") {
        const label = node("label", { className: "page-switch" });
        const toggle = node("input", { type: "checkbox", id: "use-page-" + slug, checked: enabled });
        toggle.setAttribute("aria-label", name + " 페이지 사용");
        toggle.addEventListener("change", () => {
          setEnabled(slug, toggle.checked);
          element(toggle.id).focus();
        });
        label.append(toggle);
        option.append(label);
      }
      option.append(edit);
      return option;
    });
    selector.replaceChildren(...options);
  }

  function setEnabled(slug, enabled) {
    if (enabled) {
      plan.pages.push(excluded.get(slug) ?? { slug, title: pageNames[slug], body: "", items: [] });
      excluded.delete(slug);
      selected = slug;
    } else {
      excluded.set(slug, page(slug));
      plan.pages = plan.pages.filter(entry => entry.slug !== slug);
      if (selected === slug) selected = "home";
      if (slug === "contact") plan.features.inquiries = false;
    }
    paintSelectors();
    paintPage();
    paintFeatureState();
    changed();
  }

  function field(parent, id, label, source, key, rows = 0) {
    const caption = node("label", { htmlFor: id, textContent: label });
    const input = rows ? node("textarea", { id, rows }) : node("input", { id, type: "text", required: true });
    input.value = source[key];
    input.addEventListener("input", () => {
      source[key] = input.value;
      changed();
    });
    parent.append(caption, input);
  }

  function paintPage() {
    const current = page(selected);
    const pageLabel = pageNames[selected] + " 페이지";
    const heading = node("h3", { textContent: pageLabel });
    const list = node("ol", { className: "items" });
    const add = node("button", { id: "add-item", type: "button", textContent: "콘텐츠 항목 추가", disabled: current.items.length === 12 });
    const addArea = node("footer", { className: "row-actions" });
    addArea.append(add);
    editor.replaceChildren(heading);
    field(editor, "page-title", pageLabel + " 제목", current, "title");
    field(editor, "page-body", pageLabel + " 본문", current, "body", 4);

    current.items.forEach((item, index) => {
      const row = node("li");
      const number = index + 1;
      field(row, "item-title-" + index, number + "번째 항목 제목", item, "title");
      field(row, "item-body-" + index, number + "번째 항목 본문", item, "body", 2);
      const remove = node("button", { type: "button", textContent: "항목 삭제", className: "quiet danger" });
      remove.setAttribute("aria-label", number + "번째 콘텐츠 항목 삭제");
      remove.addEventListener("click", () => {
        current.items.splice(index, 1);
        paintPage();
        (element("item-title-" + index) ?? element("add-item")).focus();
        changed();
      });
      row.append(remove);
      list.append(row);
    });
    if (list.childElementCount) editor.append(list);
    editor.append(addArea);
    add.addEventListener("click", () => {
      current.items.push({ title: "", body: "" });
      paintPage();
      element("item-title-" + (current.items.length - 1)).focus();
      changed();
    });
  }

  [title, summary, theme].forEach(input => input.addEventListener("input", () => {
    Object.assign(plan, { title: title.value, summary: summary.value, theme: theme.value });
    changed();
  }));
  search.addEventListener("change", () => { plan.features.search = search.checked; changed(); });
  inquiries.addEventListener("change", () => { plan.features.inquiries = inquiries.checked; changed(); });

  return {
    show(value) {
      plan = value;
      if (!plan) return;
      selected = "home";
      excluded = new Map();
      title.value = plan.title;
      summary.value = plan.summary;
      theme.value = plan.theme;
      search.checked = plan.features.search;
      paintReview();
      paintFeatureState();
      paintSelectors();
      paintPage();
    },
    validate() {
      function check(value, id, label, max, required, slug) {
        const count = length(value);
        if (count <= max && (count || !required)) return;
        if (slug && slug !== selected) {
          selected = slug;
          paintSelectors();
          paintPage();
        }
        element(id).focus();
        throw new Error(label + "은(는) " + (required ? "1~" : "") + max + "자로 입력해 주세요.");
      }
      check(plan.title, "site-title", "사이트 이름", 80, true);
      check(plan.summary, "site-summary", "사이트 소개", 1500, false);
      for (const entry of plan.pages) {
        const label = pageNames[entry.slug] + " 페이지";
        check(entry.title, "page-title", label + " 제목", 80, true, entry.slug);
        check(entry.body, "page-body", label + " 본문", 1500, false, entry.slug);
        entry.items.forEach((item, index) => {
          check(item.title, "item-title-" + index, label + " 항목 제목", 120, true, entry.slug);
          check(item.body, "item-body-" + index, label + " 항목 본문", 800, false, entry.slug);
        });
      }
    }
  };
}
