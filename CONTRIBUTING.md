# Contributing to the TTGX Website

How to make common updates to `ttgexpo.com`.

## Branch, PR, and Merge Workflow

1. **Create a new branch from `main`:**
   ```bash
   git switch main
   git pull --ff-only origin main
   git switch -c <branch-name>
   ```
   (For example: `git switch -c update-exhibitor-links`. If you already have uncommitted edits sitting on `main`, running `git switch -c <branch-name>` moves them onto the new branch safely.)

2. **Validate, commit, and push your changes:**
   - Preview locally if needed with `hugo server -D`.
   - Run the validator and a production build:
     ```bash
     python3 scripts/validate_site.py
     hugo --panicOnWarning --gc --minify --environment production
     ```
   - Stage, commit, and push the branch:
     ```bash
     git status
     git add <files>
     git commit -m "Describe your change"
     git push -u origin <branch-name>
     ```

3. **Cut a Pull Request against `main`:**
   - Open the PR in GitHub, or run:
     ```bash
     gh pr create --base main --fill
     ```
   - `.github/workflows/pr-check.yaml` runs automatically to check data validation, a zero-warning Hugo build, SEO invariants, and internal links. For branches in this repo, it also posts a Cloudflare Workers preview URL comment on the PR.
   - If `main` moves ahead while your PR is open, rebase your branch to keep history linear:
     ```bash
     git fetch origin
     git rebase origin/main
     git push --force-with-lease
     ```

4. **Merge the PR (Squash and merge):**
   - After CI passes and the preview looks good, use **Squash and merge** on GitHub and click **Delete branch**, or run:
     ```bash
     gh pr merge --squash --delete-branch
     ```
   - Merging to `main` triggers `.github/workflows/hugo.yaml` to deploy the live site.

5. **Get back to square 1 on `main`:**
   ```bash
   git switch main
   git fetch --prune origin
   git pull --ff-only origin main
   git branch -D <branch-name>
   ```
   After a squash (or rebase) merge, `-D` is required because the merged commit has a new SHA on `main`. Make sure the PR is merged on GitHub before deleting the local branch.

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
