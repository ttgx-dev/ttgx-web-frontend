(function () {
  const cfg = window.__ttgxAnalyticsConfig || {};
  const endpoint = cfg.correlatorUrl || "https://ttgx-conversion-correlator-3b22vat2gq-uc.a.run.app/api/conversion-context";
  const optOutEndpoint = cfg.correlatorOptOutUrl || "";
  const ttePrefix = cfg.ttePrefix || "/conventions/twin-cities-tabletop-games-expo/";
  const clientIdPattern = /^\d+\.\d+$/;
  const measurementIdPattern = /^G-[A-Z0-9]+$/;
  const captureStorageKey = "ttgx-conversion-context-captured";
  const navigationWaitMs = 300;
  const gaPollTimeoutMs = 3000;
  const gaValueTimeoutMs = 1500;
  const metaCookieWaitMs = 1500;
  const fetchTimeoutMs = 4000;
  const allowedUrlParams = new Set([
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "fbclid",
    "gclid",
    "gbraid",
    "wbraid",
  ]);

  let cachedGaClientId;
  let cachedGaSessionId;
  let lastSentIdentifiers = null;

  function hasAnalyticsConsent() {
    return window.ttgxAnalyticsConsent === true;
  }

  function sanitizeUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const clean = new URL(parsed.origin + parsed.pathname);
      parsed.searchParams.forEach(function (val, key) {
        if (allowedUrlParams.has(key.toLowerCase())) {
          clean.searchParams.set(key.toLowerCase(), val);
        }
      });
      return clean.toString();
    } catch (_) {
      return window.location.origin + window.location.pathname;
    }
  }

  function getGa4MeasurementId() {
    for (const command of window.dataLayer || []) {
      if (
        command &&
        command[0] === "config" &&
        typeof command[1] === "string" &&
        measurementIdPattern.test(command[1])
      ) {
        return command[1];
      }
    }

    return Object.keys(window.google_tag_manager || {}).find(function (tagId) {
      return measurementIdPattern.test(tagId);
    });
  }

  function getGa4Value(measurementId, field) {
    return new Promise(function (resolve) {
      let completed = false;
      const timeout = window.setTimeout(function () {
        completed = true;
        resolve(undefined);
      }, gaValueTimeoutMs);

      window.gtag("get", measurementId, field, function (value) {
        if (completed) return;
        completed = true;
        window.clearTimeout(timeout);
        resolve(
          typeof value === "string" || typeof value === "number"
            ? String(value)
            : undefined,
        );
      });
    });
  }

  function readCookie(name) {
    const prefix = encodeURIComponent(name) + "=";
    for (const part of document.cookie.split(";")) {
      const cookie = part.trim();
      if (cookie.startsWith(prefix)) {
        try {
          return decodeURIComponent(cookie.slice(prefix.length)) || undefined;
        } catch (_) {
          return undefined;
        }
      }
    }
    return undefined;
  }

  function waitForValue(getter, timeoutMs) {
    const immediate = getter();
    if (immediate) return Promise.resolve(immediate);

    return new Promise(function (resolve) {
      let completed = false;
      const timeout = window.setTimeout(function () {
        completed = true;
        resolve(undefined);
      }, timeoutMs);

      function poll() {
        if (completed) return;
        const value = getter();
        if (value) {
          completed = true;
          window.clearTimeout(timeout);
          resolve(value);
          return;
        }
        window.setTimeout(poll, 50);
      }

      window.setTimeout(poll, 50);
    });
  }

  function getGa4ClientIdFromCookie() {
    const cookieValue = readCookie("_ga");
    const match = cookieValue && /^GA\d+\.\d+\.(\d+\.\d+)$/.exec(cookieValue);
    return match ? match[1] : undefined;
  }

  function getAttribution() {
    if (window.__ttgxAttribution && typeof window.__ttgxAttribution === "object") {
      return window.__ttgxAttribution;
    }
    return { landing_url: sanitizeUrl(window.location.href) };
  }

  function getFbc(attr) {
    const cookieValue = readCookie("_fbc");
    if (cookieValue) return cookieValue;
    if (attr && attr.fbc) return attr.fbc;
    return undefined;
  }

  async function resolveGaIdentifiers(shouldPoll) {
    if (cachedGaClientId && cachedGaSessionId) {
      return { gaClientId: cachedGaClientId, gaSessionId: cachedGaSessionId };
    }

    let gaClientId = cachedGaClientId || getGa4ClientIdFromCookie();
    let measurementId = getGa4MeasurementId();

    if (shouldPoll && !gaClientId && !measurementId) {
      await waitForValue(function () {
        gaClientId = getGa4ClientIdFromCookie();
        measurementId = getGa4MeasurementId();
        return gaClientId || measurementId;
      }, gaPollTimeoutMs);
    }

    let gaSessionId = cachedGaSessionId;
    if (measurementId && typeof window.gtag === "function") {
      const results = await Promise.all([
        gaClientId ? Promise.resolve(gaClientId) : getGa4Value(measurementId, "client_id"),
        gaSessionId ? Promise.resolve(gaSessionId) : getGa4Value(measurementId, "session_id"),
      ]);
      if (results[0] && clientIdPattern.test(results[0])) {
        gaClientId = results[0];
      }
      if (results[1]) {
        gaSessionId = results[1];
      }
    }

    if (!gaClientId) {
      gaClientId = getGa4ClientIdFromCookie();
    }

    if (gaClientId && clientIdPattern.test(gaClientId)) {
      cachedGaClientId = gaClientId;
    } else {
      gaClientId = undefined;
    }
    if (gaSessionId) {
      cachedGaSessionId = gaSessionId;
    }

    return { gaClientId: gaClientId, gaSessionId: gaSessionId };
  }

  async function fetchWithTimeout(url, options) {
    const controller = new AbortController();
    const timer = window.setTimeout(function () { controller.abort(); }, fetchTimeoutMs);
    try {
      return await fetch(url, Object.assign({}, options, { signal: controller.signal }));
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function saveCheckoutContext(waitForCookies) {
    if (!hasAnalyticsConsent()) return false;

    const attr = getAttribution();
    const gaPromise = resolveGaIdentifiers(Boolean(waitForCookies));
    const fbpPromise = waitForCookies
      ? waitForValue(function () { return readCookie("_fbp"); }, metaCookieWaitMs)
      : Promise.resolve(readCookie("_fbp"));

    const resolved = await Promise.all([gaPromise, fbpPromise]);
    const gaClientId = resolved[0].gaClientId;
    const gaSessionId = resolved[0].gaSessionId;
    const fbp = resolved[1];
    const fbc = getFbc(attr);

    if (!hasAnalyticsConsent()) return false;

    // Allow Meta-only or click-ID payloads when _ga is blocked by privacy tools
    const hasAnyIdentifier = Boolean(
      gaClientId || fbp || fbc || attr.gclid || attr.gbraid || attr.wbraid || attr.utm_source,
    );
    if (!hasAnyIdentifier) {
      return false;
    }

    const landingUrl = sanitizeUrl(attr.landing_url || window.location.href);
    const pageUrl = sanitizeUrl(window.location.href);

    lastSentIdentifiers = {
      ga_client_id: gaClientId,
      fbp: fbp,
      fbc: fbc,
    };

    const payload = {
      ga_client_id: gaClientId,
      ga_session_id: gaSessionId,
      fbp: fbp,
      fbc: fbc,
      gclid: attr.gclid,
      gbraid: attr.gbraid,
      wbraid: attr.wbraid,
      utm_source: attr.utm_source,
      utm_medium: attr.utm_medium,
      utm_campaign: attr.utm_campaign,
      utm_content: attr.utm_content,
      utm_term: attr.utm_term,
      landing_url: landingUrl,
      event_source_url: pageUrl,
    };

    const response = await fetchWithTimeout(endpoint, {
      method: "POST",
      mode: "cors",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error("Conversion context endpoint returned " + response.status);
    }
    return true;
  }

  // Graceful frontend opt-out purge hook invoked by consent.js stopAnalytics()
  window.__ttgxPurgeCorrelation = function () {
    const ids = lastSentIdentifiers || {
      ga_client_id: cachedGaClientId || getGa4ClientIdFromCookie(),
      fbp: readCookie("_fbp"),
      fbc: readCookie("_fbc"),
    };
    cachedGaClientId = undefined;
    cachedGaSessionId = undefined;
    lastSentIdentifiers = null;

    if (!optOutEndpoint || (!ids.ga_client_id && !ids.fbp && !ids.fbc)) return;
    void fetchWithTimeout(optOutEndpoint, {
      method: "POST",
      mode: "cors",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ids),
    }).catch(function () {
      // Backend purge endpoint finalized in H-06; fail gracefully on frontend.
    });
  };

  function startCheckoutJourney() {
    let shouldCapture = true;
    try {
      if (window.sessionStorage.getItem(captureStorageKey)) {
        // Still warm the in-memory GA cache for <5ms outbound click dispatch
        void resolveGaIdentifiers(false);
        return;
      }
      window.sessionStorage.setItem(captureStorageKey, "pending");
    } catch (_) {}

    void saveCheckoutContext(true)
      .then(function (saved) {
        if (!saved) shouldCapture = false;
      })
      .catch(function (error) {
        console.warn("Could not save initial checkout conversion context", error);
        shouldCapture = false;
      })
      .finally(function () {
        if (!shouldCapture) {
          try {
            window.sessionStorage.removeItem(captureStorageKey);
          } catch (_) {}
        }
      });
  }

  if (document.readyState === "complete") {
    startCheckoutJourney();
  } else {
    window.addEventListener("load", startCheckoutJourney, { once: true });
  }

  function isTabletopLink(anchor) {
    try {
      const url = new URL(anchor.href);
      return (
        url.protocol === "https:" &&
        url.hostname === "tabletop.events" &&
        url.pathname.startsWith(ttePrefix)
      );
    } catch (_) {
      return false;
    }
  }

  function isBadgeCheckoutLink(anchor) {
    try {
      const url = new URL(anchor.href);
      return url.pathname.includes("/badgetypes");
    } catch (_) {
      return false;
    }
  }

  function trackCheckoutIntent(anchor) {
    if (!hasAnalyticsConsent() || !isBadgeCheckoutLink(anchor)) return;

    const tier = anchor.dataset.badgeTier || "badges";
    const name = anchor.dataset.badgeName || anchor.getAttribute("aria-label") || "TTGX Badge";
    const parsedPrice = Number(anchor.dataset.badgePrice);
    const value = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : undefined;

    if (typeof window.fbq === "function") {
      const fbPayload = {
        content_name: name,
        content_category: "Badge",
        content_ids: [tier],
        currency: "USD",
      };
      if (value !== undefined) fbPayload.value = value;
      window.fbq("track", "InitiateCheckout", fbPayload);
    }

    if (Array.isArray(window.dataLayer)) {
      const gaPayload = {
        event: "begin_checkout",
        badge_tier: tier,
        badge_name: name,
        currency: "USD",
        link_url: anchor.href,
      };
      if (value !== undefined) gaPayload.value = value;
      window.dataLayer.push(gaPayload);
    }
  }

  document.addEventListener("click", function (event) {
    if (!hasAnalyticsConsent() || event.defaultPrevented || event.button !== 0) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a[href]");
    if (
      !(anchor instanceof HTMLAnchorElement) ||
      !isTabletopLink(anchor) ||
      anchor.hasAttribute("download")
    ) {
      return;
    }

    trackCheckoutIntent(anchor);

    const opensInNewContext =
      (anchor.target && anchor.target !== "_self") ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey;

    if (opensInNewContext) {
      void saveCheckoutContext(false).catch(function (error) {
        console.warn("Could not save checkout conversion context", error);
      });
      return;
    }

    event.preventDefault();
    const savePromise = saveCheckoutContext(false).catch(function (error) {
      console.warn("Could not save checkout conversion context", error);
    });
    const navigationTimeout = new Promise(function (resolve) {
      window.setTimeout(resolve, navigationWaitMs);
    });

    void Promise.race([savePromise, navigationTimeout]).finally(function () {
      window.location.assign(anchor.href);
    });
  });
})();
