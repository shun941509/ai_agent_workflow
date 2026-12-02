(() => {
  const key = "web-project-maker.theme";
  let current;
  try { current = localStorage.getItem(key); } catch { /* 메모리 선택으로 계속한다. */ }
  const root = document.documentElement;
  root.dataset.theme = current === "dark" || current === "light"
    ? current : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector("#theme");
    function update() {
      button.textContent = root.dataset.theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환";
    }
    button.addEventListener("click", () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem(key, root.dataset.theme); } catch { /* 현재 탭에서는 유지된다. */ }
      update();
    });
    update();
  });
})();
