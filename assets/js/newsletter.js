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

  // Provisional copy while posting directly to Brevo via mode: "no-cors"
  // (Brevo currently uses single opt-in, so there is no confirmation email step).
  // Deferred to A-09: switch to real status verification and re-enable trackLead()
  // once the Cloud Run Brevo proxy returns verifiable 2xx/4xx/5xx JSON.
  var provisionalSuccessMessage =
    "Signup request sent! Watch your inbox for our monthly TTGX updates.";

  function bindForm(form) {
    if (form.dataset.ttgxBound === "true") return;
    form.dataset.ttgxBound = "true";

    var input = form.querySelector('input[name="EMAIL"]');
    var hp = form.querySelector('input[name="email_address_check"]');
    var button = form.querySelector('button[type="submit"]');
    var status = form.querySelector(".ttgx-newsletter__status");
    var originalLabel = button ? button.textContent : "Subscribe";
    var isSubmitting = false;

    if (input) {
      input.addEventListener("input", function () {
        if (input.hasAttribute("aria-invalid")) {
          input.removeAttribute("aria-invalid");
        }
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!input || isSubmitting) return;

      var value = input.value.trim();
      if (!value || !input.checkValidity() || !emailPattern.test(value)) {
        input.setAttribute("aria-invalid", "true");
        setStatus(status, "Please enter a valid email address.", "error");
        input.focus();
        return;
      }

      input.value = value;
      input.removeAttribute("aria-invalid");

      if (hp && hp.value) {
        form.reset();
        setStatus(status, provisionalSuccessMessage, "success");
        return;
      }

      isSubmitting = true;
      if (button) {
        button.setAttribute("aria-disabled", "true");
        button.classList.add("is-busy");
        button.textContent = "Sending...";
      }
      setStatus(status, "", "");

      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timeoutId = controller
        ? window.setTimeout(function () {
            controller.abort();
          }, 10000)
        : null;

      var params = new URLSearchParams(new FormData(form));
      var fetchOptions = {
        method: "POST",
        mode: "no-cors",
        body: params,
      };
      if (controller) {
        fetchOptions.signal = controller.signal;
      }

      fetch(form.action, fetchOptions)
        .then(function () {
          form.reset();
          setStatus(status, provisionalSuccessMessage, "success");
          // Do not call trackLead() on opaque no-cors responses (re-enable in A-09).
        })
        .catch(function (err) {
          var message =
            err && err.name === "AbortError"
              ? "That timed out. Please check your connection and try again."
              : "Something went wrong. Please try again in a moment.";
          setStatus(status, message, "error");
        })
        .finally(function () {
          if (timeoutId !== null) {
            window.clearTimeout(timeoutId);
          }
          isSubmitting = false;
          if (button) {
            button.removeAttribute("aria-disabled");
            button.classList.remove("is-busy");
            button.textContent = originalLabel;
          }
        });
    });
  }

  document.querySelectorAll(".ttgx-newsletter__form").forEach(bindForm);
})();
