# Contributing to the TTGX Website

This guide covers common updates for organizers and maintainers—even if you don't write code every day.

## Playbook 1: Adding a New Exhibitor

1. **Prepare the images:**
   - Preferred format: `.webp` or transparent `.png`, `<= 1200px` wide, `< 500 KB`.
   - Use lowercase kebab-case filenames with **no spaces** (e.g., `my-studio-logo.webp`).
   - Run `python3 scripts/optimize_images.py path/to/images/` to resize and compress images automatically.
2. **Scaffold the exhibitor entry:**
   ```bash
   python3 scripts/new_exhibitor.py \
     --title "My Studio Games" \
     --website "https://mystudiogames.com" \
     --image "images/exhibitors/my-studio-games.webp" \
     --description "Short 1-2 sentence summary for SEO and previews."
   ```
   This adds the structured entry to `data/exhibitors.json` AND creates `content/exhibitors/details/<slug>/index.md`.
3. **Verify & submit PR:**
   - Run `python3 scripts/validate_site.py` and `hugo --panicOnWarning --gc --minify`.
   - Open a Pull Request against `main` (CI runs automatically).
4. **No local setup?** Open a GitHub Issue using the **New Exhibitor Submission** form (`.github/ISSUE_TEMPLATE/new-exhibitor.yml`).

## Playbook 2: Posting a News Announcement

```bash
hugo new news/2027/02/my-announcement.md
```
- Update `title`, `description`, `date`, and flip `draft: false` when ready to publish.
- Keep `toc: false` and `type: blog`.
- Never paste raw HTML into Markdown (`markup.goldmark.renderer.unsafe` is `false`); use standard Markdown and TTGX shortcodes (`callout`, `badge-cta`, `newsletter`, `asset-image`).

## Playbook 3: Updating Dates, Prices, or Announcement Banner

- **Site-wide event facts & deadlines:** Edit `data/event.yaml`.
- **Top announcement bar:** Edit `params.banner.message` in `hugo.yaml` (keep under ~75 characters so it fits on 1–2 lines on mobile) and bump `params.banner.key` so returning visitors see the new message.
- **Badge tiers & pricing:** Edit `data/badges.json` and check that no `validThrough` dates are expired.
- **Live alert / outage notice:** Toggle `incidentBanner.enabled: true` in `data/event.yaml`.

## Playbook 4: Accessibility & Quality Checklist

Before merging any PR, confirm:
- [ ] `python3 scripts/validate_site.py` exits with `0` (zero errors).
- [ ] `hugo --panicOnWarning --gc --minify --environment production` exits with `0`.
- [ ] All external URLs use `https://` (no `http://` links or UTM share junk).
- [ ] Heading levels do not skip (`h1` → `h2` → `h3`).
- [ ] New images are `< 500 KB` with lowercase kebab-case filenames.
- [ ] New YouTube videos use only the 11-character video ID in `data/exhibitors.json` (rendered via privacy-preserving facade).
