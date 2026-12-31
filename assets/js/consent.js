(function () {
  const scriptEl = document.currentScript;
  const dataset = (scriptEl && scriptEl.dataset) || {};

  const allowedHosts = new Set(
    (dataset.allowedHosts || "ttgexpo.com,www.ttgexpo.com")
      .split(",")
      .map(function (h) { return h.trim().toLowerCase(); })
      .filter(Boolean),
  );
  const debugOverride = new URLSearchParams(window.location.search).get("ttgx_debug_analytics") === "1";
  const isAllowedHost = allowedHosts.has(window.location.hostname.toLowerCase()) || debugOverride;

  const gtmId = dataset.gtmId || "GTM-NXPDNVJ9";
  const metaPixelId = dataset.metaPixelId || "1646341093493858";
  const metricoolEnabled = dataset.metricoolEnabled === "true";
  const metricoolHash = dataset.metricoolHash || "a4819dfd430901a19998168d4484ef62";
  const regionLookupUrl = dataset.regionUrl || "https://api.country.is/";
  const conversionContextSrc = dataset.conversionContextSrc || "";
  const conversionContextIntegrity = dataset.conversionContextIntegrity || "";
  const correlatorUrl = dataset.correlatorUrl || "";
  const ttePrefix = dataset.ttePrefix || "/conventions/twin-cities-tabletop-games-expo/";

  window.__ttgxAnalyticsConfig = {
    correlatorUrl: correlatorUrl,
    ttePrefix: ttePrefix,
  };

  const consentStorageKey = "ttgx-analytics-consent";
  const consentSessionStorageKey = "ttgx-analytics-consent";
  const regionStorageKey = "ttgx-privacy-region-v2";
  const attributionSessionKey = "ttgx-attribution-session";
  const attributionLocalKey = "ttgx-attribution-v1";
  const regionTtlMs = 24 * 60 * 60 * 1000;
  const attributionTtlMs = 30 * 24 * 60 * 60 * 1000;
  const defaultOnCountries = new Set(["US"]);

  const deniedConsent = {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  };
  const grantedConsent = {
    analytics_storage: "granted",
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "granted",
  };

  let analyticsLoaded = false;
  let banner;
  let title;
  let message;
  let actions;
  let statusRegion;
  let settingsLink;
  let trackingEnabledByDefault = false;
  let userChoiceMade = false;
  let openedFromSettings = false;
  let geoLookupController;
  let memoryAttribution = null;

  function hasGlobalPrivacyControl() {
    return navigator.globalPrivacyControl === true;
  }

  function sanitizeUrlParams(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const allowed = new Set([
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
      const clean = new URL(parsed.origin + parsed.pathname);
      parsed.searchParams.forEach(function (val, key) {
        if (allowed.has(key.toLowerCase())) {
          clean.searchParams.set(key.toLowerCase(), val);
        }
      });
      return clean.toString();
    } catch (_) {
      return window.location.origin + window.location.pathname;
    }
  }

  function readAttributionFromStorage(storage, key) {
    try {
      const raw = storage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
        storage.removeItem(key);
        return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  // Synchronously capture UTMs, click IDs, frozen fbc, and landing_url BEFORE any async geo lookup.
  // Kept only in memory/sessionStorage until consent is granted; purged if denied or GPC active.
  function captureInitialAttribution() {
    const params = new URLSearchParams(window.location.search);
    const getParam = function (k) { return params.get(k) || undefined; };
    const incoming = {
      utm_source: getParam("utm_source"),
      utm_medium: getParam("utm_medium"),
      utm_campaign: getParam("utm_campaign"),
      utm_content: getParam("utm_content"),
      utm_term: getParam("utm_term"),
      fbclid: getParam("fbclid"),
      gclid: getParam("gclid"),
      gbraid: getParam("gbraid"),
      wbraid: getParam("wbraid"),
    };
    const hasCampaignSignal = Boolean(
      incoming.utm_source || incoming.fbclid || incoming.gclid || incoming.gbraid || incoming.wbraid,
    );

    const existing =
      memoryAttribution
      || readAttributionFromStorage(window.sessionStorage, attributionSessionKey)
      || readAttributionFromStorage(window.localStorage, attributionLocalKey);

    const now = Date.now();
    const cleanUrl = sanitizeUrlParams(window.location.href);
    let record;

    if (!existing || hasCampaignSignal) {
      const frozenFbc = incoming.fbclid
        ? "fb.1." + now + "." + incoming.fbclid
        : (existing && existing.fbc) || undefined;
      record = {
        landing_url: cleanUrl,
        referrer: document.referrer || (existing && existing.referrer) || undefined,
        utm_source: incoming.utm_source || undefined,
        utm_medium: incoming.utm_medium || undefined,
        utm_campaign: incoming.utm_campaign || undefined,
        utm_content: incoming.utm_content || undefined,
        utm_term: incoming.utm_term || undefined,
        fbclid: incoming.fbclid || undefined,
        fbc: frozenFbc,
        gclid: incoming.gclid || undefined,
        gbraid: incoming.gbraid || undefined,
        wbraid: incoming.wbraid || undefined,
        capturedAt: now,
        expiresAt: now + attributionTtlMs,
      };
    } else {
      record = existing;
    }

    memoryAttribution = record;
    window.__ttgxAttribution = record;
    return record;
  }

  function promoteAttributionToLocalStorage() {
    if (!memoryAttribution) return;
    try {
      window.sessionStorage.setItem(attributionSessionKey, JSON.stringify(memoryAttribution));
    } catch (_) {}
    try {
      window.localStorage.setItem(attributionLocalKey, JSON.stringify(memoryAttribution));
    } catch (_) {}
  }

  function clearAttributionStorage() {
    memoryAttribution = null;
    window.__ttgxAttribution = null;
    try {
      window.sessionStorage.removeItem(attributionSessionKey);
      window.sessionStorage.removeItem("ttgx-conversion-context-landing-url");
      window.sessionStorage.removeItem("ttgx-conversion-context-captured");
    } catch (_) {}
    try {
      window.localStorage.removeItem(attributionLocalKey);
    } catch (_) {}
  }

  function clearTrackingCookies() {
    const namesToClear = ["_ga", "_fbp", "_fbc"];
    document.cookie.split(";").forEach(function (part) {
      const name = part.split("=")[0].trim();
      if (name && (namesToClear.includes(name) || name.startsWith("_ga_"))) {
        const host = window.location.hostname;
        const parts = host.split(".");
        const domains = [host];
        if (parts.length >= 2) {
          domains.push("." + parts.slice(-2).join("."));
          domains.push("." + host);
        }
        document.cookie = name + "=; Max-Age=0; path=/; SameSite=Lax";
        domains.forEach(function (domain) {
          document.cookie = name + "=; Max-Age=0; path=/; domain=" + domain + "; SameSite=Lax";
        });
      }
    });
  }

  function getSavedConsent() {
    try {
      const saved = window.localStorage.getItem(consentStorageKey);
      if (saved) return saved;
    } catch (error) {
      console.warn("Could not read analytics consent", error);
    }
    try {
      return window.sessionStorage.getItem(consentSessionStorageKey);
    } catch (error) {
      console.warn("Could not read session analytics consent", error);
      return null;
    }
  }

  function saveConsent(value) {
    try {
      window.localStorage.setItem(consentStorageKey, value);
    } catch (error) {
      console.warn("Could not save analytics consent", error);
      try {
        window.sessionStorage.setItem(consentSessionStorageKey, value);
      } catch (sessionError) {
        console.warn("Could not save session analytics consent", sessionError);
      }
    }
  }

  function readCachedRegion() {
    try {
      const raw = window.localStorage.getItem(regionStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.region === "default-on" || parsed.region === "opt-in")) {
          if (!parsed.expiresAt || Date.now() < parsed.expiresAt) {
            return parsed.region;
          }
          window.localStorage.removeItem(regionStorageKey);
        }
      }
    } catch (_) {}
    try {
      const sessionRegion = window.sessionStorage.getItem(regionStorageKey);
      return sessionRegion === "default-on" || sessionRegion === "opt-in" ? sessionRegion : null;
    } catch (_) {
      return null;
    }
  }

  function writeCachedRegion(region) {
    const payload = JSON.stringify({ region: region, expiresAt: Date.now() + regionTtlMs });
    try {
      window.localStorage.setItem(regionStorageKey, payload);
    } catch (_) {
      try {
        window.sessionStorage.setItem(regionStorageKey, region);
      } catch (_) {}
    }
  }

  async function resolvePrivacyRegion() {
    const cachedRegion = readCachedRegion();
    if (cachedRegion) return cachedRegion;

    geoLookupController = new AbortController();
    const timeout = window.setTimeout(function () { geoLookupController.abort(); }, 3000);
    try {
      const response = await fetch(regionLookupUrl, {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: geoLookupController.signal,
      });
      if (!response.ok) {
        throw new Error("Country lookup returned " + response.status);
      }

      const result = await response.json();
      if (typeof result.country !== "string" || !/^[A-Z]{2}$/.test(result.country)) {
        throw new Error("Country lookup returned an invalid country code");
      }

      const region = defaultOnCountries.has(result.country) ? "default-on" : "opt-in";
      writeCachedRegion(region);
      return region;
    } finally {
      window.clearTimeout(timeout);
      geoLookupController = null;
    }
  }

  function appendScript(src, onload, onerror, integrity) {
    const script = document.createElement("script");
    script.async = true;
    script.src = src;
    if (integrity) {
      script.integrity = integrity;
      script.crossOrigin = "anonymous";
    }
    if (onload) script.addEventListener("load", onload, { once: true });
    if (onerror) script.addEventListener("error", onerror, { once: true });
    document.head.appendChild(script);
    return script;
  }

  function initializeGoogleTagManager() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
      window.dataLayer.push(arguments);
    };
    // Consent Mode v2 ordering: default denied -> gtm.start -> consent update -> gtm.js
    window.gtag("consent", "default", Object.assign({}, deniedConsent, { wait_for_update: 500 }));
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    window.gtag("consent", "update", grantedConsent);

    appendScript(
      "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(gtmId),
      null,
      function () {
        console.warn("Could not load Google Tag Manager");
      },
    );
  }

  function initializeMetaPixel() {
    if (window.fbq) {
      window.fbq("consent", "grant");
      return;
    }

    const fbq = function () {
      if (fbq.callMethod) {
        fbq.callMethod.apply(fbq, arguments);
      } else {
        fbq.queue.push(arguments);
      }
    };
    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = "2.0";
    window.fbq = fbq;
    window._fbq = fbq;
    fbq("init", metaPixelId);
    fbq("track", "PageView");
    appendScript("https://connect.facebook.net/en_US/fbevents.js", null, function () {
      console.warn("Could not load the Meta Pixel");
    });
  }

  function initializeMetricool() {
    if (!metricoolEnabled || !metricoolHash) return;
    appendScript(
      "https://tracker.metricool.com/resources/be.js",
      function () {
        if (window.ttgxAnalyticsConsent !== true) return;
        if (window.beTracker && typeof window.beTracker.t === "function") {
          window.beTracker.t({ hash: metricoolHash });
        } else {
          console.warn("Metricool loaded without its tracking API");
        }
      },
      function () {
        console.warn("Could not load Metricool");
      },
    );
  }

  function startAnalytics() {
    if (!isAllowedHost) return;
    promoteAttributionToLocalStorage();

    if (analyticsLoaded) {
      if (typeof window.gtag === "function") {
        window.gtag("consent", "update", grantedConsent);
      }
      if (typeof window.fbq === "function") {
        window.fbq("consent", "grant");
      }
      return;
    }

    analyticsLoaded = true;
    initializeGoogleTagManager();
    initializeMetaPixel();
    initializeMetricool();
    if (conversionContextSrc) {
      appendScript(
        conversionContextSrc,
        null,
        function () {
          console.warn("Could not load conversion context tracking");
        },
        conversionContextIntegrity,
      );
    }
  }

  function stopAnalytics() {
    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", deniedConsent);
    }
    if (typeof window.fbq === "function") {
      window.fbq("consent", "revoke");
    }
    if (typeof window.__ttgxPurgeCorrelation === "function") {
      try {
        window.__ttgxPurgeCorrelation();
      } catch (_) {}
    }
    clearTrackingCookies();
    clearAttributionStorage();
  }

  function createButton(label, className, onClick) {
    const button = document.createElement("button");
    button.className = className;
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
  }

  function addParagraph(text, parent) {
    const paragraph = document.createElement("p");
    paragraph.className = "ttgx-consent__message";
    paragraph.textContent = text;
    (parent || message).appendChild(paragraph);
  }

  function addMoreDetails(includeRegionLookup) {
    const details = document.createElement("details");
    details.className = "ttgx-consent__details";

    const summary = document.createElement("summary");
    summary.textContent = "Show more";

    const content = document.createElement("div");
    const toolsList = metricoolEnabled
      ? "Google Tag Manager, Meta Pixel, Metricool, and our conversion correlator"
      : "Google Tag Manager, Meta Pixel, and our conversion correlator";
    addParagraph(
      toolsList + " help us measure visits, campaigns, and badge-checkout activity. These tools may use identifiers for measurement. We don't show ads on this site.",
      content,
    );
    if (includeRegionLookup && regionLookupUrl.includes("country.is")) {
      addParagraph("If a regional lookup is needed, we send your IP address to Country.is to determine your country.", content);
    }

    details.append(summary, content);
    message.appendChild(details);
  }

  function announceStatus(text) {
    if (!statusRegion) return;
    statusRegion.textContent = "";
    window.setTimeout(function () {
      statusRegion.textContent = text;
    }, 30);
  }

  function getFocusableElements() {
    if (!banner) return [];
    return Array.from(
      banner.querySelectorAll('a[href], button:not([disabled]), summary, input:not([disabled]), [tabindex]:not([tabindex="-1"])'),
    ).filter(function (el) {
      return el.offsetParent !== null;
    });
  }

  function setPageInertForModal(isInert) {
    document.querySelectorAll(".ttgx-skip-link, .hextra-banner, .ttgx-incident-banner, .hextra-nav-container, main, footer").forEach(function (el) {
      el.inert = isInert;
    });
  }

  function hideBanner() {
    banner.hidden = true;
    banner.removeAttribute("aria-modal");
    document.documentElement.classList.remove("ttgx-consent-open");
    setPageInertForModal(false);
    if (settingsLink) settingsLink.setAttribute("aria-expanded", "false");
  }

  function restoreFocusIfFromSettings() {
    if (openedFromSettings && settingsLink) {
      settingsLink.focus({ preventScroll: true });
    }
    openedFromSettings = false;
  }

  function handleDialogKeydown(event) {
    if (banner.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      hideBanner();
      restoreFocusIfFromSettings();
      return;
    }
    if (event.key === "Tab" && openedFromSettings) {
      const focusables = getFocusableElements();
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === banner)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function renderBanner(mode) {
    title.textContent = "Your privacy choices";
    message.replaceChildren();
    actions.replaceChildren();
    addParagraph("We use analytics to improve the site and understand visits.");

    if (mode === "opt-out") {
      addParagraph("Optional tracking is on by default for U.S. visitors. You can turn it off here or anytime using Your Privacy Choices.");
      addMoreDetails(true);
      actions.appendChild(
        createButton("Turn off optional tracking", "ttgx-consent__button ttgx-consent__button--secondary", function () {
          chooseConsent(false);
        }),
      );
    } else if (mode === "enabled") {
      addParagraph("Tracking is on because you allowed it. You can turn it off anytime.");
      addMoreDetails(true);
      actions.appendChild(
        createButton("Turn off optional tracking", "ttgx-consent__button ttgx-consent__button--secondary", function () {
          chooseConsent(false);
        }),
      );
    } else if (mode === "gpc") {
      addParagraph("Your browser's Global Privacy Control signal is active, so optional tracking is off.");
      addMoreDetails(false);
      actions.appendChild(
        createButton("Keep optional tracking off", "ttgx-consent__button ttgx-consent__button--secondary", function () {
          chooseConsent(false);
        }),
      );
    } else {
      if (mode === "checking-failed") {
        addParagraph("We couldn't determine your country, so tracking is off until you allow it.");
        addMoreDetails(true);
      } else if (mode === "opt-in") {
        addParagraph("Tracking stays off until you allow it. You can change your choice anytime using Your Privacy Choices.");
        addMoreDetails(true);
      } else {
        addParagraph("Tracking is off. You can allow it or keep it off.");
        addMoreDetails(true);
      }
      actions.append(
        createButton("Reject optional", "ttgx-consent__button ttgx-consent__button--secondary", function () {
          chooseConsent(false);
        }),
        createButton("Allow optional tracking", "ttgx-consent__button ttgx-consent__button--primary", function () {
          chooseConsent(true);
        }),
      );
    }

    banner.hidden = false;
    document.documentElement.classList.add("ttgx-consent-open");
    if (openedFromSettings) {
      banner.setAttribute("aria-modal", "true");
      setPageInertForModal(true);
    } else {
      banner.removeAttribute("aria-modal");
      setPageInertForModal(false);
      announceStatus("Your privacy choices dialog is open.");
    }
    if (settingsLink) settingsLink.setAttribute("aria-expanded", "true");
  }

  function createBanner() {
    banner = document.createElement("section");
    banner.className = "ttgx-consent";
    banner.id = "privacy-choices";
    banner.tabIndex = -1;
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-labelledby", "ttgx-consent-title");
    banner.setAttribute("aria-describedby", "ttgx-consent-message");
    banner.hidden = true;

    const content = document.createElement("div");
    content.className = "ttgx-consent__content";

    title = document.createElement("h2");
    title.textContent = "Your privacy choices";
    title.className = "ttgx-consent__title";
    title.id = "ttgx-consent-title";

    const header = document.createElement("div");
    header.className = "ttgx-consent__header";
    const closeButton = createButton("×", "ttgx-consent__close", function () {
      hideBanner();
      restoreFocusIfFromSettings();
    });
    closeButton.setAttribute("aria-label", "Close privacy choices");
    header.append(title, closeButton);

    message = document.createElement("div");
    message.id = "ttgx-consent-message";
    actions = document.createElement("div");
    actions.className = "ttgx-consent__actions";

    statusRegion = document.createElement("div");
    statusRegion.id = "ttgx-consent-status";
    statusRegion.className = "hx:sr-only";
    statusRegion.setAttribute("aria-live", "polite");
    statusRegion.setAttribute("aria-atomic", "true");

    content.append(header, message, actions);
    banner.appendChild(content);
    banner.addEventListener("keydown", handleDialogKeydown);
    document.body.append(banner, statusRegion);
  }

  function chooseConsent(allowed) {
    userChoiceMade = true;
    if (geoLookupController) geoLookupController.abort();

    // Evaluate GPC live without permanently locking localStorage to denied
    if (allowed && hasGlobalPrivacyControl()) {
      window.ttgxAnalyticsConsent = false;
      stopAnalytics();
      renderBanner("gpc");
      banner.focus({ preventScroll: true });
      announceStatus("Global Privacy Control is active in your browser, so optional tracking remains off.");
      return;
    }

    window.ttgxAnalyticsConsent = allowed;
    trackingEnabledByDefault = false;
    saveConsent(allowed ? "granted" : "denied");
    if (allowed) {
      startAnalytics();
      announceStatus("Optional tracking enabled.");
    } else {
      stopAnalytics();
      announceStatus("Optional tracking turned off.");
    }
    hideBanner();
    restoreFocusIfFromSettings();
  }

  function applyRegion(region) {
    if (userChoiceMade) return;
    if (hasGlobalPrivacyControl()) {
      window.ttgxAnalyticsConsent = false;
      stopAnalytics();
      hideBanner();
      return;
    }

    const savedConsent = getSavedConsent();
    if (savedConsent === "denied") {
      window.ttgxAnalyticsConsent = false;
      clearAttributionStorage();
      hideBanner();
      return;
    }
    if (savedConsent === "granted") {
      window.ttgxAnalyticsConsent = true;
      startAnalytics();
      hideBanner();
      return;
    }

    if (region === "default-on") {
      window.ttgxAnalyticsConsent = true;
      trackingEnabledByDefault = true;
      saveConsent("default-on");
      startAnalytics();
      hideBanner();
      return;
    }

    window.ttgxAnalyticsConsent = false;
    try {
      window.sessionStorage.removeItem(attributionSessionKey);
    } catch (_) {}
    renderBanner(region ? "opt-in" : "checking-failed");
  }

  function openSettings() {
    openedFromSettings = true;
    if (hasGlobalPrivacyControl()) {
      renderBanner("gpc");
    } else if (window.ttgxAnalyticsConsent === true) {
      renderBanner(trackingEnabledByDefault ? "opt-out" : "enabled");
    } else {
      renderBanner("off");
    }
    banner.focus({ preventScroll: true });
  }

  async function determineRegion() {
    if (userChoiceMade) return;
    try {
      const region = await resolvePrivacyRegion();
      applyRegion(region);
    } catch (error) {
      if (userChoiceMade) return;
      console.warn("Could not determine the visitor's privacy region", error);
      applyRegion(null);
    }
  }

  function initialize() {
    window.ttgxAnalyticsConsent = false;
    createBanner();

    settingsLink = document.getElementById("ttgx-cookie-settings");
    if (settingsLink) {
      settingsLink.addEventListener("click", function (event) {
        event.preventDefault();
        openSettings();
      });
    }

    if (!isAllowedHost) {
      return;
    }

    // Evaluate GPC live without permanently writing "denied" to localStorage
    if (hasGlobalPrivacyControl()) {
      clearAttributionStorage();
      return;
    }

    captureInitialAttribution();

    const savedConsent = getSavedConsent();
    if (savedConsent === "denied") {
      clearAttributionStorage();
      return;
    }
    if (savedConsent === "granted") {
      window.ttgxAnalyticsConsent = true;
      startAnalytics();
      return;
    }

    const cachedRegion = readCachedRegion();
    if (savedConsent === "default-on" && cachedRegion === "default-on") {
      window.ttgxAnalyticsConsent = true;
      trackingEnabledByDefault = true;
      startAnalytics();
      hideBanner();
      return;
    }

    void determineRegion();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
