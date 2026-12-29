// Lock light mode while theme.displayToggle is disabled so stale localStorage never triggers low-contrast dark mode.
function setTheme(theme) {
  const allowToggle = {{ if (site.Params.theme.displayToggle | default false) }}true{{ else }}false{{ end }};
  document.documentElement.classList.remove("light", "dark");

  if (!allowToggle) {
    theme = "light";
  } else if (theme !== "light" && theme !== "dark") {
    theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  document.documentElement.classList.add(theme);
  document.documentElement.style.colorScheme = theme;
}

(function () {
  const allowToggle = {{ if (site.Params.theme.displayToggle | default false) }}true{{ else }}false{{ end }};
  if (!allowToggle) {
    try {
      localStorage.removeItem("color-theme");
    } catch (_) {}
    setTheme("light");
    return;
  }
  const saved = "color-theme" in localStorage ? localStorage.getItem("color-theme") : '{{ site.Params.theme.default | default `light` }}';
  setTheme(saved);
})();
