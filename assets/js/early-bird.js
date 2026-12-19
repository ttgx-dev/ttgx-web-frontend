(function () {
  function formatDaysLeft(deadline) {
    const diffMs = deadline.getTime() - Date.now();
    if (diffMs <= 0) return null;
    const days = Math.ceil(diffMs / 86400000);
    if (days <= 1) return "Last day · Ends tonight";
    return `${days} days left · Ends Dec 31`;
  }

  function initCountdown() {
    const pills = document.querySelectorAll("[data-early-bird-deadline]");
    pills.forEach(function (el) {
      const deadlineStr = el.getAttribute("data-early-bird-deadline");
      if (!deadlineStr) return;
      const deadline = new Date(deadlineStr);
      if (Number.isNaN(deadline.getTime())) return;
      const label = formatDaysLeft(deadline);
      if (!label) {
        el.hidden = true;
      } else {
        el.textContent = label;
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCountdown, { once: true });
  } else {
    initCountdown();
  }
})();
