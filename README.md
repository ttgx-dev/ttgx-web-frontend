# Twin Cities Tabletop Games Expo (TTGX) Website (`ttgexpo.com`)

Website for **Twin Cities Tabletop Games Expo (TTGX)**, run by Trove Expo Group, LLC.

Built with Hugo Extended `0.152.2` and the Hextra theme, deployed to GitHub Pages from `main`.

## Local Setup

### Prerequisites
- Hugo Extended `0.152.2` (`hugo version` should show `+extended`)
- Python 3.10+ (for `scripts/validate_site.py`, no extra packages needed)
- Git (with submodules initialized for `themes/hextra`)

### Clone & Run Locally
```bash
git clone --recurse-submodules https://github.com/ttgx-dev/ttgx-web-frontend.git
cd ttgx-web-frontend

# Start local dev server (analytics stay disabled off production)
hugo server -D
```

### Validate & Build Before Opening a PR
```bash
# Run data, link, deadline, and asset checks
python3 scripts/validate_site.py

# Verify a clean production build
hugo --panicOnWarning --gc --minify --environment production
```

## Project Layout

| Path | Purpose |
| :--- | :--- |
| `hugo.yaml` | Site config, primary nav menu, banner, and Goldmark renderer settings (`unsafe: false`) |
| `data/event.yaml` | Dates, venue, refund rules, Early Bird deadline, sponsors, analytics config, and `incidentBanner` toggle |
| `data/badges.json` | Badge tiers, pricing, benefits, merch images, and JSON-LD `schemaOffers` |
| `assets/exhibitors/<slug>/` | Per-exhibitor YAML records, logos, and game images |
| `assets/css/tokens.css` | Brand design tokens and self-hosted fonts |
| `assets/css/custom.css` | Custom component, layout, and accessibility styles |
| `assets/js/` | Hugo-piped scripts (`consent.js`, `conversion-context.js`, `early-bird.js`, `exhibitor-filter.js`, `youtube-facade.js`, `schedule-filter.js`) |
| `layouts/` | Page templates, shortcodes, `404.html`, and SEO/schema partials |
| `schemas/` | JSON schemas for `data/badges.json` and exhibitor records |
| `scripts/` | `validate_site.py`, `new_exhibitor.py`, `optimize_images.py`, and `scheduled_updates.py` |

## Operational Notes

### Live Alert / Outage Banner
Edit `incidentBanner` in `data/event.yaml` (`enabled: true`, `severity: "warning"` or `"critical"`, plus `message`) and merge to `main`. GitHub Actions deploys automatically.

### Static Event Schedule Fallback
Export the Tabletop.Events schedule into `data/schedule.json` (`{ "exportedAt": "...", "events": [...] }`) and include `{{< event-schedule >}}` on `/events/`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for instructions on adding exhibitors, posting news updates, updating dates/prices, and optimizing images.
