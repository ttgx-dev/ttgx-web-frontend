// Programmatic Skip-to-Content focus & iOS Safari BFCache scroll-restoration guard.
// Keeping a static tabindex="-1" on <main id="content"> makes <main> pointer/tap-focusable
// in WebKit; on Back-button BFCache restoration, iOS Safari re-focuses document.activeElement
// (<main>) and scrolls its top edge into view, resetting the user's scroll position to the top.
document.addEventListener('DOMContentLoaded', function () {
  const skipLink = document.querySelector('.ttgx-skip-link[href="#content"]');
  const main = document.getElementById('content');

  function clearMainTabIndex() {
    if (main && main.hasAttribute('tabindex')) {
      main.removeAttribute('tabindex');
    }
  }

  if (skipLink && main) {
    skipLink.addEventListener('click', function () {
      main.setAttribute('tabindex', '-1');
      main.addEventListener('blur', clearMainTabIndex, { once: true });
      main.focus();
    });

    window.addEventListener('pagehide', clearMainTabIndex);
  }

  // On iOS Safari, tapping an <a href> does not transfer focus away from a previously tapped
  // button, details summary, or tabindex="0" table region higher on the page. Blurring stale
  // focus before navigating prevents WebKit BFCache from snapping scroll back to that element.
  document.addEventListener('click', function (event) {
    if (event.defaultPrevented) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest('a[href]');
    if (!anchor) return;

    const rawHref = anchor.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('#')) return;

    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      !anchor.contains(active)
    ) {
      active.blur();
    }
  });
});
