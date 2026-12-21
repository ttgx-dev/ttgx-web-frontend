# Contributing to the TTGX Website

How to make common updates to `ttgexpo.com`.

## Adding a New Exhibitor

1. Prepare the images:
   - Use `.webp` or transparent `.png`, `<= 1200px` wide and `< 500 KB`.
   - Use lowercase kebab-case filenames with no spaces (for example, `logo.png` or `game-cover.webp`).
   - Optionally run `python3 scripts/optimize_images.py path/to/images/` to resize and compress images.
2. Scaffold the exhibitor bundle:
   ```bash
   python3 scripts/new_exhibitor.py \
     --title "My Studio Games" \
     --website "https://mystudiogames.com" \
     --description "Short 1-2 sentence summary for SEO and previews." \
     --category "Hobby & Strategy" \
     --logo "path/to/logo.png"
   ```
   This creates `assets/exhibitors/<slug>/exhibitor.yaml` and copies the logo into the same folder. Add their bio, socials, and featured games to `exhibitor.yaml`.
3. Validate and open a PR:
   - Run `python3 scripts/validate_site.py` and `hugo --panicOnWarning --gc --minify`.
   - Open a Pull Request against `main` (CI checks run automatically).
4. Without a local setup, you can open a GitHub Issue using the New Exhibitor Submission form (`.github/ISSUE_TEMPLATE/new-exhibitor.yml`).

## Posting a News Announcement

```bash
hugo new news/2027/02/my-announcement.md
```
- Update `title`, `description`, `date`, and set `draft: false` when ready to publish.
- Keep `toc: false` and `type: blog`.
- Avoid raw HTML in Markdown (`markup.goldmark.renderer.unsafe` is `false`); use standard Markdown and site shortcodes (`callout`, `badge-cta`, `newsletter`, `asset-image`).

## Updating Dates, Prices, or the Announcement Banner

- Site-wide event facts and deadlines live in `data/event.yaml`.
- The top announcement bar is controlled by `phases.<phase>` in `data/event.yaml` (with a fallback in `hugo.yaml`). Keep banner text under ~75 characters so it stays readable on mobile, and bump the banner key when changing the message.
- Badge tiers and pricing live in `data/badges.json`. Make sure no `validThrough` timestamps are expired.
- For an urgent site-wide notice, set `incidentBanner.enabled: true` in `data/event.yaml`.

## Pre-Merge Checklist

- [ ] `python3 scripts/validate_site.py` exits with `0`
- [ ] `hugo --panicOnWarning --gc --minify --environment production` exits with `0`
- [ ] All external URLs use `https://` (no `http://` links or UTM share parameters)
- [ ] Heading levels do not skip (`h1` -> `h2` -> `h3`)
- [ ] New images are `< 500 KB` with lowercase kebab-case filenames
- [ ] YouTube embeds use only the 11-character video ID in `exhibitor.yaml`
