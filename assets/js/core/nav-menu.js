// WAI-ARIA Disclosure Navigation for desktop dropdowns (override: removes role="menu" & closes on focusout)
(function () {
  const hiddenClass = "hx:hidden";
  const dropdownToggles = document.querySelectorAll(".hextra-nav-menu-toggle");

  const closeDropdown = (toggle, focusToggle = false) => {
    toggle.dataset.state = "closed";
    toggle.setAttribute("aria-expanded", "false");
    const menuItemsElement = toggle.nextElementSibling;
    if (menuItemsElement) {
      menuItemsElement.classList.add(hiddenClass);
    }
    if (focusToggle) {
      toggle.focus();
    }
  };

  const openDropdown = (toggle, focusTarget = "none") => {
    dropdownToggles.forEach((otherToggle) => {
      if (otherToggle !== toggle) {
        closeDropdown(otherToggle);
      }
    });

    toggle.dataset.state = "open";
    toggle.setAttribute("aria-expanded", "true");
    const menuItemsElement = toggle.nextElementSibling;
    if (!menuItemsElement) return;

    menuItemsElement.style.position = "absolute";
    menuItemsElement.style.top = "100%";
    menuItemsElement.style.left = "50%";
    menuItemsElement.style.transform = "translateX(-50%)";
    menuItemsElement.style.zIndex = "1000";
    menuItemsElement.classList.remove(hiddenClass);

    if (focusTarget !== "none") {
      const items = Array.from(menuItemsElement.querySelectorAll("a[href]"));
      if (items.length > 0) {
        const target = focusTarget === "last" ? items[items.length - 1] : items[0];
        target.focus();
      }
    }
  };

  dropdownToggles.forEach((toggle) => {
    const container = toggle.closest("[data-ttgx-disclosure]") || toggle.parentElement;
    const menu = toggle.nextElementSibling;

    toggle.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (toggle.dataset.state === "open") {
        closeDropdown(toggle);
      } else {
        openDropdown(toggle);
      }
    });

    toggle.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        openDropdown(toggle, "first");
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        openDropdown(toggle, "last");
      }
    });

    if (container) {
      container.addEventListener("focusout", (e) => {
        if (toggle.dataset.state !== "open") return;
        const nextFocused = e.relatedTarget;
        if (!nextFocused || !container.contains(nextFocused)) {
          closeDropdown(toggle);
        }
      });
    }

    if (menu) {
      menu.addEventListener("keydown", (e) => {
        const items = Array.from(menu.querySelectorAll("a[href]"));
        if (items.length === 0) return;

        const currentIndex = items.indexOf(document.activeElement);
        switch (e.key) {
          case "ArrowDown":
            e.preventDefault();
            items[(currentIndex + 1) % items.length].focus();
            break;
          case "ArrowUp":
            e.preventDefault();
            items[(currentIndex - 1 + items.length) % items.length].focus();
            break;
          case "Home":
            e.preventDefault();
            items[0].focus();
            break;
          case "End":
            e.preventDefault();
            items[items.length - 1].focus();
            break;
          case "Escape":
            e.preventDefault();
            closeDropdown(toggle, true);
            break;
        }
      });
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".hextra-nav-menu-toggle") && !e.target.closest(".hextra-nav-menu-items")) {
      dropdownToggles.forEach((toggle) => {
        closeDropdown(toggle);
      });
    }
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
