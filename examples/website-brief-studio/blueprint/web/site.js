(() => {
  const root = document.documentElement;
  const button = document.querySelector("#theme");
  const name = "generated-website.color-scheme";
  let stored;
  try { stored = localStorage.getItem(name); } catch { /* 미리보기는 저장소가 없을 수 있다. */ }
  root.dataset.mode = ["dark", "light"].includes(stored)
    ? stored
    : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

  function updateLabel() {
    const label = root.dataset.mode === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환";
    button.textContent = label;
    button.setAttribute("aria-label", label);
  }

  button.hidden = false;
  updateLabel();
  button.addEventListener("click", () => {
    root.dataset.mode = root.dataset.mode === "dark" ? "light" : "dark";
    try { localStorage.setItem(name, root.dataset.mode); } catch { /* 현재 화면에 적용한다. */ }
    updateLabel();
  });
})();
