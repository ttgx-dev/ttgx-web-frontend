(function () {
  var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setStatus(el, message, type) {
    if (!el) return;
    el.textContent = message;
    el.classList.remove("is-success", "is-error");
    if (type) {
      el.classList.add(type === "success" ? "is-success" : "is-error");
    }
  }

  function trackLead() {
    if (window.ttgxAnalyticsConsent !== true) return;
    var leadEventId =
      "ttgx_lead_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({
        event: "generate_lead",
        lead_source: "newsletter",
        page_path: window.location.pathname,
        event_id: leadEventId,
      });
    }
    if (typeof window.fbq === "function") {
      window.fbq(
        "track",
        "Lead",
        {
          content_name: "TTGX Newsletter",
          content_category: "Newsletter",
        },
        { eventID: leadEventId },
      );
    }
  }

  function bindForm(form) {
    if (form.dataset.ttgxBound === "true") return;
    form.dataset.ttgxBound = "true";

    var input = form.querySelector('input[name="EMAIL"]');
    var hp = form.querySelector('input[name="email_address_check"]');
    var button = form.querySelector('button[type="submit"]');
    var status = form.querySelector(".ttgx-newsletter__status");
    var originalLabel = button ? button.textContent : "Subscribe";

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!input) return;

      var value = input.value.trim();
      if (!value || !input.checkValidity() || !emailPattern.test(value)) {
        setStatus(status, "Please enter a valid email address.", "error");
        input.focus();
        return;
      }

      if (hp && hp.value) {
        form.reset();
        setStatus(
          status,
          "Thanks for subscribing! Watch your inbox for TTGX updates and giveaway alerts.",
          "success",
        );
        return;
      }

      if (button) {
        button.disabled = true;
        button.textContent = "Subscribing...";
      }
      setStatus(status, "", "");

      var params = new URLSearchParams(new FormData(form));
      fetch(form.action, {
        method: "POST",
        mode: "no-cors",
        body: params,
      })
        .then(function () {
          form.reset();
          setStatus(
            status,
            "Thanks for subscribing! Watch your inbox for TTGX updates and giveaway alerts.",
            "success",
          );
          trackLead();
        })
        .catch(function () {
          setStatus(
            status,
            "Something went wrong. Please try again in a moment.",
            "error",
          );
        })
        .finally(function () {
          if (button) {
            button.disabled = false;
            button.textContent = originalLabel;
          }
        });
    });
  }

  document.querySelectorAll(".ttgx-newsletter__form").forEach(bindForm);
})();
