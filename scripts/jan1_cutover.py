#!/usr/bin/env python3
"""
Automated Jan 1, 2027 Early Bird Cutover script (A-07 / H-01).

Transitions the site from `phase: early_bird` to `phase: regular_sales`:
  1. Updates `data/event.yaml`:
     - `phase: regular_sales`
     - `earlyBird.active: false`
     - `earlyBird.currentGiveaway: Planet Unknown`
     - `earlyBird.currentGiveawayMonth: January`
  2. Updates `data/badges.json`:
     - Flips Deluxe ($97.23 -> $107.92) and All-In ($150.69 -> $161.39) to regular fee-inclusive pricing
     - Removes `originalPrice`, `priceLabel`, and expired `validThrough` from `schemaOffers`
  3. Updates `hugo.yaml` fallback banner key/message
  4. Updates `content/news/2026/09/monthly-giveaway.md` active month row (Dec -> Jan Planet Unknown)
  5. Updates `content/_index.md` FAQ pricing text
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def update_event_yaml() -> None:
    path = ROOT / "data" / "event.yaml"
    text = path.read_text(encoding="utf-8")
    text = re.sub(r"(?m)^phase:\s*early_bird\s*$", "phase: regular_sales", text)
    text = re.sub(r"(?m)^(\s+active:)\s*true\s*$", r"\1 false", text)
    text = re.sub(r"(?m)^(\s+currentGiveaway:)\s*Sprocketforge\s*$", r"\1 Planet Unknown", text)
    text = re.sub(r"(?m)^(\s+currentGiveawayMonth:)\s*December\s*$", r"\1 January", text)
    path.write_text(text, encoding="utf-8")


def update_badges_json() -> None:
    path = ROOT / "data" / "badges.json"
    badges = json.loads(path.read_text(encoding="utf-8"))

    for tier_id in ("three_day_deluxe", "three_day_all_in"):
        tier = badges[tier_id]
        tier["price"] = tier["regularPrice"]
        tier["priceNumeric"] = tier["regularPriceNumeric"]
        if "regularFeeBreakdown" in tier:
            tier["feeBreakdown"] = tier["regularFeeBreakdown"]
        tier.pop("originalPrice", None)
        tier.pop("priceLabel", None)
        for offer in tier.get("schemaOffers", []):
            offer["name"] = offer["name"].replace(" — Early Bird", "")
            offer["price"] = tier["regularPriceNumeric"]
            offer.pop("validThrough", None)

    path.write_text(json.dumps(badges, indent=2) + "\n", encoding="utf-8")


def update_hugo_yaml() -> None:
    path = ROOT / "hugo.yaml"
    text = path.read_text(encoding="utf-8")
    text = text.replace("key: early-bird-dec-2026", "key: regular-sales-jan-2027")
    text = re.sub(
        r"(?m)^(\s+message:).*$",
        r"\1 '[2027 badges on sale now · Event schedule drops Feb 17 at 7 PM CT →](/#badges)'",
        text,
    )
    path.write_text(text, encoding="utf-8")


def update_giveaway_post() -> None:
    path = ROOT / "content" / "news" / "2026" / "09" / "monthly-giveaway.md"
    if not path.is_file():
        return
    text = path.read_text(encoding="utf-8")
    text = text.replace(
        "| **Dec 2026 (Jan 1)** | ***Sprocketforge*** | **\\$70** |",
        "| Dec 2026 (Jan 1) | *Sprocketforge* | \\$70 |",
    )
    text = text.replace(
        "| Jan 2027 (Feb 1) | *Planet Unknown* | \\$80 |",
        "| **Jan 2027 (Feb 1)** | ***Planet Unknown*** | **\\$80** |",
    )
    text = re.sub(
        r"\s*Save \$10 on Deluxe and All-In badges through December 31\.",
        "",
        text,
    )
    path.write_text(text, encoding="utf-8")


def update_homepage_faq() -> None:
    path = ROOT / "content" / "_index.md"
    text = path.read_text(encoding="utf-8")
    text = text.replace(
        "3-Day Deluxe is $97.23 Early Bird ($107.92 regular) with 4 additional merch items. 3-Day All-In is $150.69 Early Bird ($161.39 regular) with early event signup and priority pickup.",
        "3-Day Deluxe is $107.92 with 4 additional merch items. 3-Day All-In is $161.39 (limited to 100 badges) with early event signup and priority pickup.",
    )
    path.write_text(text, encoding="utf-8")


def main() -> None:
    update_event_yaml()
    update_badges_json()
    update_hugo_yaml()
    update_giveaway_post()
    update_homepage_faq()
    print("Jan 1, 2027 Early Bird cutover applied cleanly.")


if __name__ == "__main__":
    main()
