(function () {
  const banner = document.querySelector(".hextra-banner");
  if (!banner) return;

  const bannerKey = banner.getAttribute("data-banner-key") || '{{ site.Params.banner.key | default `banner-closed` }}';
  try {
    if (localStorage.getItem(bannerKey) === "0") {
      document.documentElement.classList.add("hextra-banner-hidden");
      document.documentElement.style.setProperty("--hextra-banner-height", "0px");
      return;
    }
  } catch (_) {}

  document.documentElement.style.setProperty("--hextra-banner-height", banner.clientHeight + "px");

  const closeBtn = banner.querySelector(".hextra-banner-close-button");
  if (!closeBtn) return;

  closeBtn.addEventListener("click", () => {
    document.documentElement.classList.add("hextra-banner-hidden");
    document.documentElement.style.setProperty("--hextra-banner-height", "0px");

    try {
      localStorage.setItem(bannerKey, "0");
    } catch (_) {}

    const nextTarget = document.querySelector(".ttgx-nav-brand, .hextra-nav-container a, #content");
    if (nextTarget) {
      nextTarget.focus({ preventScroll: true });
    }
  });
})();
