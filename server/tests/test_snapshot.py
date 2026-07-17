"""Canonical JSON stability and hash determinism."""

import pytest

from loan_server.domain.snapshot import canonical_json, short_hash, snapshot_hash


def test_canonical_json_is_key_order_independent() -> None:
    a = {"b": 1, "a": {"y": [1, 2], "x": "س"}}
    b = {"a": {"x": "س", "y": [1, 2]}, "b": 1}
    assert canonical_json(a) == canonical_json(b)
    assert canonical_json(a) == '{"a":{"x":"س","y":[1,2]},"b":1}'


def test_snapshot_hash_is_deterministic_and_content_sensitive() -> None:
    payload = {"amount": 20000, "verdict": {"status": "eligible"}}
    assert snapshot_hash(payload) == snapshot_hash(dict(reversed(payload.items())))
    changed = {"amount": 20001, "verdict": {"status": "eligible"}}
    assert snapshot_hash(payload) != snapshot_hash(changed)
    assert len(snapshot_hash(payload)) == 64


def test_canonical_json_rejects_nan() -> None:
    with pytest.raises(ValueError):
        canonical_json({"x": float("nan")})


def test_short_hash_display_form() -> None:
    full = "3b1f00aa" + "0" * 53 + "9ac"
    assert short_hash(full) == "0x3B1…9AC"
    with pytest.raises(ValueError):
        short_hash("abc")
