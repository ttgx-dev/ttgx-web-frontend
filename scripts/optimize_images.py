#!/usr/bin/env python3
"""
Optimize exhibitor & marketing images for TTGX (<= 1200px wide, WebP/compressed, < 500 KB target).

Requires Pillow (`pip install pillow`) when converting/resizing.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

MAX_WIDTH = 1200
TARGET_BYTES = 500 * 1024
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def to_kebab(stem: str) -> str:
    return re.sub(r"-{2,}", "-", re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-"))


def optimize_file(path: Path, max_width: int, quality: int, dry_run: bool) -> None:
    try:
        from PIL import Image
    except ImportError:
        print("Error: Pillow is required for image optimization. Install with: pip install pillow", file=sys.stderr)
        sys.exit(2)

    orig_size = path.stat().st_size
    out_name = f"{to_kebab(path.stem)}.webp"
    out_path = path.with_name(out_name)

    with Image.open(path) as img:
        w, h = img.size
        if w > max_width:
            new_h = int(h * (max_width / w))
            img = img.resize((max_width, new_h), Image.Resampling.LANCZOS)

        if dry_run:
            print(f"[DRY-RUN] {path.name} ({orig_size // 1024} KB, {w}x{h}) -> {out_name}")
            return

        save_kwargs = {"format": "WEBP", "quality": quality, "method": 6}
        img.save(out_path, **save_kwargs)

    new_size = out_path.stat().st_size
    status = "OK" if new_size <= TARGET_BYTES else "OVER 500KB"
    print(f"[{status}] {path.name} ({orig_size // 1024} KB) -> {out_path.name} ({new_size // 1024} KB)")


def main() -> int:
    parser = argparse.ArgumentParser(description="Resize and convert images to optimized WebP (<=1200px, <500KB).")
    parser.add_argument("paths", nargs="+", help="Image files or directories to optimize")
    parser.add_argument("--max-width", type=int, default=MAX_WIDTH, help="Max width in pixels (default: 1200)")
    parser.add_argument("--quality", type=int, default=82, help="WebP quality 1-100 (default: 82)")
    parser.add_argument("--dry-run", action="store_true", help="Preview changes without writing files")
    args = parser.parse_args()

    files: list[Path] = []
    for raw in args.paths:
        p = Path(raw)
        if p.is_dir():
            files.extend(sorted(f for f in p.rglob("*") if f.is_file() and f.suffix.lower() in IMAGE_EXTS))
        elif p.is_file() and p.suffix.lower() in IMAGE_EXTS:
            files.append(p)

    if not files:
        print("No matching images found.")
        return 0

    for f in files:
        optimize_file(f, args.max_width, args.quality, args.dry_run)
    return 0


if __name__ == "__main__":
    sys.exit(main())
