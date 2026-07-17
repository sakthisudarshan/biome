#!/usr/bin/env python3
"""Report golden TypeScript subject LOC."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOLUME = ROOT / "subject" / "golden-typescript" / "src"


def count_lines() -> int:
    total = 0
    for path in VOLUME.rglob("*.ts"):
        total += len(path.read_text(encoding="utf-8").splitlines())
    return total


def main() -> None:
    lines = count_lines()
    print(f"Volume: {lines:,} lines | 50k target: {'YES' if lines >= 50000 else 'no'}")


if __name__ == "__main__":
    main()
