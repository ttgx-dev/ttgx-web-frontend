#!/usr/bin/env python3
"""
Scaffold a new TTGX exhibitor in data/exhibitors.json and content/exhibitors/details/<slug>/index.md.

Zero third-party dependencies (standard library Python 3 only).
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXHIBITORS_JSON = ROOT / "data" / "exhibitors.json"
DETAILS_DIR = ROOT / "content" / "exhibitors" / "details"

YOUTUBE_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return re.sub(r"-{2,}", "-", slug)


def main() -> int:
    parser = argparse.ArgumentParser(description="Add a new exhibitor to TTGX.")
    parser.add_argument("--title", required=True, help="Exhibitor display name")
    parser.add_argument("--slug", help="Optional custom kebab-case slug")
    parser.add_argument("--website", required=True, help="Official HTTPS website URL")
    parser.add_argument("--image", required=True, help="Asset path relative to assets/ (e.g. images/exhibitors/my-studio.webp)")
    parser.add_argument("--description", required=True, help="Short 1-2 sentence exhibitor bio")
    parser.add_argument("--youtube", default="", help="Optional 11-char YouTube video ID")
    args = parser.parse_args()

    slug = args.slug or slugify(args.title)
    if not slug or not re.match(r"^[a-z0-9]+(?:-[a-z0-9]+)*$", slug):
        print(f"Error: invalid slug '{slug}'", file=sys.stderr)
        return 1

    if not args.website.startswith("https://"):
        print("Error: --website must start with https://", file=sys.stderr)
        return 1

    if args.youtube and not YOUTUBE_RE.match(args.youtube):
        print("Error: --youtube must be an exact 11-character YouTube video ID", file=sys.stderr)
        return 1

    exhibitors = json.loads(EXHIBITORS_JSON.read_text(encoding="utf-8"))
    if any(item.get("slug") == slug for item in exhibitors):
        print(f"Error: exhibitor slug '{slug}' already exists in data/exhibitors.json", file=sys.stderr)
        return 1

    escaped_desc = html.escape(args.description.strip())
    entry = {
        "title": args.title.strip(),
        "image": args.image.lstrip("/"),
        "link": f"/exhibitors/details/{slug}/",
        "slug": slug,
        "description": args.description.strip(),
        "websiteLabel": f"Visit the {args.title.strip()} website",
        "website": args.website.strip(),
        "youtube": args.youtube.strip(),
        "socials": [],
        "descriptionHtml": f"<p>{escaped_desc}</p>",
    }

    exhibitors.append(entry)
    exhibitors.sort(key=lambda item: item.get("title", "").lower())
    EXHIBITORS_JSON.write_text(json.dumps(exhibitors, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    detail_dir = DETAILS_DIR / slug
    detail_dir.mkdir(parents=True, exist_ok=True)
    index_md = detail_dir / "index.md"
    escaped_title = args.title.strip().replace('"', '\\"')
    escaped_meta = args.description.strip().replace('"', '\\"')
    index_md.write_text(
        f'---\n'
        f'title: "{escaped_title}"\n'
        f'description: "{escaped_meta}"\n'
        f'toc: false\n'
        f'type: blog\n'
        f'build:\n'
        f'  list: never\n'
        f'---\n\n'
        f'{{{{< exhibitor-detail slug="{slug}" >}}}}\n',
        encoding="utf-8",
    )

    print(f"Created exhibitor '{args.title}' ({slug}):")
    print(f"  - Updated {EXHIBITORS_JSON.relative_to(ROOT)}")
    print(f"  - Created {index_md.relative_to(ROOT)}")
    print("Next: place the logo image at assets/" + entry["image"] + " and run `python3 scripts/validate_site.py`.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
