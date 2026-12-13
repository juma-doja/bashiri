"""
Tests for:
  * team-name resolution (whole-word, ambiguity rejected)
  * market-anchored predictions (implied xG reproduces market odds)
  * free odds parsing / fixture matching (football-data.co.uk fixtures.csv)
  * get_market_probabilities only trusts the free provider
"""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from predictions import free_odds_service as fo
from predictions.match_prediction import predict_match
from predictions.ml import poisson_model as pm
from predictions.models import League, Match, OddsBookmaker, Team


# ----------------------------------------------------------------------
# Team resolution
# ----------------------------------------------------------------------

class TestTeamResolution:

    def test_short_name_resolves_to_unique_trained_team(self):
        result = pm.predict_fixture("Serie A", "Napoli", "Como")
        assert result["fixture"]["home_team"] == "SSC Napoli"
        assert result["fixture"]["away_team"] == "Como 1907"
        assert result["cold_start"]["used"] is False

    def test_ambiguous_name_is_rejected_not_cold_started(self):
        with pytest.raises(ValueError, match="utata"):
            pm.predict_fixture("EPL", "Manchester", "Arsenal FC")

    def test_truly_unknown_team_is_marked_cold_start(self):
        result = pm.predict_fixture("EPL", "New Club FC", "Arsenal FC")
        assert result["cold_start"]["used"] is True


# ----------------------------------------------------------------------
# Market anchor
# ----------------------------------------------------------------------

MARKET = {"home": 0.50, "draw": 0.26, "away": 0.24, "over_2_5": 0.53,
          "provider": "test", "updated_at": "2026-12-11T00:00:00+00:00"}


class TestMarketAnchor:

    def test_implied_xg_reproduces_market_1x2(self):
        h, a, fit = pm.implied_xg_from_market(0.50, 0.26, 0.24, 0.53)
        ph, pd_, pa, po = pm._markets_from_matrix(pm._score_matrix(h, a))
        assert fit["rmse"] < pm.MARKET_FIT_MAX_RMSE
        assert abs(ph - 0.50) < 0.03 and abs(pa - 0.24) < 0.03
        assert abs(po - 0.53) < 0.05
        assert h > a  # favourite at home scores more

    def test_prediction_uses_market_when_given(self):
        result = pm.predict_fixture("EPL", "Arsenal FC", "Chelsea FC", market_probabilities=MARKET)
        src = result["probability_source"]
        assert src["type"] == "market"
        assert src["market"]["provider"] == "test"
        home = result["match_result"]["home_win"]
        assert abs(home - 50.0) < 3.0

    def test_all_markets_stay_consistent_when_market_anchored(self):
        r = pm.predict_fixture("EPL", "Arsenal FC", "Chelsea FC", market_probabilities=MARKET)
        mr = r["match_result"]
        assert abs(mr["home_win"] + mr["draw"] + mr["away_win"] - 100.0) < 0.2
        assert abs(r["btts"]["btts_yes"] + r["btts"]["btts_no"] - 100.0) < 0.2

    def test_model_used_without_market(self):
        r = pm.predict_fixture("EPL", "Arsenal FC", "Chelsea FC")
        assert r["probability_source"]["type"] == "model"
        assert r["probability_source"]["market"] is None

    def test_invalid_market_falls_back_to_model(self):
        bad = dict(MARKET, home=1.5)
        r = pm.predict_fixture("EPL", "Arsenal FC", "Chelsea FC", market_probabilities=bad)
        assert r["probability_source"]["type"] == "model"
        assert "market_rejected" in r["probability_source"]


# ----------------------------------------------------------------------
# fixtures.csv parsing and matching
# ----------------------------------------------------------------------

CSV = (
    "﻿Div,Date,Time,HomeTeam,AwayTeam,AvgH,AvgD,AvgA,Avg>2.5,Avg<2.5,B365H,B365D,B365A\n"
    "E1,08/12/2026,19:45,QPR,Wolves,2.90,3.40,2.40,1.95,1.85,3.0,3.4,2.3\n"
    "E0,12/12/2026,15:00,Arsenal,Chelsea,,,,,,1.80,3.80,4.50\n"
    "SC0,12/12/2026,15:00,Celtic,Rangers,1.9,3.6,3.8,1.7,2.1,,,\n"
)


class TestFixturesCsv:

    def test_parse_supported_divisions_with_fallback_prices(self):
        rows = fo.parse_fixtures_csv(CSV)
        assert [r["league_key"] for r in rows] == ["Championship", "EPL"]
        qpr = rows[0]
        assert qpr["home_win_odds"] == Decimal("2.90") and qpr["over_odds"] == Decimal("1.95")
        ars = rows[1]  # Avg missing -> B365 fallback, no O/U
        assert ars["home_win_odds"] == Decimal("1.80") and ars["over_odds"] is None

    def test_team_similarity_handles_short_names(self):
        assert fo.team_similarity("Man United", "Manchester United FC") >= 0.5
        assert fo.team_similarity("Ath Madrid", "Club Atlético de Madrid") >= 0.5
        assert fo.team_similarity("Arsenal", "Chelsea FC") < 0.5


@pytest.fixture
def league_and_match(db):
    league = League.objects.create(code="ZZ1", name="Test Championship", poisson_key="Championship")
    home = Team.objects.create(league=league, name="Queens Park Rangers FC", external_id=990001)
    away = Team.objects.create(league=league, name="Wolverhampton Wanderers FC", external_id=990002)
    match = Match.objects.create(
        external_id=990100, league=league, home_team=home, away_team=away,
        kickoff_at=timezone.now() + timedelta(days=1), status="SCHEDULED",
    )
    return league, match


@pytest.mark.django_db
class TestFreeOddsSync:

    def _csv_for(self, match):
        d = match.kickoff_at.strftime("%d/%m/%Y")
        return ("Div,Date,Time,HomeTeam,AwayTeam,AvgH,AvgD,AvgA,Avg>2.5,Avg<2.5\n"
                f"E1,{d},19:45,QPR,Wolves,2.90,3.40,2.40,1.95,1.85\n")

    def test_sync_attaches_odds_via_verified_name_map(self, league_and_match):
        _, match = league_and_match
        summary = fo.sync_free_odds(self._csv_for(match))
        assert summary["matched"] == 1
        odds = OddsBookmaker.objects.get(match=match, bookmaker_name=fo.FREE_ODDS_PROVIDER, market_type="1X2")
        assert odds.home_win_odds == Decimal("2.90") and odds.is_live is False

    def test_sync_is_idempotent(self, league_and_match):
        _, match = league_and_match
        fo.sync_free_odds(self._csv_for(match))
        summary = fo.sync_free_odds(self._csv_for(match))
        assert summary["updated"] == 0 and summary["unchanged"] == 1 and summary["created"] == 0
        assert OddsBookmaker.objects.filter(match=match, market_type="1X2").count() == 1

    def test_market_probabilities_are_devigged(self, league_and_match):
        _, match = league_and_match
        fo.sync_free_odds(self._csv_for(match))
        p = fo.get_market_probabilities(match)
        assert abs(p["home"] + p["draw"] + p["away"] - 1.0) < 1e-9
        assert p["home"] < p["away"]  # 2.90 vs 2.40
        assert 0 < p["over_2_5"] < 1

    def test_other_bookmakers_are_never_trusted(self, league_and_match):
        _, match = league_and_match
        OddsBookmaker.objects.create(
            match=match, bookmaker_name="Bet365", market_type="1X2", is_live=True,
            home_win_odds=Decimal("1.10"), draw_odds=Decimal("9.0"), away_win_odds=Decimal("20.0"),
        )
        assert fo.get_market_probabilities(match) is None

    def test_stale_odds_are_ignored(self, league_and_match):
        _, match = league_and_match
        fo.sync_free_odds(self._csv_for(match))
        OddsBookmaker.objects.filter(match=match).update(
            last_updated=timezone.now() - fo.MAX_ODDS_AGE - timedelta(hours=1)
        )
        assert fo.get_market_probabilities(match) is None

    def test_predict_match_uses_market_then_model(self, league_and_match):
        _, match = league_and_match
        assert predict_match(match)["probability_source"]["type"] == "model"
        fo.sync_free_odds(self._csv_for(match))
        r = predict_match(match)
        assert r["probability_source"]["type"] == "market"
        assert r["match_result"]["away_win"] > r["match_result"]["home_win"]


# ----------------------------------------------------------------------
# AI pick summary used by saved markets (views + PDF)
# ----------------------------------------------------------------------

class TestAiPickFromPrediction:

    def test_low_probability_is_not_inflated(self):
        from predictions.services import ai_pick_from_prediction
        prediction = {"correct_score": {"predictions": [
            {"score": "4-3", "probability": 0.008, "probability_percent": 0.8},
        ]}}
        pick = ai_pick_from_prediction(prediction, "CORRECT_SCORE")
        assert pick == {"option_key": "4-3", "label": "4-3", "confidence": 0.8}

    def test_picks_highest_option_as_percentage(self):
        from predictions.services import ai_pick_from_prediction
        prediction = pm.predict_fixture("EPL", "Arsenal FC", "Chelsea FC")
        pick = ai_pick_from_prediction(prediction, "1X2")
        values = prediction["match_result"]
        assert pick["option_key"] == max(values, key=values.get)
        assert pick["confidence"] == round(max(values.values()), 1)

    def test_unknown_market_returns_none(self):
        from predictions.services import ai_pick_from_prediction
        assert ai_pick_from_prediction({}, "NOPE") is None


@pytest.mark.django_db
def test_odds_api_shows_only_real_market_prices():
    """Legacy/synthetic bookmaker rows must never reach users."""
    from datetime import timedelta
    from decimal import Decimal

    from django.core.cache import cache
    from django.utils import timezone
    from rest_framework.test import APIClient

    from predictions.free_odds_service import FREE_ODDS_PROVIDER
    from predictions.models import League, Match, OddsBookmaker, Team

    cache.clear()
    league = League.objects.create(name="Premier League", code="PL", poisson_key="EPL")
    home = Team.objects.create(name="Fulham FC", league=league)
    away = Team.objects.create(name="Brentford FC", league=league)
    match = Match.objects.create(
        external_id=990001, league=league, home_team=home, away_team=away,
        kickoff_at=timezone.now() + timedelta(days=1), status="SCHEDULED",
    )
    OddsBookmaker.objects.create(match=match, bookmaker_name=FREE_ODDS_PROVIDER, market_type="1X2",
                                 home_win_odds=Decimal("3.01"), draw_odds=Decimal("3.48"), away_win_odds=Decimal("2.25"))
    OddsBookmaker.objects.create(match=match, bookmaker_name="Bet365", market_type="1X2",
                                 home_win_odds=Decimal("9.99"), draw_odds=Decimal("9.99"), away_win_odds=Decimal("9.99"))

    client = APIClient()
    detail = client.get(f"/api/predictions/matches/{match.id}/odds/").json()
    assert [o["bookmaker_name"] for o in detail["odds"]] == [FREE_ODDS_PROVIDER]

    listing = client.get("/api/predictions/odds/").json()
    rows = listing if isinstance(listing, list) else listing.get("results", listing.get("odds", []))
    assert all(o["bookmaker_name"] == FREE_ODDS_PROVIDER for o in rows)
