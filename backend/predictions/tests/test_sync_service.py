import pytest
from types import SimpleNamespace
from unittest.mock import patch

from predictions.sync_service import (
    FootballDataSyncError,
    _parse_neutral_venue,
    sync_match_from_api,
)


@pytest.mark.parametrize(
    ("value", "expected"),
    [(True, True), (False, False), (None, None)],
)
def test_parse_neutral_venue_preserves_boolean_or_unknown(value, expected):
    assert _parse_neutral_venue(value) is expected


def test_parse_neutral_venue_rejects_non_boolean_values():
    with pytest.raises(FootballDataSyncError, match="must be a boolean or null"):
        _parse_neutral_venue("unknown")


@pytest.mark.parametrize(
    ("source_value", "expected"),
    [(None, None), (False, False), (True, True)],
)
def test_match_sync_only_sets_neutral_venue_when_source_has_value(
    source_value, expected
):
    match_data = {
        "id": 10,
        "utcDate": "2026-12-08T12:00:00Z",
        "status": "SCHEDULED",
        "score": {"fullTime": {"home": None, "away": None}},
    }
    if source_value is not None:
        match_data["neutralVenue"] = source_value

    with patch(
        "predictions.sync_service.Match.objects.update_or_create",
        return_value=(object(), False),
    ) as update_or_create:
        sync_match_from_api(
            SimpleNamespace(),
            match_data,
            SimpleNamespace(),
            SimpleNamespace(),
        )

    defaults = update_or_create.call_args.kwargs["defaults"]
    if expected is None:
        assert "neutral_venue" not in defaults
    else:
        assert defaults["neutral_venue"] is expected
