// Click-to-load privacy-preserving YouTube facade (youtube-nocookie.com)
(function () {
  const youtubeIdPattern = /^[A-Za-z0-9_-]{11}$/;

  function activateFacade(facade) {
    const videoId = facade.dataset.youtubeId;
    if (!videoId || !youtubeIdPattern.test(videoId)) return;

    const title = facade.dataset.youtubeTitle || "Featured YouTube video";
    const iframe = document.createElement("iframe");
    iframe.className = "ttgx-youtube-facade__iframe";
    iframe.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(videoId) + "?autoplay=1&rel=0";
    iframe.title = title;
    iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    iframe.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation allow-popups");
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allowFullscreen = true;

    facade.replaceChildren(iframe);
    facade.classList.add("ttgx-youtube-facade--loaded");
    iframe.focus();
  }

  document.addEventListener("click", function (event) {
    const trigger = event.target instanceof Element ? event.target.closest(".ttgx-youtube-facade__trigger") : null;
    if (!trigger) return;
    const facade = trigger.closest(".ttgx-youtube-facade");
    if (!facade) return;
    event.preventDefault();
    activateFacade(facade);
  });
})();
