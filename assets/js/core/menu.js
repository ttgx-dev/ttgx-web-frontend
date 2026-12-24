// Hamburger menu for mobile navigation with inert + visibility management (WCAG 4.1.2, 2.4.3, 2.4.7)
document.addEventListener("DOMContentLoaded", function () {
  const menu = document.querySelector(".hextra-hamburger-menu");
  const sidebarContainer = document.querySelector(".hextra-sidebar-container");
  if (!menu || !sidebarContainer) return;

  const mobileQuery = window.matchMedia("(max-width: 767px)");

  function getBackgroundElements() {
    return Array.from(document.querySelectorAll("main, footer, .hextra-banner"));
  }

  function isMenuOpen() {
    const svg = menu.querySelector("svg");
    return Boolean(svg && svg.classList.contains("open"));
  }

  function setBackgroundInert(isInert) {
    getBackgroundElements().forEach((el) => {
      el.inert = isInert;
    });
  }

  function syncDrawerState() {
    if (mobileQuery.matches) {
      const open = isMenuOpen();
      sidebarContainer.inert = !open;
      sidebarContainer.setAttribute("aria-hidden", open ? "false" : "true");
      sidebarContainer.style.visibility = open ? "visible" : "hidden";
      setBackgroundInert(open);
    } else {
      if (isMenuOpen()) {
        const svg = menu.querySelector("svg");
        if (svg) svg.classList.remove("open");
        sidebarContainer.classList.add("hx:max-md:[transform:translate3d(0,-100%,0)]");
        sidebarContainer.classList.remove("hx:max-md:[transform:translate3d(0,0,0)]");
        sidebarContainer.classList.remove("ttgx-mobile-nav-open");
        document.body.classList.remove("hx:overflow-hidden");
        menu.setAttribute("aria-expanded", "false");
      }
      sidebarContainer.inert = false;
      sidebarContainer.removeAttribute("aria-hidden");
      sidebarContainer.style.visibility = "";
      setBackgroundInert(false);
    }
  }

  syncDrawerState();
  mobileQuery.addEventListener("change", syncDrawerState);

  function toggleMenu(options = {}) {
    const { focusOnOpen = true } = options;
    const svg = menu.querySelector("svg");
    if (svg) svg.classList.toggle("open");

    const open = isMenuOpen();
    sidebarContainer.classList.toggle("hx:max-md:[transform:translate3d(0,-100%,0)]");
    sidebarContainer.classList.toggle("hx:max-md:[transform:translate3d(0,0,0)]");
    sidebarContainer.classList.toggle("ttgx-mobile-nav-open", open);

    document.body.classList.toggle("hx:overflow-hidden");
    document.body.classList.toggle("hx:md:overflow-auto");

    menu.setAttribute("aria-expanded", open ? "true" : "false");
    syncDrawerState();

    if (open) {
      if (focusOnOpen) {
        const firstFocusable = sidebarContainer.querySelector('a, button, input, [tabindex="0"]');
        if (firstFocusable) firstFocusable.focus();
      }
    } else {
      menu.focus();
    }
  }

  menu.addEventListener("click", (e) => {
    e.preventDefault();
    toggleMenu({ focusOnOpen: e.detail === 0 });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && mobileQuery.matches && isMenuOpen()) {
      e.preventDefault();
      toggleMenu();
    }
  });

  const sidebarLinks = sidebarContainer.querySelectorAll("a");
  sidebarLinks.forEach((link) => {
    link.addEventListener("click", () => {
      const href = link.getAttribute("href");
      if (href && (href.startsWith("#") || href.includes("#")) && mobileQuery.matches && isMenuOpen()) {
        toggleMenu();
      }
    });
  });
});
