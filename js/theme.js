(function () {
  const themeKey = "diffForgeTheme";
  const authKey = "diffForgeSession";

  function applyTheme() {
    const mode = localStorage.getItem(themeKey) || "dark";
    document.body.classList.toggle("lightTheme", mode === "light");
    const btn = document.getElementById("themeToggleBtn");
    if (btn) btn.textContent = mode === "light" ? "Dark Mode" : "Light Mode";
  }

  window.toggleThemeMode = function () {
    const current = localStorage.getItem(themeKey) || "dark";
    localStorage.setItem(themeKey, current === "dark" ? "light" : "dark");
    applyTheme();
  };

  window.getSessionUser = function () {
    try { return JSON.parse(localStorage.getItem(authKey) || "null"); }
    catch { return null; }
  };

  window.requireAuth = function () {
    const session = window.getSessionUser();
    if (!session || !session.email) window.location.replace("index.html");
    const badge = document.getElementById("sessionBadge");
    if (badge && session) badge.textContent = `${session.name} · ${session.role}`;
  };

  window.logoutUser = function () {
    localStorage.removeItem(authKey);
    window.location.replace("index.html");
  };

  document.addEventListener("DOMContentLoaded", applyTheme);
})();