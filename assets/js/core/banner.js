// {{- if site.Params.banner }}
(function () {
  const banner = document.querySelector(".hextra-banner");
  if (!banner) return;
  document.documentElement.style.setProperty("--hextra-banner-height", banner.clientHeight + "px");

  const closeBtn = banner.querySelector(".hextra-banner-close-button");
  if (!closeBtn) return;

  closeBtn.addEventListener("click", () => {
    document.documentElement.classList.add("hextra-banner-hidden");
    document.documentElement.style.setProperty("--hextra-banner-height", "0px");

    try {
      localStorage.setItem('{{ site.Params.banner.key | default `banner-closed` }}', "0");
    } catch (_) {}

    const nextTarget = document.querySelector(".ttgx-nav-brand, .hextra-nav-container a, #content");
    if (nextTarget) {
      nextTarget.focus({ preventScroll: true });
    }
  });
})();
// {{- end -}}
