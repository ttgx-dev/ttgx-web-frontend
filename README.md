# Twin Cities Tabletop Games Expo (TTGX) — Website (`ttgexpo.com`)

Static marketing, exhibitor, and attendee website for **Twin Cities Tabletop Games Expo (TTGX)**, operated by **Trove Expo Group, LLC**.

Built with **Hugo Extended `0.152.2`** and the **Hextra** theme (Tailwind CSS v4), deployed automatically to GitHub Pages from `main`.

## 5-Minute Local Setup

### Prerequisites
- **Hugo Extended `0.152.2`** (`hugo version` must show `+extended`)
- **Python 3.10+** (used for zero-dependency site validation — no `pip install` needed)
- **Git** (with submodules initialized for `themes/hextra`)

### Clone & Run Locally
```bash
git clone --recurse-submodules https://github.com/trove-expo-group/ttgx-web-frontend.git
cd ttgx-web-frontend

# Start live local dev server (analytics/tracking are automatically disabled off production)
hugo server -D
```

### Validate & Build Before Opening a PR
```bash
# 1. Run zero-dependency schema, link, deadline & hygiene checks
python3 scripts/validate_site.py

# 2. Verify a clean zero-warning production build
hugo --panicOnWarning --gc --minify --environment production
```

## Project Architecture

| Path | Purpose |
| :--- | :--- |
| `hugo.yaml` | Site config, primary navigation menu, banner, and Goldmark safety settings (`unsafe: false`) |
| `data/event.yaml` | Single source of truth for dates, venue, refund rules, Early Bird deadline, sponsors, analytics config, and fast-toggle `incidentBanner` |
| `data/badges.json` | Badge tiers, pricing, benefits, merch mockups, and JSON-LD `schemaOffers` |
| `data/exhibitors.json` | Exhibitor directory (bios, logos, websites, socials, games, YouTube IDs) |
| `assets/css/tokens.css` | TTGX brand design tokens (`--ttgx-*` + Hextra `--primary-*` bridge) |
| `assets/css/custom.css` | Component, layout, and accessibility styles |
| `assets/js/` | Hugo-piped, minified, SRI-fingerprinted scripts (`consent.js`, `conversion-context.js`, `early-bird.js`, `youtube-facade.js`, `schedule-filter.js`) |
| `layouts/` | Semantic HTML overrides, shortcodes, branded `404.html`, and accessibility/SEO partials |
| `schemas/` | JSON schemas documenting `data/exhibitors.json` and `data/badges.json` |
| `scripts/` | `validate_site.py`, `new_exhibitor.py`, and `optimize_images.py` |

## Emergency Operations

### Post a Live Incident / Outage Banner (~45s deploy)
Edit `incidentBanner` in `data/event.yaml`, set `enabled: true`, `severity: "warning"` (or `"critical"`), and `message`, then merge to `main`. GitHub Actions deploys within ~45 seconds.

### Publish Read-Only Event Schedule Fallback
Export the Tabletop.Events schedule into `data/schedule.json` (`{ "exportedAt": "...", "events": [...] }`) and include `{{< event-schedule >}}` on `/events/`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for step-by-step non-developer playbooks (adding exhibitors, posting news, updating prices/dates, and optimizing images).
