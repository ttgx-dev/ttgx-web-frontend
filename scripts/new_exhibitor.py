#!/usr/bin/env python3
"""
Scaffold a new exhibitor bundle under assets/exhibitors/<slug>/exhibitor.yaml.

Usage:
  python3 scripts/new_exhibitor.py \
    --title "North Star Games" \
    --website "https://example.com" \
    --description "Short 1-sentence SEO summary." \
    --category "Hobby & Strategy" \
    --logo "path/to/logo.png"
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXHIBITORS_DIR = ROOT / "assets" / "exhibitors"

APPROVED_CATEGORIES = [
    "Hobby & Strategy",
    "Family & Kids",
    "TTRPG & Minis",
    "Party & Casual",
    "Art & Accessories",
]


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug


def main() -> int:
    parser = argparse.ArgumentParser(description="Scaffold a new TTGX exhibitor YAML bundle.")
    parser.add_argument("--title", required=True, help="Exhibitor display name")
    parser.add_argument("--slug", default="", help="Optional custom kebab-case slug")
    parser.add_argument("--website", required=True, help="Official HTTPS website URL")
    parser.add_argument("--website-label", default="Visit Website", help="CTA label for website button")
    parser.add_argument("--description", required=True, help="1-sentence SEO description (120-160 chars)")
    parser.add_argument("--category", action="append", choices=APPROVED_CATEGORIES, help="Approved category (repeatable)")
    parser.add_argument("--logo", default="", help="Path to local logo file to copy into bundle")
    parser.add_argument("--edition", type=int, default=2027, help="Edition year (default: 2027)")
    args = parser.parse_args()

    if not args.website.startswith("https://"):
        print("Error: --website must start with https://", file=sys.stderr)
        return 1

    slug = args.slug or slugify(args.title)
    bundle_dir = EXHIBITORS_DIR / slug
    yaml_path = bundle_dir / "exhibitor.yaml"

    if yaml_path.exists():
        print(f"Error: Exhibitor '{slug}' already exists at {yaml_path}", file=sys.stderr)
        return 1

    bundle_dir.mkdir(parents=True, exist_ok=True)
    logo_ext = ".png"
    if args.logo:
        src = Path(args.logo)
        if not src.is_file():
            print(f"Error: Logo file not found: {src}", file=sys.stderr)
            return 1
        logo_ext = src.suffix.lower() or ".png"
        shutil.copy2(src, bundle_dir / f"logo{logo_ext}")

    categories = args.category or ["Hobby & Strategy"]
    cat_lines = "\n".join(f"  - {json.dumps(c)}" for c in categories)

    content = f"""slug: {json.dumps(slug)}
title: {json.dumps(args.title)}
link: {json.dumps(f"/exhibitors/details/{slug}/")}
image: {json.dumps(f"exhibitors/{slug}/logo{logo_ext}")}
editions:
  - {args.edition}
booth: ""
categories:
{cat_lines}
description: {json.dumps(args.description)}
websiteLabel: {json.dumps(args.website_label)}
website: {json.dumps(args.website)}
bio: |
  {args.description}
"""
    yaml_path.write_text(content, encoding="utf-8")
    print(f"Created {yaml_path.relative_to(ROOT)}")
    if not args.logo:
        print(f"Next step: copy exhibitor logo to assets/exhibitors/{slug}/logo{logo_ext}")
    print("Then run: python3 scripts/validate_site.py && hugo --panicOnWarning")
    return 0


if __name__ == "__main__":
    sys.exit(main())
