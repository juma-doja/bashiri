from __future__ import annotations

import math
from itertools import groupby
from typing import Dict, Iterable, Mapping, TYPE_CHECKING

if TYPE_CHECKING:
    from .models import Match


def build_pre_match_elo_features(
    matches: Iterable[Match],
    elo_config: Mapping[str, float],
) -> Dict[int, float]:
    """Rebuild chronological Elo features without using a fixture's result early."""
    initial_rating = float(elo_config["initial_rating"])
    k_factor = float(elo_config["k_factor"])
    home_advantage = float(elo_config["home_advantage_points"])
    scale = float(elo_config["scale"])

    if not all(
        math.isfinite(value)
        for value in (initial_rating, k_factor, home_advantage, scale)
    ):
        raise ValueError("Historical Elo configuration must be finite.")
    if initial_rating <= 0 or k_factor <= 0 or home_advantage < 0 or scale <= 0:
        raise ValueError("Historical Elo configuration is outside its valid range.")

    ordered_matches = sorted(
        matches,
        key=lambda match: (match.kickoff_at, match.pk),
    )
    ratings = {}
    features = {}

    for _, kickoff_matches in groupby(
        ordered_matches,
        key=lambda match: match.kickoff_at,
    ):
        kickoff_matches = list(kickoff_matches)
        baseline = ratings.copy()
        updates = {}
        participating_teams = set()

        for match in kickoff_matches:
            home_team = match.home_team.name.strip()
            away_team = match.away_team.name.strip()
            if not home_team or not away_team or home_team == away_team:
                raise ValueError(f"Invalid teams on historical match {match.pk}.")
            if home_team in participating_teams or away_team in participating_teams:
                raise ValueError("A team appears in multiple fixtures at the same kickoff.")
            participating_teams.update((home_team, away_team))

            home_rating = baseline.get(home_team, initial_rating)
            away_rating = baseline.get(away_team, initial_rating)
            features[match.pk] = (home_rating - away_rating) / scale

            home_goals = int(match.outcome_home_score)
            away_goals = int(match.outcome_away_score)
            if home_goals < 0 or away_goals < 0:
                raise ValueError(f"Invalid score on historical match {match.pk}.")

            venue_advantage = (
                0.0 if match.neutral_venue is True else home_advantage
            )
            rating_difference = home_rating + venue_advantage - away_rating
            logistic_value = math.log(10.0) * rating_difference / 400.0
            if logistic_value >= 0:
                expected_home = 1.0 / (1.0 + math.exp(-logistic_value))
            else:
                exp_value = math.exp(logistic_value)
                expected_home = exp_value / (1.0 + exp_value)

            if home_goals > away_goals:
                actual_home = 1.0
            elif home_goals < away_goals:
                actual_home = 0.0
            else:
                actual_home = 0.5

            margin = abs(home_goals - away_goals)
            effective_k = k_factor * (
                math.sqrt(1.0 + margin) if margin > 1 else 1.0
            )
            updates[home_team] = updates.get(home_team, 0.0) + (
                effective_k * (actual_home - expected_home)
            )
            updates[away_team] = updates.get(away_team, 0.0) + (
                effective_k * ((1.0 - actual_home) - (1.0 - expected_home))
            )

        for team, delta in updates.items():
            ratings[team] = baseline.get(team, initial_rating) + delta

    return features
