(() => {
  const key = "web-development-starter.theme";
  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Themes also work in memory. */ }
  const root = document.documentElement;
  root.dataset.theme = ["dark", "light"].includes(saved)
    ? saved
    : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector("#theme");
    function render() {
      button.textContent = root.dataset.theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환";
    }
    button.addEventListener("click", () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem(key, root.dataset.theme); } catch { /* Keep the current tab's theme. */ }
      render();
    });
    render();
  });
})();
