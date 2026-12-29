#!/usr/bin/env python3
"""
Automated Jan 1, 2027 Early Bird cutover script.

Transitions the site from `phase: early_bird` to `phase: regular_sales`:
  1. Updates `data/event.yaml`:
     - `phase: regular_sales`
     - `earlyBird.active: false` (leaving `giveaway.active: true`)
     - `giveaway.currentGiveaway: Planet Unknown`
     - `giveaway.currentGiveawayMonth: January`
  2. Updates `data/badges.json`:
     - Flips Deluxe ($97.23 -> $107.92) and All-In ($150.69 -> $161.39) to regular fee-inclusive pricing
     - Removes `originalPrice`, `priceLabel`, and expired `validThrough` offers from `schemaOffers`
  3. Updates `content/news/2026/09/monthly-giveaway.md` active month row (Dec -> Jan Planet Unknown)
  4. Updates `content/_index.md` FAQ pricing text
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def update_event_yaml() -> None:
    path = ROOT / "data" / "event.yaml"
    original = path.read_text(encoding="utf-8")
    text = original

    text, phase_n = re.subn(r"(?m)^phase:\s*early_bird\s*$", "phase: regular_sales", text)
    assert phase_n == 1, f"Expected 1 phase: early_bird line in data/event.yaml, found {phase_n}"

    def disable_early_bird(match: re.Match[str]) -> str:
        block = match.group(0)
        updated, count = re.subn(r"(?m)^(\s+active:)\s*true\s*$", r"\1 false", block)
        assert count == 1, f"Expected 1 earlyBird.active: true line, found {count}"
        return updated

    text, eb_n = re.subn(r"(?ms)^earlyBird:\n(?:  [^\n]*\n?)+", disable_early_bird, text)
    assert eb_n == 1, f"Expected 1 earlyBird: block in data/event.yaml, found {eb_n}"

    def advance_giveaway(match: re.Match[str]) -> str:
        block = match.group(0)
        block, g_n = re.subn(r"(?m)^(\s+currentGiveaway:)\s*Sprocketforge\s*$", r"\1 Planet Unknown", block)
        block, m_n = re.subn(r"(?m)^(\s+currentGiveawayMonth:)\s*December\s*$", r"\1 January", block)
        block, ng_n = re.subn(r"(?m)^(\s+nextGiveaway:)\s*Planet Unknown\s*$", r"\1 Lunar Rush", block)
        block, nm_n = re.subn(r"(?m)^(\s+nextGiveawayMonth:)\s*January\s*$", r"\1 February", block)
        assert g_n == 1 and m_n == 1 and ng_n == 1 and nm_n == 1, (
            f"Expected Sprocketforge/December -> Planet Unknown/January in giveaway block "
            f"(got {g_n}, {m_n}, {ng_n}, {nm_n})"
        )
        return block

    text, gv_n = re.subn(r"(?ms)^giveaway:\n(?:  [^\n]*\n?)+", advance_giveaway, text)
    assert gv_n == 1, f"Expected 1 giveaway: block in data/event.yaml, found {gv_n}"
    assert text != original, "data/event.yaml did not change"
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

        kept_offers = [o for o in tier.get("schemaOffers", []) if not o.get("validThrough")]
        assert len(kept_offers) >= 1, f"{tier_id}: expected at least 1 non-expiring regular Offer"
        for offer in kept_offers:
            offer["name"] = offer["name"].replace(" - Early Bird", "")
            offer["price"] = tier["regularPriceNumeric"]
        tier["schemaOffers"] = kept_offers

    path.write_text(json.dumps(badges, indent=2) + "\n", encoding="utf-8")


def update_giveaway_post() -> None:
    path = ROOT / "content" / "news" / "2026" / "09" / "monthly-giveaway.md"
    assert path.is_file(), f"Missing {path}"
    original = path.read_text(encoding="utf-8")
    text = original
    old_dec = "| **Dec 2026 (Jan 1)** | ***Sprocketforge*** | **\\$70** |"
    old_jan = "| Jan 2027 (Feb 1) | *Planet Unknown* | \\$80 |"
    assert old_dec in text, "Expected bold Dec 2026 row in monthly-giveaway.md"
    assert old_jan in text, "Expected Jan 2027 row in monthly-giveaway.md"
    text = text.replace(old_dec, "| Dec 2026 (Jan 1) | *Sprocketforge* | \\$70 |")
    text = text.replace(old_jan, "| **Jan 2027 (Feb 1)** | ***Planet Unknown*** | **\\$80** |")
    text = re.sub(
        r"\s*Save \$10 on Deluxe and All-In badges through December 31\.",
        "",
        text,
    )
    assert text != original, "monthly-giveaway.md did not change"
    path.write_text(text, encoding="utf-8")


def update_homepage_faq() -> None:
    path = ROOT / "content" / "_index.md"
    original = path.read_text(encoding="utf-8")
    old_faq = (
        "3-Day Deluxe is $97.23 Early Bird ($107.92 regular) with 4 additional merch items. "
        "3-Day All-In is $150.69 Early Bird ($161.39 regular) with early event signup and priority pickup."
    )
    new_faq = (
        "3-Day Deluxe is $107.92 with 4 additional merch items. "
        "3-Day All-In is $161.39 (limited to 100 badges) with early event signup and priority pickup."
    )
    assert old_faq in original, "Expected Early Bird FAQ pricing sentence in content/_index.md"
    text = original.replace(old_faq, new_faq, 1)
    path.write_text(text, encoding="utf-8")


def main() -> None:
    update_event_yaml()
    update_badges_json()
    update_giveaway_post()
    update_homepage_faq()
    print("Jan 1, 2027 Early Bird cutover applied cleanly.")


if __name__ == "__main__":
    main()
