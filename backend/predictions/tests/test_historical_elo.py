from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

from predictions.historical_elo import build_pre_match_elo_features


ELO_CONFIG = {
    "initial_rating": 1500.0,
    "k_factor": 20.0,
    "home_advantage_points": 65.0,
    "scale": 100.0,
}


def make_match(match_id, kickoff_at, home, away, home_score, away_score, neutral=None):
    return SimpleNamespace(
        pk=match_id,
        kickoff_at=kickoff_at,
        home_team=SimpleNamespace(name=home),
        away_team=SimpleNamespace(name=away),
        home_score=home_score,
        away_score=away_score,
        neutral_venue=neutral,
    )


def test_pre_match_elo_is_chronological_and_simultaneous_matches_share_state():
    kickoff = datetime(2026, 1, 1, 12, tzinfo=timezone.utc)
    matches = [
        make_match(1, kickoff, "A", "B", 1, 0),
        make_match(2, kickoff, "C", "D", 0, 1),
        make_match(3, kickoff + timedelta(days=1), "A", "C", 0, 0),
    ]

    features = build_pre_match_elo_features(matches, ELO_CONFIG)

    assert features[1] == 0.0
    assert features[2] == 0.0
    assert features[3] == pytest.approx(20.0 / 100.0)


def test_future_results_do_not_change_earlier_pre_match_elo():
    kickoff = datetime(2026, 1, 1, 12, tzinfo=timezone.utc)
    first = make_match(1, kickoff, "A", "B", 1, 0)
    future = make_match(2, kickoff + timedelta(days=1), "A", "B", 2, 0)
    altered_future = make_match(2, kickoff + timedelta(days=1), "A", "B", 0, 3)

    with_future = build_pre_match_elo_features([first, future], ELO_CONFIG)
    with_altered_future = build_pre_match_elo_features(
        [first, altered_future],
        ELO_CONFIG,
    )

    assert with_future[1] == with_altered_future[1] == 0.0


def test_simultaneous_duplicate_team_fixtures_are_rejected():
    kickoff = datetime(2026, 1, 1, 12, tzinfo=timezone.utc)
    matches = [
        make_match(1, kickoff, "A", "B", 1, 0),
        make_match(2, kickoff, "A", "C", 0, 1),
    ]

    with pytest.raises(ValueError, match="multiple fixtures at the same kickoff"):
        build_pre_match_elo_features(matches, ELO_CONFIG)
