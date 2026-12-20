// Accessible disclosure dropdown for primary navigation (WCAG 1.4.13, 2.1.1, 4.1.2)
(function () {
  const hiddenClass = "hx:hidden";
  const dropdownToggles = Array.from(document.querySelectorAll(".hextra-nav-menu-toggle"));

  const getMenu = (toggle) => {
    const id = toggle.getAttribute("aria-controls");
    return (id && document.getElementById(id)) || toggle.nextElementSibling;
  };

  const closeDropdown = (toggle, focusToggle = false) => {
    if (!toggle) return;
    toggle.dataset.state = "closed";
    toggle.setAttribute("aria-expanded", "false");
    const menu = getMenu(toggle);
    if (menu) menu.classList.add(hiddenClass);
    if (focusToggle) toggle.focus();
  };

  const openDropdown = (toggle) => {
    dropdownToggles.forEach((other) => {
      if (other !== toggle) closeDropdown(other);
    });
    toggle.dataset.state = "open";
    toggle.setAttribute("aria-expanded", "true");
    const menu = getMenu(toggle);
    if (!menu) return;
    menu.style.position = "absolute";
    menu.style.top = "100%";
    menu.style.left = "50%";
    menu.style.transform = "translateX(-50%)";
    menu.style.zIndex = "1000";
    menu.classList.remove(hiddenClass);
  };

  dropdownToggles.forEach((toggle) => {
    const wrapper = toggle.closest(".ttgx-nav-disclosure") || toggle.parentElement;

    toggle.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const isOpen = toggle.dataset.state === "open";
      if (isOpen) {
        closeDropdown(toggle);
      } else {
        openDropdown(toggle);
      }
    });

    if (wrapper) {
      wrapper.addEventListener("focusout", (e) => {
        if (toggle.dataset.state !== "open") return;
        const nextFocus = e.relatedTarget;
        if (!nextFocus || !wrapper.contains(nextFocus)) {
          closeDropdown(toggle);
        }
      });

      wrapper.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && toggle.dataset.state === "open") {
          e.preventDefault();
          e.stopPropagation();
          closeDropdown(toggle, true);
        }
      });
    }
  });

  document.addEventListener("click", (e) => {
    dropdownToggles.forEach((toggle) => {
      if (toggle.dataset.state !== "open") return;
      const wrapper = toggle.closest(".ttgx-nav-disclosure") || toggle.parentElement;
      if (!wrapper || !wrapper.contains(e.target)) {
        closeDropdown(toggle);
      }
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      dropdownToggles.forEach((toggle) => {
        if (toggle.dataset.state === "open") {
          closeDropdown(toggle, true);
        }
      });
    }
  });
})();
