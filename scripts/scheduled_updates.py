#!/usr/bin/env python3
"""
Idempotent, monotonic lifecycle updater for data/event.yaml (TTGX 2027).

Advances only structured state fields in data/event.yaml based on the current
time in America/Chicago (handling CST/CDT automatically), leaving all prose,
Markdown pages, comments, and monthlyDraws entries untouched.

Usage:
  python3 scripts/scheduled_updates.py
  python3 scripts/scheduled_updates.py --dry-run
  python3 scripts/scheduled_updates.py --date 2027-02-17T19:05:00-06:00
  python3 scripts/scheduled_updates.py --summary-file /tmp/summary.md
"""

from __future__ import annotations

import argparse
import datetime as dt
import re
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
EVENT_YAML = ROOT / "data" / "event.yaml"
CHICAGO = ZoneInfo("America/Chicago")

TARGET_EDITION = 2027

PHASE_ORDER = {
    "early_bird": 0,
    "regular_sales": 1,
    "schedule_preview": 2,
    "reg_early": 3,
    "reg_open": 4,
    "kbyg_week": 5,
    "live_onsite": 6,
    "post_con": 7,
}

HOST_ORDER = {
    "early_open": 0,
    "late_only": 1,
    "closed": 2,
}

GIVEAWAY_ORDER = {
    "Planet Unknown": 1,
    "Lunar Rush": 2,
    "Luthier": 3,
}


def parse_ct(ts: str) -> dt.datetime:
    return dt.datetime.strptime(ts, "%Y-%m-%d %H:%M").replace(tzinfo=CHICAGO)


def parse_iso(value: str) -> dt.datetime:
    parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=CHICAGO)
    return parsed.astimezone(CHICAGO)


def unquote(raw: str) -> str:
    raw = raw.strip()
    if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in ('"', "'"):
        return raw[1:-1]
    return raw


def format_yaml_str(value: str) -> str:
    return '""' if value == "" else value


def extract_block(text: str, block_name: str) -> tuple[int, int, str]:
    pattern = re.compile(rf"(?ms)^{re.escape(block_name)}:\n((?:(?:  [^\n]*|[ \t]*)\n?)*)")
    match = pattern.search(text)
    if not match:
        raise ValueError(f"Missing top-level block '{block_name}:' in data/event.yaml")
    return match.start(1), match.end(1), match.group(1)


def get_block_scalar(text: str, block_name: str, key: str) -> str:
    _, _, body = extract_block(text, block_name)
    match = re.search(rf"(?m)^  {re.escape(key)}:[ \t]*(.*)$", body)
    if not match:
        raise ValueError(f"Missing '{block_name}.{key}' in data/event.yaml")
    return unquote(match.group(1))


def set_block_scalar(text: str, block_name: str, key: str, new_raw_value: str) -> str:
    start, end, body = extract_block(text, block_name)
    updated, count = re.subn(
        rf"(?m)^(  {re.escape(key)}:)[ \t]*.*$",
        lambda m: f"{m.group(1)} {new_raw_value}",
        body,
        count=1,
    )
    if count != 1:
        raise ValueError(f"Expected 1 '{block_name}.{key}' line in data/event.yaml, found {count}")
    return text[:start] + updated + text[end:]


def get_top_scalar(text: str, key: str) -> str:
    match = re.search(rf"(?m)^{re.escape(key)}:[ \t]*(.*)$", text)
    if not match:
        raise ValueError(f"Missing top-level key '{key}:' in data/event.yaml")
    return unquote(match.group(1))


def set_top_scalar(text: str, key: str, new_raw_value: str) -> str:
    updated, count = re.subn(
        rf"(?m)^({re.escape(key)}:)[ \t]*.*$",
        lambda m: f"{m.group(1)} {new_raw_value}",
        text,
        count=1,
    )
    if count != 1:
        raise ValueError(f"Expected 1 top-level '{key}:' line in data/event.yaml, found {count}")
    return updated


def giveaway_rank(active: bool, current_title: str) -> int:
    if not active or not current_title:
        return 4
    return GIVEAWAY_ORDER.get(current_title, 0)


# Ordered 2027 milestones (all America/Chicago)
PHASE_MILESTONES = [
    (parse_ct("2027-02-17 19:00"), "schedule_preview", "2027 schedule preview published"),
    (parse_ct("2027-02-19 19:00"), "reg_early", "3-Day All-In early event registration opened"),
    (parse_ct("2027-02-26 19:00"), "reg_open", "General event registration opened"),
    (parse_ct("2027-04-12 00:00"), "kbyg_week", "Convention week started"),
    (parse_ct("2027-04-16 00:00"), "live_onsite", "TTGX 2027 is live on-site"),
    (parse_ct("2027-04-18 16:00"), "post_con", "TTGX 2027 concluded"),
]

HOST_MILESTONES = [
    (parse_ct("2027-01-23 00:00"), "late_only", "Early host submissions closed (late window open through Mar 19)"),
    (parse_ct("2027-03-20 00:00"), "closed", "2027 event host submissions closed"),
]

HOTEL_CUTOFF = parse_ct("2027-03-17 12:00")

GIVEAWAY_MILESTONES = [
    (parse_ct("2027-02-01 00:00"), True, "Lunar Rush", "February", "Luthier", "March", "Monthly giveaway rotated to February (Lunar Rush)"),
    (parse_ct("2027-03-01 00:00"), True, "Luthier", "March", "", "", "Monthly giveaway rotated to March (Luthier)"),
    (parse_ct("2027-04-01 00:00"), False, "", "", "", "", "Monthly giveaways concluded (convention-wide draw April 16)"),
]


def apply_milestones(text: str, now: dt.datetime) -> tuple[str, list[str]]:
    changes: list[str] = []

    # 1. Phase (monotonic)
    target_phase: str | None = None
    phase_note = ""
    for when, phase, note in PHASE_MILESTONES:
        if now >= when:
            target_phase = phase
            phase_note = note
    if target_phase is not None:
        current_phase = get_top_scalar(text, "phase")
        if current_phase not in PHASE_ORDER:
            raise ValueError(f"Unknown current phase '{current_phase}' in data/event.yaml")
        if PHASE_ORDER[target_phase] > PHASE_ORDER[current_phase]:
            text = set_top_scalar(text, "phase", target_phase)
            changes.append(f"`phase`: `{current_phase}` -> `{target_phase}` ({phase_note})")

    # 2. Host submissions (monotonic)
    target_host: str | None = None
    host_note = ""
    for when, status, note in HOST_MILESTONES:
        if now >= when:
            target_host = status
            host_note = note
    if target_host is not None:
        current_host = get_block_scalar(text, "schedule", "hostSubmissions")
        if current_host not in HOST_ORDER:
            raise ValueError(f"Unknown hostSubmissions '{current_host}' in data/event.yaml")
        if HOST_ORDER[target_host] > HOST_ORDER[current_host]:
            text = set_block_scalar(text, "schedule", "hostSubmissions", target_host)
            changes.append(f"`schedule.hostSubmissions`: `{current_host}` -> `{target_host}` ({host_note})")

    # 3. Hotel room block (true -> false only)
    if now >= HOTEL_CUTOFF:
        current_block = get_block_scalar(text, "hotel", "blockOpen").lower()
        if current_block == "true":
            text = set_block_scalar(text, "hotel", "blockOpen", "false")
            changes.append("`hotel.blockOpen`: `true` -> `false` (Embassy Suites CES90K block closed Mar 17 at noon CT)")

    # 4. Monthly giveaway (monotonic)
    target_gw = None
    for milestone in GIVEAWAY_MILESTONES:
        if now >= milestone[0]:
            target_gw = milestone
    if target_gw is not None:
        _, t_active, t_cur, t_cur_m, t_next, t_next_m, gw_note = target_gw
        c_active = get_block_scalar(text, "giveaway", "active").lower() == "true"
        c_cur = get_block_scalar(text, "giveaway", "currentGiveaway")
        if giveaway_rank(t_active, t_cur) > giveaway_rank(c_active, c_cur):
            text = set_block_scalar(text, "giveaway", "active", "true" if t_active else "false")
            text = set_block_scalar(text, "giveaway", "currentGiveaway", format_yaml_str(t_cur))
            text = set_block_scalar(text, "giveaway", "currentGiveawayMonth", format_yaml_str(t_cur_m))
            text = set_block_scalar(text, "giveaway", "nextGiveaway", format_yaml_str(t_next))
            text = set_block_scalar(text, "giveaway", "nextGiveawayMonth", format_yaml_str(t_next_m))
            changes.append(gw_note)

    return text, changes


def main() -> int:
    parser = argparse.ArgumentParser(description="Apply scheduled 2027 lifecycle updates to data/event.yaml")
    parser.add_argument("--date", dest="as_of", help="Override current time (ISO-8601 timestamp)")
    parser.add_argument("--dry-run", action="store_true", help="Print planned changes without writing")
    parser.add_argument("--summary-file", help="Write markdown summary of changes to this file")
    args = parser.parse_args()

    now = parse_iso(args.as_of) if args.as_of else dt.datetime.now(CHICAGO)
    original = EVENT_YAML.read_text(encoding="utf-8")

    edition = int(get_top_scalar(original, "edition"))
    if edition != TARGET_EDITION:
        msg = f"data/event.yaml edition is {edition} (script targets {TARGET_EDITION}); no changes applied."
        print(msg)
        if args.summary_file:
            Path(args.summary_file).write_text("", encoding="utf-8")
        return 0

    updated, changes = apply_milestones(original, now)

    if not changes:
        print(f"No lifecycle updates due as of {now.isoformat()}.")
        if args.summary_file:
            Path(args.summary_file).write_text("", encoding="utf-8")
        return 0

    summary = "\n".join(f"- {item}" for item in changes)
    print(f"Lifecycle updates as of {now.isoformat()}:")
    print(summary)

    if args.summary_file:
        Path(args.summary_file).write_text(summary + "\n", encoding="utf-8")

    if not args.dry_run and updated != original:
        EVENT_YAML.write_text(updated, encoding="utf-8")
        print(f"Updated {EVENT_YAML.relative_to(ROOT)}.")

    return 0


if __name__ == "__main__":
    sys.exit(main())
