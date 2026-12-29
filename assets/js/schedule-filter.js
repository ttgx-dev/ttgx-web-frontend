// Progressive-enhancement client filter for the static TTGX event schedule fallback table
(function () {
  document.querySelectorAll(".ttgx-schedule").forEach(function (section) {
    const searchInput = section.querySelector(".ttgx-schedule__search");
    const daySelect = section.querySelector(".ttgx-schedule__day");
    const typeSelect = section.querySelector(".ttgx-schedule__type");
    const countEl = section.querySelector(".ttgx-schedule__count");
    const rows = Array.from(section.querySelectorAll(".ttgx-schedule__table tbody tr"));

    function applyFilter() {
      const q = (searchInput && searchInput.value ? searchInput.value : "").trim().toLowerCase();
      const day = daySelect ? daySelect.value : "";
      const type = typeSelect ? typeSelect.value : "";
      let visible = 0;

      rows.forEach(function (row) {
        const matchDay = !day || row.dataset.day === day;
        const matchType = !type || row.dataset.type === type;
        const matchQuery = !q || (row.dataset.search || "").includes(q);
        const show = matchDay && matchType && matchQuery;
        row.hidden = !show;
        if (show) visible += 1;
      });

      if (countEl) {
        countEl.textContent = "Showing " + visible + " of " + rows.length + " events.";
      }
    }

    if (searchInput) searchInput.addEventListener("input", applyFilter);
    if (daySelect) daySelect.addEventListener("change", applyFilter);
    if (typeSelect) typeSelect.addEventListener("change", applyFilter);
  });
})();
