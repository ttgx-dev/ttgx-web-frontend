(function () {
  function formatDaysLeft(deadline, deadlineLabel) {
    const diffMs = deadline.getTime() - Date.now();
    if (diffMs <= 0) return null;
    const days = Math.ceil(diffMs / 86400000);
    if (days <= 1) return "Last day · Ends tonight";
    return days + " days left · Ends " + (deadlineLabel || "Dec 31");
  }

  function renderFormattedPrice(el, rawPrice) {
    el.replaceChildren();
    let main = rawPrice;
    if (main.startsWith("From ")) {
      const prefix = document.createElement("span");
      prefix.className = "ttgx-price__prefix";
      prefix.textContent = "From ";
      el.appendChild(prefix);
      main = main.slice(5);
    }
    const dotIdx = main.indexOf(".");
    const dollars = document.createElement("span");
    dollars.className = "ttgx-price__dollars";
    dollars.textContent = dotIdx >= 0 ? main.slice(0, dotIdx) : main;
    el.appendChild(dollars);
    if (dotIdx >= 0) {
      const cents = document.createElement("span");
      cents.className = "ttgx-price__cents";
      cents.textContent = main.slice(dotIdx);
      el.appendChild(cents);
    }
  }

  function applyPostEarlyBirdFallback() {
    document.querySelectorAll("[data-early-bird-only]").forEach(function (el) {
      el.hidden = true;
    });

    document.querySelectorAll('[data-banner-key="early-bird-dec-2026"]').forEach(function (el) {
      el.hidden = true;
      document.documentElement.classList.add("hextra-banner-hidden");
      document.documentElement.style.setProperty("--hextra-banner-height", "0px");
    });

    document.querySelectorAll("[data-regular-price]").forEach(function (el) {
      const regPrice = el.getAttribute("data-regular-price");
      if (regPrice) renderFormattedPrice(el, regPrice);
    });

    document.querySelectorAll("[data-regular-breakdown]").forEach(function (el) {
      const regBreakdown = el.getAttribute("data-regular-breakdown");
      if (regBreakdown) el.textContent = regBreakdown;
    });

    document.querySelectorAll("[data-regular-price-numeric]").forEach(function (el) {
      const regNumeric = el.getAttribute("data-regular-price-numeric");
      if (regNumeric) el.setAttribute("data-badge-price", regNumeric);
    });
  }

  function initCountdown() {
    let anyExpired = false;
    const pills = document.querySelectorAll("[data-early-bird-deadline]");
    pills.forEach(function (el) {
      const deadlineStr = el.getAttribute("data-early-bird-deadline");
      if (!deadlineStr) return;
      const deadline = new Date(deadlineStr);
      if (Number.isNaN(deadline.getTime())) return;
      const deadlineLabel = el.getAttribute("data-early-bird-label") || "Dec 31";
      const label = formatDaysLeft(deadline, deadlineLabel);
      if (!label) {
        el.hidden = true;
        anyExpired = true;
      } else {
        el.textContent = label;
      }
    });

    document.querySelectorAll("[data-early-bird-banner-deadline]").forEach(function (el) {
      const deadlineStr = el.getAttribute("data-early-bird-banner-deadline");
      if (!deadlineStr) return;
      const deadline = new Date(deadlineStr);
      if (!Number.isNaN(deadline.getTime()) && deadline.getTime() <= Date.now()) {
        el.hidden = true;
        anyExpired = true;
      }
    });

    if (anyExpired) {
      applyPostEarlyBirdFallback();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCountdown, { once: true });
  } else {
    initCountdown();
  }
})();
