(function () {
  const endpoint = "https://ttgx-conversion-correlator-3b22vat2gq-uc.a.run.app/api/conversion-context";
  const clientIdPattern = /^\d+\.\d+$/;
  const measurementIdPattern = /^G-[A-Z0-9]+$/;
  const landingUrlStorageKey = "ttgx-conversion-context-landing-url";
  const captureStorageKey = "ttgx-conversion-context-captured";
  const navigationWaitMs = 300;
  const gaValueTimeoutMs = 1500;
  const metaCookieWaitMs = 1000;

  function hasAnalyticsConsent() {
    return window.ttgxAnalyticsConsent === true;
  }

  function getGa4MeasurementId() {
    for (const command of window.dataLayer || []) {
      if (command && command[0] === "config"
        && typeof command[1] === "string"
        && measurementIdPattern.test(command[1])) {
        return command[1];
      }
    }

    return Object.keys(window.google_tag_manager || {})
      .find((tagId) => measurementIdPattern.test(tagId));
  }

  function getGa4Value(measurementId, field) {
    return new Promise((resolve) => {
      let completed = false;
      const timeout = window.setTimeout(() => {
        completed = true;
        resolve(undefined);
      }, gaValueTimeoutMs);

      window.gtag("get", measurementId, field, (value) => {
        if (completed) return;
        completed = true;
        window.clearTimeout(timeout);
        resolve(typeof value === "string" || typeof value === "number"
          ? String(value)
          : undefined);
      });
    });
  }

  function readCookie(name) {
    const prefix = `${encodeURIComponent(name)}=`;
    for (const part of document.cookie.split(";")) {
      const cookie = part.trim();
      if (cookie.startsWith(prefix)) {
        try {
          return decodeURIComponent(cookie.slice(prefix.length)) || undefined;
        } catch {
          return undefined;
        }
      }
    }
    return undefined;
  }

  function waitForCookie(name, timeoutMs) {
    const cookieValue = readCookie(name);
    if (cookieValue) return Promise.resolve(cookieValue);

    return new Promise((resolve) => {
      let completed = false;
      const timeout = window.setTimeout(() => {
        completed = true;
        resolve(undefined);
      }, timeoutMs);

      function checkCookie() {
        if (completed) return;

        const value = readCookie(name);
        if (value) {
          completed = true;
          window.clearTimeout(timeout);
          resolve(value);
          return;
        }

        window.setTimeout(checkCookie, 50);
      }

      window.setTimeout(checkCookie, 50);
    });
  }

  function getFbc(landingUrl) {
    const cookieValue = readCookie("_fbc");
    if (cookieValue) return cookieValue;

    try {
      const fbclid = new URL(landingUrl).searchParams.get("fbclid");
      return fbclid ? `fb.1.${Date.now()}.${fbclid}` : undefined;
    } catch {
      return undefined;
    }
  }

  function getGa4ClientIdFromCookie() {
    const cookieValue = readCookie("_ga");
    const match = cookieValue && /^GA\d+\.\d+\.(\d+\.\d+)$/.exec(cookieValue);
    return match ? match[1] : undefined;
  }

  function getJourneyLandingUrl() {
    try {
      const savedUrl = window.sessionStorage.getItem(landingUrlStorageKey);
      if (savedUrl) return savedUrl;

      const landingUrl = window.location.href;
      window.sessionStorage.setItem(landingUrlStorageKey, landingUrl);
      return landingUrl;
    } catch (error) {
      console.warn("Could not preserve the checkout landing URL", error);
      return window.location.href;
    }
  }

  async function saveCheckoutContext(landingUrl, waitForMetaPixelCookie = false) {
    if (!hasAnalyticsConsent()) return false;

    const measurementId = getGa4MeasurementId();
    let gaClientId = getGa4ClientIdFromCookie();
    let gaSessionId;
    const fbpPromise = waitForMetaPixelCookie
      ? waitForCookie("_fbp", metaCookieWaitMs)
      : Promise.resolve(readCookie("_fbp"));

    if (measurementId && typeof window.gtag === "function") {
      const [gtagClientId, sessionId] = await Promise.all([
        gaClientId
          ? Promise.resolve(undefined)
          : getGa4Value(measurementId, "client_id"),
        getGa4Value(measurementId, "session_id"),
      ]);
      if (gtagClientId && clientIdPattern.test(gtagClientId)) {
        gaClientId = gtagClientId;
      }
      gaSessionId = sessionId;
    }

    const fbp = await fbpPromise;
    if (!hasAnalyticsConsent()) return false;
    if (!gaClientId) {
      console.warn("Skipping checkout context: no GA4 client ID found in the _ga cookie or gtag API");
      return false;
    }
    if (!clientIdPattern.test(gaClientId)) {
      console.warn("Skipping checkout context: GA4 returned a client ID in an unsupported format");
      return false;
    }

    const pageUrl = window.location.href;
    const response = await fetch(endpoint, {
      method: "POST",
      mode: "cors",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ga_client_id: gaClientId,
        ga_session_id: gaSessionId,
        fbp,
        fbc: getFbc(landingUrl),
        landing_url: landingUrl,
        event_source_url: pageUrl,
      }),
    });

    if (!response.ok) {
      throw new Error(`Conversion context endpoint returned ${response.status}`);
    }
    return true;
  }

  function startCheckoutJourney() {
    let shouldCapture = true;
    try {
      if (window.sessionStorage.getItem(captureStorageKey)) return;
      window.sessionStorage.setItem(captureStorageKey, "pending");
    } catch (error) {
      console.warn("Could not track checkout context capture in session storage", error);
    }

    void saveCheckoutContext(getJourneyLandingUrl(), true)
      .then((saved) => {
        if (!saved) shouldCapture = false;
      })
      .catch((error) => {
        console.warn("Could not save initial checkout conversion context", error);
        shouldCapture = false;
      })
      .finally(() => {
        if (!shouldCapture) {
          try {
            window.sessionStorage.removeItem(captureStorageKey);
          } catch (error) {
            console.warn("Could not reset checkout context capture state", error);
          }
        }
      });
  }

  const journeyLandingUrl = getJourneyLandingUrl();
  if (document.readyState === "complete") {
    startCheckoutJourney();
  } else {
    window.addEventListener("load", startCheckoutJourney, { once: true });
  }

  function isTabletopLink(anchor) {
    try {
      const url = new URL(anchor.href);
      return url.hostname === "tabletop.events"
        && url.pathname.startsWith("/conventions/twin-cities-tabletop-games-expo/");
    } catch {
      return false;
    }
  }

  function isBadgeCheckoutLink(anchor) {
    try {
      const url = new URL(anchor.href);
      return url.pathname.includes("/badgetypes");
    } catch {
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

  document.addEventListener("click", (event) => {
    if (!hasAnalyticsConsent() || event.defaultPrevented || event.button !== 0) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a[href]");
    if (!(anchor instanceof HTMLAnchorElement) || !isTabletopLink(anchor)
      || anchor.hasAttribute("download")) {
      return;
    }

    trackCheckoutIntent(anchor);

    const opensInNewContext = (anchor.target && anchor.target !== "_self")
      || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

    if (opensInNewContext) {
      void saveCheckoutContext(journeyLandingUrl).catch((error) => {
        console.warn("Could not save checkout conversion context", error);
      });
      return;
    }

    event.preventDefault();
    const savePromise = saveCheckoutContext(journeyLandingUrl).catch((error) => {
      console.warn("Could not save checkout conversion context", error);
    });
    const navigationTimeout = new Promise((resolve) => {
      window.setTimeout(resolve, navigationWaitMs);
    });

    void Promise.race([savePromise, navigationTimeout])
      .finally(() => window.location.assign(anchor.href));
  });
})();
