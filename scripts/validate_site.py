#!/usr/bin/env python3
"""
Zero-dependency site validator for Twin Cities Tabletop Games Expo (TTGX).

Runs on standard Python 3 (Ubuntu GitHub Actions runners and local dev machines)
with no third-party packages required.

Checks:
  1. JSON syntax and required fields in data/badges.json
  2. Structural & deadline checks in data/event.yaml and badges.json (validThrough / earlyBird)
  3. Per-exhibitor YAML records in assets/exhibitors/<slug>/exhibitor.yaml:
     unique slugs, required fields, approved categories, https:// URLs, YouTube IDs, existing assets
  4. Asset hygiene (flags oversized assets and warns on filenames with spaces)
  5. Stale exhibitor count detection across content/ and hugo.yaml
  6. CSS invariants (prevents logo stage images from losing rounded corners)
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
EXHIBITORS_DIR = ASSETS_DIR / "exhibitors"
CONTENT_DIR = ROOT / "content"

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
YOUTUBE_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
EXHIBITOR_COUNT_RE = re.compile(r"\b(\d+)\+\s+(?:exhibitors|publishers)\b", re.IGNORECASE)

APPROVED_CATEGORIES = {
    "Hobby & Strategy",
    "Family & Kids",
    "TTRPG & Minis",
    "Party & Casual",
    "Art & Accessories",
}

# Narrow allowlist for confirmed exhibitor domains that fail TLS handshakes and
# only serve over cleartext HTTP. Keep this list as small as possible.
HTTP_ONLY_ALLOWED_URLS = ("http://chesscubes.com",)


def is_allowed_http(url: str) -> bool:
    return any(url == prefix or url.startswith(prefix + "/") for prefix in HTTP_ONLY_ALLOWED_URLS)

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


def resolve_asset(rel_path: str) -> Path | None:
    cleaned = rel_path.lstrip("/")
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
    if is_allowed_http(url):
        return
    if url.startswith("http://"):
        err(f"{context}: cleartext http:// URL not allowed ({url})")
    elif not url.startswith("https://"):
        err(f"{context}: external URL must start with https:// ({url})")


def unquote_yaml(raw: str) -> str:
    raw = raw.strip()
    if len(raw) >= 2 and raw[0] == '"' and raw[-1] == '"':
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return raw[1:-1]
    if len(raw) >= 2 and raw[0] == "'" and raw[-1] == "'":
        return raw[1:-1]
    return raw


def validate_event_yaml() -> dict[str, str]:
    event_path = DATA_DIR / "event.yaml"
    if not event_path.is_file():
        err("Missing data/event.yaml")
        return {}

    text = event_path.read_text(encoding="utf-8")
    extracted: dict[str, str] = {}

    for key in ("name:", "shortName:", "organizerName:", "phase:", "dates:", "earlyBird:", "links:", "sponsors:"):
        if not re.search(rf"(?m)^{re.escape(key)}", text):
            err(f"data/event.yaml missing required key '{key.rstrip(':')}'")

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
                    "Update data/event.yaml and data/badges.json to switch to regular pricing."
                )

    for idx, line in enumerate(text.splitlines(), start=1):
        if "http://" in line and not line.strip().startswith("#"):
            err(f"data/event.yaml:{idx}: cleartext http:// URL found")
        img_m = re.match(r"^\s+image:\s*(.+)$", line)
        if img_m:
            img_rel = unquote_yaml(img_m.group(1))
            if not resolve_asset(img_rel):
                err(f"data/event.yaml:{idx}: missing asset '{img_rel}'")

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
        for field in ("name", "price", "priceNumeric", "regularPrice", "regularPriceNumeric", "benefits", "ctaText", "url", "schemaOffers"):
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
            if "url" in merch:
                check_https(merch["url"], f"{ctx}.merchImages[{idx}].url")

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


def validate_exhibitors() -> tuple[int, int]:
    if not EXHIBITORS_DIR.is_dir():
        err("Missing assets/exhibitors/ directory")
        return 0, 0

    yaml_files = sorted(EXHIBITORS_DIR.glob("*/exhibitor.yaml"))
    if not yaml_files:
        err("No assets/exhibitors/*/exhibitor.yaml files found")
        return 0, 0

    seen_slugs: set[str] = set()
    sponsor_only_count = 0
    required_keys = ("slug", "title", "link", "image", "description", "websiteLabel", "website", "bio")

    for yaml_path in yaml_files:
        folder_slug = yaml_path.parent.name
        ctx = f"assets/exhibitors/{folder_slug}/exhibitor.yaml"
        text = yaml_path.read_text(encoding="utf-8")

        scalars: dict[str, str] = {}
        for key in required_keys + ("youtube", "exhibiting"):
            m = re.search(rf"(?m)^{re.escape(key)}:\s*(.+)$", text)
            if m:
                scalars[key] = unquote_yaml(m.group(1))

        is_sponsor_only = scalars.get("exhibiting", "").lower() == "false"
        if is_sponsor_only:
            sponsor_only_count += 1

        for key in required_keys:
            if not scalars.get(key):
                err(f"{ctx}: missing required field '{key}'")

        slug = scalars.get("slug", "")
        if slug:
            if slug != folder_slug:
                err(f"{ctx}: slug '{slug}' does not match directory '{folder_slug}'")
            if not SLUG_RE.match(slug):
                err(f"{ctx}: slug '{slug}' must be lowercase kebab-case")
            if slug in seen_slugs:
                err(f"{ctx}: duplicate slug '{slug}'")
            seen_slugs.add(slug)

            expected_link = f"/exhibitors/details/{slug}/"
            if scalars.get("link") != expected_link:
                err(f"{ctx}: link '{scalars.get('link')}' does not match '{expected_link}'")

        if scalars.get("website"):
            check_https(scalars["website"], f"{ctx}.website")

        yt = scalars.get("youtube", "")
        if yt and not YOUTUBE_RE.match(yt):
            err(f"{ctx}.youtube: invalid YouTube video ID '{yt}'")

        logo_rel = scalars.get("image", "")
        if logo_rel and not resolve_asset(logo_rel):
            err(f"{ctx}.image: missing asset '{logo_rel}'")

        # Validate categories list
        cat_block = re.search(r"(?ms)^categories:\n((?:  - [^\n]+\n?)+)", text)
        if not cat_block:
            err(f"{ctx}: missing 'categories' list")
        else:
            for line in cat_block.group(1).splitlines():
                cat = unquote_yaml(line.strip().lstrip("-").strip())
                if cat not in APPROVED_CATEGORIES:
                    err(f"{ctx}: unapproved category '{cat}'")

        # Check all link/image fields in socials and games
        for m in re.finditer(r'(?m)^\s+link:\s*(.+)$', text):
            url = unquote_yaml(m.group(1))
            if url.startswith("http"):
                check_https(url, f"{ctx} link")
                if "utm_" in url:
                    warn(f"{ctx}: URL contains UTM share parameters ({url})")

        for m in re.finditer(r'(?m)^\s+image:\s*(.+)$', text):
            img_rel = unquote_yaml(m.group(1))
            if not resolve_asset(img_rel):
                err(f"{ctx}: missing game image '{img_rel}'")

        for idx, line in enumerate(text.splitlines(), start=1):
            if "http://" in line and not line.strip().startswith("#"):
                found_http = re.findall(r"http://[^\s\"'<>)]+", line)
                if any(not is_allowed_http(u) for u in found_http):
                    err(f"{ctx}:{idx}: cleartext http:// URL found")

    exhibitor_count = len(seen_slugs) - sponsor_only_count
    return exhibitor_count, sponsor_only_count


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


def validate_tentative_events() -> None:
    events_path = DATA_DIR / "tentative_events.yaml"
    if not events_path.is_file():
        return

    text = events_path.read_text(encoding="utf-8")
    names = [
        unquote_yaml(m.group(1))
        for m in re.finditer(r"(?m)^\s*-\s+name:\s*(.*)$", text)
    ]
    if re.search(r"(?m)^events:\s*$", text) and not names:
        err("data/tentative_events.yaml defines 'events:' but contains no '- name:' entries")
    for idx, name in enumerate(names):
        if not name.strip():
            err(f"data/tentative_events.yaml events[{idx}]: name is empty")

    for idx, line in enumerate(text.splitlines(), start=1):
        if "http://" in line and not line.strip().startswith("#"):
            err(f"data/tentative_events.yaml:{idx}: cleartext http:// URL found")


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
                    f"but assets/exhibitors/ only has {exhibitor_count} entries"
                )


def validate_css_invariants() -> None:
    checks = [
        ("assets/css/exhibitors.css", ".ttgx-exhibitor-mosaic__stage img"),
        ("assets/css/pages.css", ".ttgx-logo-strip__stage img"),
    ]
    for rel_path, selector in checks:
        css_path = ROOT / rel_path
        if not css_path.is_file():
            err(f"Missing stylesheet required for CSS invariant check: {rel_path}")
            continue
        text = css_path.read_text(encoding="utf-8")
        pattern = rf"(?s){re.escape(selector)}\s*\{{([^}}]*)\}}"
        match = re.search(pattern, text)
        if not match:
            err(f"{rel_path}: missing rule block for '{selector}'")
            continue
        body = match.group(1)
        if not re.search(r"(?m)^\s*border-radius\s*:", body):
            err(f"{rel_path}: '{selector}' must keep border-radius so logo corners stay rounded")
        if re.search(r"(?m)^\s*(?:width|height)\s*:\s*100%\s*;", body):
            err(
                f"{rel_path}: '{selector}' must not set width/height to 100% "
                "(letterboxes logos inside the rectangular stage and breaks border-radius rounding; "
                "parent stage already reserves height/aspect-ratio for zero CLS)"
            )
        if not re.search(r"(?m)^\s*width\s*:\s*auto\s*;", body) or not re.search(
            r"(?m)^\s*height\s*:\s*auto\s*;", body
        ):
            err(
                f"{rel_path}: '{selector}' must keep 'width: auto;' and 'height: auto;' "
                "so the img box shrink-wraps the logo and border-radius clips the real corners"
            )


def main() -> int:
    validate_event_yaml()
    validate_badges()
    validate_tentative_events()
    exhibitor_count, sponsor_only_count = validate_exhibitors()
    validate_assets()
    validate_stale_counts(exhibitor_count)
    validate_css_invariants()

    if sponsor_only_count:
        print(f"TTGX site validation complete ({exhibitor_count} exhibitors checked, {sponsor_only_count} sponsor-only).")
    else:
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
