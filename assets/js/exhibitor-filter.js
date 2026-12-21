(function () {
  const filterWrap = document.querySelector("[data-exhibitor-filter]");
  const grid = document.querySelector("[data-exhibitor-grid]");
  if (!filterWrap || !grid) return;

  const buttons = Array.from(filterWrap.querySelectorAll("[data-filter-category]"));
  const statusEl = filterWrap.querySelector("[data-filter-status]");
  const items = Array.from(grid.querySelectorAll("[data-categories]"));
  const validSlugs = new Set(buttons.map(function (b) { return b.getAttribute("data-filter-category"); }));

  function applyFilter(slug, syncUrl) {
    const activeSlug = validSlugs.has(slug) ? slug : "all";
    let shown = 0;

    items.forEach(function (item) {
      const cats = (item.getAttribute("data-categories") || "").split(",").filter(Boolean);
      const matches = activeSlug === "all" || cats.includes(activeSlug);
      item.hidden = !matches;
      if (matches) shown++;
    });

    let activeLabel = "All";
    buttons.forEach(function (btn) {
      const isMatch = btn.getAttribute("data-filter-category") === activeSlug;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
      if (isMatch) activeLabel = btn.textContent.trim();
    });

    if (statusEl) {
      statusEl.textContent = activeSlug === "all"
        ? "Showing all " + shown + " exhibitors."
        : "Showing " + shown + " exhibitors in " + activeLabel + ".";
    }

    if (syncUrl && window.history && typeof window.history.replaceState === "function") {
      try {
        const url = new URL(window.location.href);
        if (activeSlug === "all") {
          url.searchParams.delete("category");
        } else {
          url.searchParams.set("category", activeSlug);
        }
        window.history.replaceState(null, "", url.toString());
      } catch (_) {}
    }
  }

  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyFilter(btn.getAttribute("data-filter-category") || "all", true);
    });
  });

  const initialCategory = new URLSearchParams(window.location.search).get("category");
  if (initialCategory && validSlugs.has(initialCategory)) {
    applyFilter(initialCategory, false);
  }
})();
