"""Real snapshot hashing (replaces the demo's cosmetic Math.random hex).

A snapshot is the canonical JSON of everything the verdict was computed from
plus the verdict itself; its sha256 is shown on the assessment card and frozen
onto the officer case, so both sides can prove they are looking at the same
data. Canonicalization: sorted keys, no whitespace, UTF-8, no NaN.
"""

import hashlib
import json
from typing import Any


def canonical_json(payload: dict[str, Any]) -> str:
    """Deterministic JSON: sorted keys, compact separators, unicode preserved."""
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def snapshot_hash(payload: dict[str, Any]) -> str:
    """Full sha256 hex digest of the canonical JSON."""
    return hashlib.sha256(canonical_json(payload).encode("utf-8")).hexdigest()


def short_hash(full_hash: str) -> str:
    """Display form matching the app's mono style, e.g. `0x3B1…9AC`."""
    if len(full_hash) < 6:
        raise ValueError(f"hash too short to abbreviate: {full_hash!r}")
    return f"0x{full_hash[:3].upper()}…{full_hash[-3:].upper()}"
