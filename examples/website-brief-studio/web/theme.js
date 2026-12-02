(() => {
  const storageKey = "website-brief-studio.mode";
  const root = document.documentElement;
  let saved;
  try { saved = localStorage.getItem(storageKey); } catch { /* 기본 설정으로 시작한다. */ }
  root.dataset.mode = saved === "dark" || saved === "light" ? saved
    : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector("#color-mode");
    function labelButton() {
      button.textContent = root.dataset.mode === "dark" ? "라이트 모드" : "다크 모드";
    }
    button.addEventListener("click", () => {
      root.dataset.mode = root.dataset.mode === "dark" ? "light" : "dark";
      try { localStorage.setItem(storageKey, root.dataset.mode); } catch { /* 이 탭 안에서는 전환이 적용된다. */ }
      labelButton();
    });
    labelButton();
  });
})();
