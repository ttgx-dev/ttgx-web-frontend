// Hamburger menu for mobile navigation (override: adds inert, focus trap & same-page hash close)

document.addEventListener('DOMContentLoaded', function () {
  const menu = document.querySelector('.hextra-hamburger-menu');
  const sidebarContainer = document.querySelector('.hextra-sidebar-container');
  if (!menu || !sidebarContainer) return;

  const mobileQuery = window.matchMedia('(max-width: 767px)');

  function isMenuOpen() {
    const svg = menu.querySelector('svg');
    return Boolean(svg && svg.classList.contains('open'));
  }

  function setBackgroundInert(isInert) {
    document.querySelectorAll('main, footer, .hextra-banner, .ttgx-incident-banner').forEach((el) => {
      el.inert = isInert;
    });
  }

  function getFocusableElements() {
    const navBar = menu.closest('.hextra-nav-container');
    const candidates = [];
    if (navBar) {
      candidates.push(...navBar.querySelectorAll('a[href], button:not([disabled])'));
    }
    candidates.push(
      ...sidebarContainer.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    );
    return candidates.filter((el) => {
      if (el.inert || el.closest('[inert]')) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
  }

  function syncAriaHidden() {
    const open = isMenuOpen();
    if (mobileQuery.matches) {
      sidebarContainer.setAttribute('aria-hidden', open ? 'false' : 'true');
      sidebarContainer.inert = !open;
      setBackgroundInert(open);
    } else {
      sidebarContainer.removeAttribute('aria-hidden');
      sidebarContainer.inert = false;
      setBackgroundInert(false);
    }
  }

  syncAriaHidden();
  mobileQuery.addEventListener('change', syncAriaHidden);

  function toggleMenu(options = {}) {
    const { focusOnOpen = true, restoreFocus = true } = options;
    const svg = menu.querySelector('svg');
    if (svg) svg.classList.toggle('open');

    sidebarContainer.classList.toggle('hx:max-md:[transform:translate3d(0,-100%,0)]');
    sidebarContainer.classList.toggle('hx:max-md:[transform:translate3d(0,0,0)]');

    document.body.classList.toggle('hx:overflow-hidden');
    document.body.classList.toggle('hx:md:overflow-auto');

    const isOpen = isMenuOpen();
    menu.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    syncAriaHidden();

    if (isOpen) {
      if (focusOnOpen) {
        const firstFocusable = sidebarContainer.querySelector('a[href], button, input, [tabindex="0"]');
        if (firstFocusable) firstFocusable.focus();
      }
    } else if (restoreFocus) {
      menu.focus();
    }
  }

  menu.addEventListener('click', (e) => {
    e.preventDefault();
    toggleMenu({ focusOnOpen: e.detail === 0 });
  });

  document.addEventListener('keydown', (e) => {
    if (!mobileQuery.matches || !isMenuOpen()) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      toggleMenu({ restoreFocus: true });
      return;
    }

    if (e.key === 'Tab') {
      const focusable = getFocusableElements();
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;

      if (e.shiftKey) {
        if (current === first || !focusable.includes(current)) {
          e.preventDefault();
          last.focus();
        }
      } else if (current === last || !focusable.includes(current)) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  const sidebarLinks = sidebarContainer.querySelectorAll('a');
  sidebarLinks.forEach((link) => {
    link.addEventListener('click', () => {
      if (!mobileQuery.matches || !isMenuOpen()) return;
      const rawHref = link.getAttribute('href') || '';
      if (!rawHref) return;
      let samePageHash = rawHref.startsWith('#');
      if (!samePageHash) {
        try {
          const target = new URL(rawHref, window.location.href);
          samePageHash =
            target.origin === window.location.origin &&
            target.pathname === window.location.pathname &&
            Boolean(target.hash);
        } catch (_) {}
      }
      if (samePageHash) {
        toggleMenu({ restoreFocus: false });
      }
    });
  });

  // Reset mobile drawer scroll-lock/inert state when leaving or restoring via bfcache
  function resetMenuOnLeaveOrRestore() {
    if (isMenuOpen()) {
      toggleMenu({ restoreFocus: false });
    }
  }
  window.addEventListener('pagehide', resetMenuOnLeaveOrRestore);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) resetMenuOnLeaveOrRestore();
  });
});
