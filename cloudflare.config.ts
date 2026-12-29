import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "ttgexpo-web",
    compatibilityDate: "2026-12-29",
    // Keep workers.dev and preview URLs enabled for side-by-side testing while
    // GitHub Pages serves ttgexpo.com. On Jan 1 DNS cutover, attach ttgexpo.com
    // in the Cloudflare dashboard (or add `domains: ["ttgexpo.com"]` here).
    workersDev: true,
    previewUrls: true,
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
    },
    observability: {
      enabled: true,
      redactQueryString: true,
      logs: {
        enabled: true,
        headSamplingRate: 1,
      },
      traces: {
        enabled: true,
        headSamplingRate: 0.05,
      },
    },
  },
});
