// Light / Dark theme toggle (locked to light mode when theme.displayToggle is false)
(function () {
  const allowToggle = {{ if (site.Params.theme.displayToggle | default false) }}true{{ else }}false{{ end }};
  if (!allowToggle) {
    setTheme("light");
    return;
  }

  const defaultTheme = '{{ site.Params.theme.default | default `light` }}';
  const themes = ["light", "dark"];
  const themeToggleButtons = document.querySelectorAll(".hextra-theme-toggle");
  const themeToggleOptions = document.querySelectorAll(".hextra-theme-toggle-options button[role=menuitemradio]");

  function applyTheme(theme) {
    theme = themes.includes(theme) ? theme : "system";
    themeToggleButtons.forEach((btn) => { btn.parentElement.dataset.theme = theme; });
    themeToggleOptions.forEach((option) => {
      option.setAttribute("aria-checked", option.dataset.item === theme ? "true" : "false");
    });
    try {
      localStorage.setItem("color-theme", theme);
    } catch (_) {}
  }

  function switchTheme(theme) {
    setTheme(theme);
    applyTheme(theme);
  }

  const colorTheme = "color-theme" in localStorage ? localStorage.getItem("color-theme") : defaultTheme;
  switchTheme(colorTheme);

  themeToggleOptions.forEach((option) => {
    option.addEventListener("click", function (e) {
      e.preventDefault();
      switchTheme(option.dataset.item);
    });
  });

  themeToggleButtons.forEach((toggler) => {
    toggler.addEventListener("click", function (e) {
      e.preventDefault();
      toggler.dataset.state = toggler.dataset.state === "open" ? "closed" : "open";
      if (typeof toggleMenu === "function") toggleMenu(toggler);
      const isOpen = toggler.dataset.state === "open";
      toggler.setAttribute("aria-expanded", isOpen ? "true" : "false");
      if (isOpen && toggler.nextElementSibling) {
        const firstItem = toggler.nextElementSibling.querySelector("button[role=menuitemradio]");
        if (firstItem) firstItem.focus();
      }
    });
  });

  window.addEventListener("resize", () => {
    if (typeof resizeMenu === "function") themeToggleButtons.forEach(resizeMenu);
  });

  document.addEventListener("click", (e) => {
    if (e.target.closest(".hextra-theme-toggle") === null) {
      themeToggleButtons.forEach((toggler) => {
        toggler.dataset.state = "closed";
        toggler.setAttribute("aria-expanded", "false");
        if (toggler.nextElementSibling) toggler.nextElementSibling.classList.add("hx:hidden");
      });
    }
  });

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (localStorage.getItem("color-theme") === "system") {
      setTheme("system");
    }
  });
})();
