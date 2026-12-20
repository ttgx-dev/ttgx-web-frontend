#!/usr/bin/env python3
"""
Zero-dependency site validator for Twin Cities Tabletop Games Expo (TTGX).

Runs on standard Python 3 (Ubuntu GitHub Actions runners and local dev machines)
with no third-party packages required.

Checks:
  1. JSON syntax and required fields in data/exhibitors.json & data/badges.json
  2. Structural & deadline checks in data/event.yaml and badges.json (validThrough / earlyBird)
  3. Unique exhibitor slugs & 1:1 matching content/exhibitors/details/<slug>/index.md pages
  4. All referenced exhibitor, game, and badge merch images exist in assets/ or page bundles
  5. Strict 11-char YouTube ID regex validation
  6. HTTPS enforcement across data/ URLs (fails on cleartext http:// links)
  7. Asset hygiene (flags oversized assets and warns on legacy filenames with spaces)
  8. Stale exhibitor count detection across content/ and hugo.yaml
"""

from __future__ import annotations

import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ASSETS_DIR = ROOT / "assets"
CONTENT_DIR = ROOT / "content"
DETAILS_DIR = CONTENT_DIR / "exhibitors" / "details"

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
YOUTUBE_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
EXHIBITOR_COUNT_RE = re.compile(r"\b(\d+)\+\s+(?:exhibitors|publishers)\b", re.IGNORECASE)

ASSET_WARN_BYTES = 500 * 1024
ASSET_FAIL_BYTES = 5 * 1024 * 1024

errors: list[str] = []
warnings: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)


def warn(msg: str) -> None:
    warnings.append(msg)


def parse_iso_dt(value: str) -> dt.datetime | None:
    try:
        parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed
    except ValueError:
        return None


def resolve_asset(rel_path: str, page_dir: Path | None = None) -> Path | None:
    cleaned = rel_path.lstrip("/")
    if page_dir is not None:
        candidate = page_dir / cleaned
        if candidate.is_file():
            return candidate
    candidate = ASSETS_DIR / cleaned
    if candidate.is_file():
        return candidate
    static_candidate = ROOT / "static" / cleaned
    if static_candidate.is_file():
        return static_candidate
    return None


def check_https(url: str, context: str) -> None:
    if not isinstance(url, str) or not url.strip():
        err(f"{context}: URL is empty")
        return
    if url.startswith("http://"):
        err(f"{context}: cleartext http:// URL not allowed ({url})")
    elif not url.startswith("https://"):
        err(f"{context}: external URL must start with https:// ({url})")


def validate_event_yaml() -> dict[str, str]:
    event_path = DATA_DIR / "event.yaml"
    if not event_path.is_file():
        err("Missing data/event.yaml")
        return {}

    text = event_path.read_text(encoding="utf-8")
    extracted: dict[str, str] = {}

    # Check required top-level sections
    for key in ("name:", "shortName:", "organizerName:", "dates:", "earlyBird:", "links:", "sponsors:"):
        if not re.search(rf"(?m)^{re.escape(key)}", text):
            err(f"data/event.yaml missing required key '{key.rstrip(':')}'")

    # Check earlyBird active/deadline
    eb_block_match = re.search(r"(?ms)^earlyBird:\n((?:  [^\n]*\n?)+)", text)
    if eb_block_match:
        eb_block = eb_block_match.group(1)
        active_m = re.search(r"(?m)^\s+active:\s*(true|false)", eb_block)
        deadline_m = re.search(r'(?m)^\s+deadline:\s*["\']?([^"\'\n]+)["\']?', eb_block)
        if active_m and deadline_m:
            is_active = active_m.group(1).strip() == "true"
            deadline_str = deadline_m.group(1).strip()
            extracted["earlyBird.deadline"] = deadline_str
            parsed = parse_iso_dt(deadline_str)
            if parsed is None:
                err(f"data/event.yaml earlyBird.deadline is not valid ISO-8601: {deadline_str}")
            elif is_active and dt.datetime.now(dt.timezone.utc) > parsed:
                err(
                    f"data/event.yaml earlyBird.active is still true after deadline {deadline_str}! "
                    "Run the post-Early-Bird cutover."
                )

    # Check links block for cleartext http://
    for idx, line in enumerate(text.splitlines(), start=1):
        if "http://" in line and not line.strip().startswith("#"):
            err(f"data/event.yaml:{idx}: cleartext http:// URL found")

    return extracted


def validate_badges() -> None:
    badges_path = DATA_DIR / "badges.json"
    if not badges_path.is_file():
        err("Missing data/badges.json")
        return

    try:
        badges = json.loads(badges_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        err(f"data/badges.json invalid JSON: {exc}")
        return

    if not isinstance(badges, dict):
        err("data/badges.json must be a JSON object")
        return

    required_tiers = ("one_day", "three_day_base", "three_day_deluxe", "three_day_all_in")
    for tier in required_tiers:
        if tier not in badges:
            err(f"data/badges.json missing required tier '{tier}'")

    now_utc = dt.datetime.now(dt.timezone.utc)

    for tier_id, tier in badges.items():
        ctx = f"data/badges.json[{tier_id}]"
        if not isinstance(tier, dict):
            err(f"{ctx} must be an object")
            continue
        for field in ("name", "price", "priceNumeric", "benefits", "ctaText", "url", "schemaOffers"):
            if field not in tier:
                err(f"{ctx} missing required field '{field}'")

        if "url" in tier:
            check_https(tier["url"], f"{ctx}.url")

        if "priceNumeric" in tier and not isinstance(tier["priceNumeric"], (int, float)):
            err(f"{ctx}.priceNumeric must be numeric")

        for idx, merch in enumerate(tier.get("merchImages", [])):
            img_path = merch.get("image", "")
            if not resolve_asset(img_path):
                err(f"{ctx}.merchImages[{idx}]: missing image '{img_path}'")

        for idx, offer in enumerate(tier.get("schemaOffers", [])):
            octx = f"{ctx}.schemaOffers[{idx}]"
            if "url" in offer:
                check_https(offer["url"], f"{octx}.url")
            valid_through = offer.get("validThrough")
            if valid_through:
                parsed = parse_iso_dt(valid_through)
                if parsed is None:
                    err(f"{octx}.validThrough invalid ISO-8601: {valid_through}")
                elif now_utc > parsed:
                    err(f"{octx}.validThrough ({valid_through}) has expired!")


def validate_exhibitors() -> int:
    exhibitors_path = DATA_DIR / "exhibitors.json"
    if not exhibitors_path.is_file():
        err("Missing data/exhibitors.json")
        return 0

    try:
        exhibitors = json.loads(exhibitors_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        err(f"data/exhibitors.json invalid JSON: {exc}")
        return 0

    if not isinstance(exhibitors, list) or len(exhibitors) == 0:
        err("data/exhibitors.json must be a non-empty JSON array")
        return 0

    seen_slugs: set[str] = set()
    required_fields = (
        "title",
        "slug",
        "image",
        "link",
        "description",
        "descriptionHtml",
        "websiteLabel",
        "website",
    )

    for idx, ex in enumerate(exhibitors):
        ctx = f"data/exhibitors.json[{idx}]"
        if not isinstance(ex, dict):
            err(f"{ctx} must be an object")
            continue

        slug = ex.get("slug", "")
        ctx = f"exhibitor '{slug or idx}'"

        for field in required_fields:
            val = ex.get(field)
            if not isinstance(val, str) or not val.strip():
                err(f"{ctx} missing or empty required field '{field}'")

        if slug:
            if not SLUG_RE.match(slug):
                err(f"{ctx}: slug must be lowercase kebab-case")
            if slug in seen_slugs:
                err(f"{ctx}: duplicate slug '{slug}'")
            seen_slugs.add(slug)

            expected_link = f"/exhibitors/details/{slug}/"
            if ex.get("link") != expected_link:
                err(f"{ctx}: link '{ex.get('link')}' does not match '{expected_link}'")

            detail_page = DETAILS_DIR / slug / "index.md"
            if not detail_page.is_file():
                err(f"{ctx}: missing matching page {detail_page.relative_to(ROOT)}")

        if ex.get("website"):
            check_https(ex["website"], f"{ctx}.website")

        yt = ex.get("youtube", "")
        if yt and not YOUTUBE_RE.match(yt):
            err(f"{ctx}.youtube: invalid YouTube video ID '{yt}'")

        logo_path = ex.get("image", "")
        if logo_path:
            resolved = resolve_asset(logo_path, DETAILS_DIR / slug if slug else None)
            if not resolved:
                err(f"{ctx}.image: missing image '{logo_path}'")

        for s_idx, social in enumerate(ex.get("socials", [])):
            s_link = social.get("link", "")
            check_https(s_link, f"{ctx}.socials[{s_idx}].link")
            if "utm_" in s_link:
                warn(f"{ctx}.socials[{s_idx}].link contains UTM share parameters ({s_link})")

        for g_idx, game in enumerate(ex.get("games", [])):
            gctx = f"{ctx}.games[{g_idx}]"
            if not game.get("title"):
                err(f"{gctx}: missing title")
            if game.get("link"):
                check_https(game["link"], f"{gctx}.link")
            g_img = game.get("image", "")
            if g_img:
                resolved = resolve_asset(g_img, DETAILS_DIR / slug if slug else None)
                if not resolved:
                    err(f"{gctx}.image: missing image '{g_img}'")
            if "imageStyle" in game:
                warn(f"{gctx}: contains deprecated inline 'imageStyle' attribute")

    # Ensure no orphan exhibitor detail directories exist
    if DETAILS_DIR.is_dir():
        for child in sorted(DETAILS_DIR.iterdir()):
            if child.is_dir() and (child / "index.md").is_file():
                if child.name not in seen_slugs:
                    err(f"Orphan exhibitor page found without data/exhibitors.json entry: {child.relative_to(ROOT)}")

    return len(exhibitors)


def validate_assets() -> None:
    if not ASSETS_DIR.is_dir():
        return
    image_exts = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
    for path in sorted(ASSETS_DIR.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in image_exts:
            continue
        rel = path.relative_to(ROOT).as_posix()
        size = path.stat().st_size
        if " " in path.name:
            warn(f"Asset filename contains spaces (prefer kebab-case): {rel}")
        if size > ASSET_FAIL_BYTES:
            err(f"Asset exceeds 5 MB hard budget ({size // 1024} KB): {rel}")
        elif size > ASSET_WARN_BYTES:
            warn(f"Asset exceeds 500 KB target budget ({size // 1024} KB): {rel}")


def validate_stale_counts(exhibitor_count: int) -> None:
    if exhibitor_count <= 0:
        return
    targets = list(CONTENT_DIR.rglob("*.md")) + [ROOT / "hugo.yaml"]
    for path in targets:
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for match in EXHIBITOR_COUNT_RE.finditer(text):
            claimed = int(match.group(1))
            if claimed > exhibitor_count:
                err(
                    f"{path.relative_to(ROOT)}: claims '{match.group(0)}' "
                    f"but data/exhibitors.json only has {exhibitor_count} entries"
                )


def main() -> int:
    validate_event_yaml()
    validate_badges()
    exhibitor_count = validate_exhibitors()
    validate_assets()
    validate_stale_counts(exhibitor_count)

    print(f"TTGX site validation complete ({exhibitor_count} exhibitors checked).")
    if warnings:
        print(f"\nWarnings ({len(warnings)}):")
        for item in warnings:
            print(f"  [WARN] {item}")

    if errors:
        print(f"\nErrors ({len(errors)}):")
        for item in errors:
            print(f"  [FAIL] {item}")
        return 1

    print("All required checks passed!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
