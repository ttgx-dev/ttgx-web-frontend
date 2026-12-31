(function () {
  const filterWrap = document.querySelector("[data-exhibitor-filter]");
  const grid = document.querySelector("[data-exhibitor-grid]");
  if (!filterWrap || !grid) return;

  const buttons = Array.from(filterWrap.querySelectorAll("[data-filter-category]"));
  const statusEl = filterWrap.querySelector("[data-filter-status]");
  const sponsorNoteEl = filterWrap.querySelector("[data-sponsor-only-note]");
  const items = Array.from(grid.querySelectorAll("[data-categories]"));
  const validSlugs = new Set(buttons.map(function (b) { return b.getAttribute("data-filter-category"); }));
  let sponsorOnlyList = [];
  try {
    const raw = filterWrap.getAttribute("data-sponsor-only");
    if (raw) sponsorOnlyList = JSON.parse(raw);
  } catch (_) {}

  function applyFilter(slug, syncUrl) {
    const activeSlug = validSlugs.has(slug) ? slug : "all";
    let boothShown = 0;
    let sponsorOnlyShown = 0;

    items.forEach(function (item) {
      const cats = (item.getAttribute("data-categories") || "").split(",").filter(Boolean);
      const matches = activeSlug === "all" || cats.includes(activeSlug);
      item.hidden = !matches;
      if (matches) {
        if (item.hasAttribute("data-sponsor-only-item")) {
          sponsorOnlyShown++;
        } else {
          boothShown++;
        }
      }
    });

    let activeLabel = "All";
    buttons.forEach(function (btn) {
      const isMatch = btn.getAttribute("data-filter-category") === activeSlug;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
      if (isMatch) activeLabel = btn.textContent.trim();
    });

    if (statusEl) {
      const sponsorLabel = sponsorOnlyShown === 1 ? "event-only sponsor" : "event-only sponsors";
      const exhibitorLabel = boothShown === 1 ? "exhibitor" : "exhibitors";
      if (sponsorOnlyShown > 0 && boothShown > 0) {
        statusEl.textContent = activeSlug === "all"
          ? "Showing all " + boothShown + " " + exhibitorLabel + " and " + sponsorOnlyShown + " " + sponsorLabel + "."
          : "Showing " + boothShown + " " + exhibitorLabel + " and " + sponsorOnlyShown + " " + sponsorLabel + " in " + activeLabel + ".";
      } else if (sponsorOnlyShown > 0) {
        statusEl.textContent = activeSlug === "all"
          ? "Showing all " + sponsorOnlyShown + " " + sponsorLabel + "."
          : "Showing " + sponsorOnlyShown + " " + sponsorLabel + " in " + activeLabel + ".";
      } else {
        statusEl.textContent = activeSlug === "all"
          ? "Showing all " + boothShown + " " + exhibitorLabel + "."
          : "Showing " + boothShown + " " + exhibitorLabel + " in " + activeLabel + ".";
      }
    }

    if (sponsorNoteEl) {
      const matchingSponsors = activeSlug === "all"
        ? []
        : sponsorOnlyList.filter(function (s) {
            return Array.isArray(s.categories) && s.categories.includes(activeSlug);
          });
      if (matchingSponsors.length > 0) {
        sponsorNoteEl.replaceChildren();
        sponsorNoteEl.appendChild(document.createTextNode("Also at TTGX (Events Only, No Booth): "));
        matchingSponsors.forEach(function (s, idx) {
          if (idx > 0) sponsorNoteEl.appendChild(document.createTextNode(", "));
          const link = document.createElement("a");
          link.href = s.link;
          link.textContent = s.title;
          sponsorNoteEl.appendChild(link);
        });
        sponsorNoteEl.appendChild(document.createTextNode("."));
        sponsorNoteEl.hidden = false;
      } else {
        sponsorNoteEl.replaceChildren();
        sponsorNoteEl.hidden = true;
      }
    }

    if (syncUrl && window.history && typeof window.history.replaceState === "function") {
      try {
        const url = new URL(window.location.href);
        if (activeSlug === "all") {
          url.searchParams.delete("category");
        } else {
          url.searchParams.set("category", activeSlug);
        }
        window.history.replaceState(window.history.state, "", url.toString());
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
