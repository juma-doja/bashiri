"""
Single entry point for predicting a stored Match.

Every caller that has a Match object (dashboard, daily picks, AI pick,
high-confidence snapshots, settlement) goes through predict_match(), so the
same probabilities are shown, picked and settled.

Source of probabilities:
  * fresh free market odds exist  -> market-implied xG ("market")
  * otherwise                     -> Poisson production model ("model")
"""
from __future__ import annotations

import logging
from typing import Any, Dict, Optional

from .free_odds_service import get_market_probabilities
from .ml.poisson_model import predict_fixture
from .models import Match

logger = logging.getLogger(__name__)


def predict_match(
    match: Match,
    *,
    elo_scaled: Optional[float] = None,
    use_market: bool = True,
) -> Dict[str, Any]:
    market = None
    if use_market:
        try:
            market = get_market_probabilities(match)
        except Exception:  # odds are optional; never block a prediction
            logger.exception("Could not read market odds for match %s", match.pk)
            market = None

    return predict_fixture(
        match.league.poisson_key,
        match.home_team.name,
        match.away_team.name,
        elo_scaled=elo_scaled,
        neutral_venue=match.neutral_venue,
        market_probabilities=market,
    )
