"""
predictions/services.py

Business logic ya AI Prediction Dashboard — masoko yote, is_locked
imewekwa server-side (sio blur ya frontend pekee), na form/H2H kwa
MatchOverview.
"""
import logging

from django.conf import settings

from .match_prediction import predict_match
from .models import Match
from .recommendation_engine import (
    generate_recommendation,
    MARKET_DEFINITIONS,
)

logger = logging.getLogger(__name__)

# Model version is now derived from production JSON, not hardcoded


class UnknownTeamError(Exception):
    pass


def compute_global_top_pick(prediction: dict) -> dict:
    """
    Inatafuta chaguo LENYE UHAKIKA MKUBWA ZAIDI KATI YA MASOKO YOTE
    (si 1X2 pekee) — hii ndiyo 'AI Pick ya kweli', tofauti na
    prediction['ai_pick'] (poisson_model.py) ambayo imefungwa 1X2 kwa
    matumizi ya ndani ya model pelee.
    
    NEW LOGIC: Uses canonical Recommendation Engine
    - No hardcoded thresholds - derived from evaluation data
    - Quality gates based on data quality and confidence
    - Returns NULL if no market meets quality requirements
    - Model version derived from production JSON
    - Returns full recommendation metadata for frontend
    """
    from .recommendation_engine import generate_recommendation
    
    # Use the canonical Recommendation Engine
    # NO HARDCODED THRESHOLDS - let the engine determine quality
    recommendation = generate_recommendation(
        prediction,
        # No min_probability - let data quality and evidence speak
        min_probability=0.0,
        # No min_confidence - let the engine assess evidence quality
        min_confidence=0.0,
    )
    
    if recommendation.status == "NO_STRONG_PICK":
        return None

    source = prediction.get("probability_source") or {}
    market_info = source.get("market") or {}
    market_targets = market_info.get("fair_probabilities") or {}
    market_key = recommendation.market_key
    has_direct_market_odds = source.get("type") == "market" and (
        market_key == "1X2"
        or (market_key == "OVER_UNDER_2_5" and market_targets.get("over_2_5") is not None)
    )
    
    return {
        "market_key": market_key,
        "market_label": MARKET_DEFINITIONS[market_key]["label"],
        "option_key": recommendation.option_key,
        "option_label": recommendation.label,
        "probability": round(recommendation.raw_probability, 1),
        # Deprecated field retained for existing snapshot/client consumers.
        "confidence": round(recommendation.raw_probability, 1),
        "probability_basis": "MARKET_ANCHORED_MODEL" if source.get("type") == "market" else "MODEL_ONLY",
        "has_direct_market_odds": has_direct_market_odds,
        # New fields from Recommendation Engine
        "status": recommendation.status,
        "tier": recommendation.tier,
        "data_quality": recommendation.data_quality,
        "model_version": recommendation.model_version,
        "reason": recommendation.reason,
    }


def build_prediction_dashboard(match, viewer_is_subscriber: bool):
    """
    AI Prediction Dashboard — masoko yote, kila moja likiwa na 'ai_pick'
    YAKE MWENYEWE (per-market, si 1X2 pekee tena), PAMOJA na 'top_pick'
    — recommendation MOJA kuu kati ya masoko YOTE 9 (global-best),
    ambayo ikiwa ndani ya soko lililofungwa kwa non-subscriber,
    inaonyesha TU asilimia yake (curiosity tease) bila kufichua soko
    wala chaguo lenyewe.
    """
    try:
        prediction = predict_match(
            match,
        )
    except ValueError as exc:
        raise UnknownTeamError(str(exc)) from exc

    free_markets = set(settings.BASHIRI["FREE_MARKETS"])
    locked_markets = set(settings.BASHIRI["LOCKED_MARKETS"])
    all_market_keys = list(free_markets) + list(locked_markets)
    source = prediction.get("probability_source") or {}
    market_info = source.get("market") or {}
    market_targets = market_info.get("fair_probabilities") or {}
    direct_market_odds = source.get("type") == "market"

    markets = []
    for market_key in all_market_keys:
        definition = MARKET_DEFINITIONS[market_key]
        source_data = prediction[definition["source_key"]]
        is_locked = market_key in locked_markets and not viewer_is_subscriber

        # Special handling for CORRECT_SCORE market
        if market_key == "CORRECT_SCORE":
            # CORRECT_SCORE has predictions list, not traditional options
            predictions = source_data.get("predictions", [])
            top_n = source_data.get("top_n", 10)
            
            options = []
            max_prob = 0.0
            best_option_key = None
            best_option_prob = -1
            
            for pred in predictions[:top_n]:
                prob_pct = pred["probability_percent"]  # Already in percentage (0-100)
                score_key = pred["score"]
                max_prob = max(max_prob, prob_pct)
                if prob_pct > best_option_prob:
                    best_option_prob = prob_pct
                    best_option_key = score_key
                options.append({
                    "key": score_key,
                    "label": f"{pred['home_goals']}-{pred['away_goals']}",
                    "prob": None if is_locked else round(prob_pct / 100, 4),
                    "extra": {
                        "rank": pred["rank"],
                        "home_goals": pred["home_goals"],
                        "away_goals": pred["away_goals"],
                    }
                })
        else:
            # Standard market handling
            options = []
            max_prob = 0.0
            best_option_key = None
            best_option_prob = -1

            for opt in definition["options"]:
                prob_pct = source_data[opt["key"]]
                max_prob = max(max_prob, prob_pct)
                if prob_pct > best_option_prob:
                    best_option_prob = prob_pct
                    best_option_key = opt["key"]
                options.append({
                    "key": opt["key"],
                    "label": opt["label"],
                    "prob": None if is_locked else round(prob_pct / 100, 4),  # Production returns percentages (0-100), convert to probability (0-1) for frontend
                })

        markets.append({
            "key": market_key,
            "label": definition["label"],
            # The feed supplies prices only for 1X2 and (when present) O/U 2.5.
            # Other market percentages are model estimates, never direct quotes.
            "has_direct_market_odds": direct_market_odds and (
                market_key == "1X2"
                or (market_key == "OVER_UNDER_2_5" and market_targets.get("over_2_5") is not None)
            ),
            "probability_basis": "MARKET_ANCHORED_MODEL" if direct_market_odds else "MODEL_ONLY",
            "is_locked": is_locked,
            "is_free": market_key in free_markets,
            "confidence": None if is_locked else round(max_prob, 1),
            # MUHIMU: ai_pick sasa inahesabiwa kwa KILA soko (si 1X2 pekee),
            # ikiwa imefichwa kwa masoko ya locked (sawa na options zenyewe).
            # Correct Score is an exact-score distribution, not an actionable
            # single pick. Keep its ranked model estimates visible without
            # branding the most likely low-probability score as a Bashiri Pick.
            "ai_pick": best_option_key if not is_locked and market_key != "CORRECT_SCORE" else None,
            "options": options,
        })

    markets.sort(key=lambda m: (m["confidence"] is None, -(m["confidence"] or 0)))

    # === TOP PICK — Recommendation MOJA kuu kati ya masoko yote ===
    global_best = compute_global_top_pick(prediction)

    if global_best is not None and match.status == "SCHEDULED":
        create_bashiri_pick_snapshot(match, global_best)
    
    if global_best is None:
        # NO_STRONG_PICK state
        top_pick = {
            "is_locked": False,
            "probability": 0,
            "probability_basis": "MODEL_ONLY",
            "has_direct_market_odds": False,
            "confidence": 0,
            "market_label": None,
            "option_label": None,
            "status": "NO_STRONG_PICK",
            "tier": None,
            "data_quality": "LOW",
            "model_version": prediction.get("model_version", prediction.get("pipeline_version", "unknown")),
            "reason": "No market meets quality requirements",
        }
    else:
        is_top_pick_locked = global_best["market_key"] in locked_markets

        if is_top_pick_locked and not viewer_is_subscriber:
            top_pick = {
                "is_locked": True,
                "probability": global_best["probability"],
                "probability_basis": global_best["probability_basis"],
                "has_direct_market_odds": None,
                "confidence": global_best["confidence"],
                "market_key": None,
                "market_label": None,
                "option_key": None,
                "option_label": None,
                "status": global_best.get("status", "STRONG"),
                "tier": global_best.get("tier"),
                "data_quality": global_best.get("data_quality"),
                "model_version": global_best.get("model_version"),
                "reason": "Unlock to view Bashiri Pick details.",
            }
        else:
            top_pick = {
                "is_locked": False,
                "probability": global_best["probability"],
                "probability_basis": global_best["probability_basis"],
                "has_direct_market_odds": global_best["has_direct_market_odds"],
                "confidence": global_best["confidence"],
                "market_key": global_best.get("market_key"),
                "market_label": global_best["market_label"],
                "option_key": global_best.get("option_key"),
                "option_label": global_best["option_label"],
                "status": global_best.get("status", "STRONG"),
                "tier": global_best.get("tier"),
                "data_quality": global_best.get("data_quality"),
                "model_version": global_best.get("model_version"),
                "reason": global_best.get("reason"),
            }

    return {
        "match_id": match.id,
        "model_version": prediction.get("model_version", prediction.get("pipeline_version", "unknown")),
        "expected_goals": prediction["expected_goals"],
        "top_pick": top_pick,
        "markets": markets,
        # "market": percentages derived from real bookmaker odds (de-vigged);
        # "model": Poisson model only (no odds available for this match).
        "probability_source": {
            "type": source.get("type", "model"),
            "provider": market_info.get("provider"),
            "source_kind": market_info.get("source_kind"),
            "odds_updated_at": market_info.get("updated_at"),
        },
    }


def create_bashiri_pick_snapshot(match, top_pick_data):
    """
    Save the pre-match Bashiri Pick (kept in sync until kickoff, then frozen) for tracking its result.
    """
    from .models import BashiriPickSnapshot

    if match.status != "SCHEDULED":
        return None
    
    # Only create snapshot if there's a valid pick (not NO_STRONG_PICK)
    if top_pick_data.get("status") == "NO_STRONG_PICK":
        return None
    
    if not top_pick_data.get("market_label") or not top_pick_data.get("option_label"):
        return None
    
    values = {
        "market_key": top_pick_data.get("market_key", ""),
        "market_label": top_pick_data.get("market_label", ""),
        "option_key": top_pick_data.get("option_key", ""),
        "option_label": top_pick_data.get("option_label", ""),
        "confidence": top_pick_data.get("confidence", 0),
        "status": "PENDING",
    }

    from django.utils import timezone

    if match.kickoff_at > timezone.now():
        # Until kickoff the snapshot follows the pick users currently see
        # (it can change when fresh market odds arrive).
        snapshot, _ = BashiriPickSnapshot.objects.update_or_create(match=match, defaults=values)
    else:
        # At/after kickoff, return only a snapshot that was actually captured
        # earlier. Creating one now would turn a live/post-match page view into
        # a fabricated pre-match track-record pick.
        snapshot = BashiriPickSnapshot.objects.filter(match=match).first()

    return snapshot


def settle_bashiri_pick_snapshots():
    """
    Settle BashiriPickSnapshot records for finished matches.
    This should be called periodically (e.g., every 5-10 minutes).
    """
    from .models import BashiriPickSnapshot, Match
    from django.utils import timezone
    from .settlement_engine import settle_ai_pick

    # Cancelled fixtures have no outcome to score against. Close snapshots as
    # VOID so they do not remain pending indefinitely.
    cancelled_count = BashiriPickSnapshot.objects.filter(
        status="PENDING", match__status="CANCELLED"
    ).update(status="VOID", settled_at=timezone.now())
    
    # Get pending snapshots for finished matches
    pending_snapshots = BashiriPickSnapshot.objects.filter(
        status="PENDING",
        match__status="FINISHED"
    ).select_related("match")
    
    settled_count = 0
    for snapshot in pending_snapshots:
        match = snapshot.match
        
        if match.outcome_home_score is None or match.outcome_away_score is None:
            continue
        
        # Run settlement engine
        settlement = settle_ai_pick(
            snapshot.market_key,
            snapshot.option_key,
            match.outcome_home_score,
            match.outcome_away_score
        )
        
        # Update snapshot with result
        snapshot.status = settlement.status
        snapshot.actual_home_score = match.outcome_home_score
        snapshot.actual_away_score = match.outcome_away_score
        snapshot.settled_at = timezone.now()
        snapshot.save(update_fields=['status', 'actual_home_score', 'actual_away_score', 'settled_at'])
        
        settled_count += 1
    
    return {"settled_count": settled_count, "cancelled_count": cancelled_count}


def is_prediction_correct(market: str, selection: str, home_score: int, away_score: int) -> bool:
    total_goals = home_score + away_score
    if home_score > away_score:
        actual_1x2 = "home_win"
    elif home_score == away_score:
        actual_1x2 = "draw"
    else:
        actual_1x2 = "away_win"

    if market == "1X2":
        return selection == actual_1x2
    if market == "DOUBLE_CHANCE":
        # Normalize selection to lowercase to match MARKET_DEFINITIONS keys
        normalized_selection = selection.lower()
        allowed = {"1x": {"home_win", "draw"}, "x2": {"draw", "away_win"}, "12": {"home_win", "away_win"}}
        return actual_1x2 in allowed.get(normalized_selection, set())
    if market == "DRAW_NO_BET":
        if actual_1x2 == "draw":
            return False
        if selection == "home_dnb":
            return actual_1x2 == "home_win"
        if selection == "away_dnb":
            return actual_1x2 == "away_win"
        return False
    if market.startswith("OVER_UNDER_"):
        line = float(market.replace("OVER_UNDER_", "").replace("_", "."))
        is_over = total_goals > line
        if selection.startswith("over"):
            return is_over
        if selection.startswith("under"):
            return not is_over
        return False
    if market == "BTTS":
        both_scored = home_score > 0 and away_score > 0
        return both_scored if selection == "btts_yes" else (not both_scored if selection == "btts_no" else False)
    
    # Home Team Goals markets
    if market.startswith("HOME_GOALS_OVER_"):
        line = float(market.replace("HOME_GOALS_OVER_", "").replace("_", "."))
        if selection.startswith("home_over"):
            return home_score > line
        elif selection.startswith("home_under"):
            return home_score < line
        return False
    
    # Away Team Goals markets
    if market.startswith("AWAY_GOALS_OVER_"):
        line = float(market.replace("AWAY_GOALS_OVER_", "").replace("_", "."))
        if selection.startswith("away_over"):
            return away_score > line
        elif selection.startswith("away_under"):
            return away_score < line
        return False
    
    # Correct Score market
    if market == "CORRECT_SCORE":
        # Selection format: "X-Y" (e.g., "2-1")
        if "-" not in selection:
            return False
        try:
            predicted_home, predicted_away = map(int, selection.split("-"))
            return home_score == predicted_home and away_score == predicted_away
        except ValueError:
            return False
    
    return False


def team_form(team_id, exclude_match_id=None, n=5):
    """Form ya matokeo n ya mwisho (mfano 'WWDLW') + wastani wa magoli — kwa Match Overview na Stat Cards."""
    from django.db.models import Q
    from .models import Match

    qs = Match.objects.filter(status="FINISHED").filter(
        Q(home_team_id=team_id) | Q(away_team_id=team_id)
    ).exclude(pk=exclude_match_id).order_by("-kickoff_at")[:n]

    form, goals_scored, matches = [], [], []
    for m in qs:
        is_home = m.home_team_id == team_id
        home_score = m.outcome_home_score
        away_score = m.outcome_away_score
        team_goals = home_score if is_home else away_score
        opp_goals = away_score if is_home else home_score
        goals_scored.append(team_goals)
        result = "W" if team_goals > opp_goals else ("D" if team_goals == opp_goals else "L")
        form.append(result)
        
        opponent = m.away_team if is_home else m.home_team
        matches.append({
            "opponent": opponent.name,
            "opponent_crest": opponent.crest_url,
            "is_home": is_home,
            "team_goals": team_goals,
            "opponent_goals": opp_goals,
            "result": result,
            "date": m.kickoff_at.date().isoformat(),
        })

    return {
        "sequence": "".join(reversed(form)),
        "avg_goals_scored": round(sum(goals_scored) / len(goals_scored), 2) if goals_scored else 0,
        "matches": list(reversed(matches)),
    }


def head_to_head(home_team_id, away_team_id, n=5):
    """Mechi n za mwisho kati ya timu hizi mbili (H2H) — kwa Match Overview."""
    from django.db.models import Q
    from .models import Match

    qs = Match.objects.filter(status="FINISHED").filter(
        Q(home_team_id=home_team_id, away_team_id=away_team_id) |
        Q(home_team_id=away_team_id, away_team_id=home_team_id)
    ).order_by("-kickoff_at")[:n]

    matches = []
    for m in qs:
        # Use regulation-time scores for football outcomes, falling back to the
        # stored full-time scores when the provider did not send regulation data.
        home_score = m.outcome_home_score
        away_score = m.outcome_away_score
        if home_score is None or away_score is None:
            continue
        matches.append({
            "date": m.kickoff_at.date().isoformat(),
            "home_team": m.home_team.name,
            "away_team": m.away_team.name,
            "home_score": home_score,
            "away_score": away_score,
            "result": "H" if home_score > away_score else ("A" if home_score < away_score else "D"),
        })
    return matches


def get_enhanced_team_data(team_id: int, league_id: int) -> dict:
    """
    Get enhanced team data including current standings and form.
    Returns comprehensive team data for AI predictions.
    """
    from .models import Team, TeamStanding
    
    try:
        team = Team.objects.get(id=team_id)
        standing = TeamStanding.objects.filter(team_id=team_id, league_id=league_id).first()
        
        return {
            "team_id": team.id,
            "team_name": team.name,
            "crest_url": team.crest_url,
            "standing": {
                "position": standing.position if standing else None,
                "points": standing.points if standing else None,
                "form_rating": standing.form_rating if standing else 50.0,
                "form": standing.form if standing else None,
                "goals_for": standing.goals_for if standing else None,
                "goals_against": standing.goals_against if standing else None,
                "goal_difference": standing.goal_difference if standing else None,
            } if standing else None
        }
    except Team.DoesNotExist:
        return None


def get_enhanced_h2h_data(home_team_id: int, away_team_id: int, league_id: int) -> dict:
    """
    Get enhanced head-to-head data from the HeadToHead model.
    Returns H2H statistics for AI predictions.
    """
    from .models import HeadToHead
    
    try:
        h2h = HeadToHead.objects.filter(
            Q(home_team_id=home_team_id, away_team_id=away_team_id, league_id=league_id) |
            Q(home_team_id=away_team_id, away_team_id=home_team_id, league_id=league_id)
        ).first()
        
        if h2h:
            return {
                "total_matches": h2h.total_matches,
                "home_wins": h2h.home_wins,
                "draws": h2h.draws,
                "away_wins": h2h.away_wins,
                "home_goals": h2h.home_goals,
                "away_goals": h2h.away_goals,
                "last_5_matches": h2h.last_5_matches,
                "home_win_rate": round((h2h.home_wins / h2h.total_matches) * 100, 1) if h2h.total_matches > 0 else 0,
                "draw_rate": round((h2h.draws / h2h.total_matches) * 100, 1) if h2h.total_matches > 0 else 0,
                "away_win_rate": round((h2h.away_wins / h2h.total_matches) * 100, 1) if h2h.total_matches > 0 else 0,
            }
        return None
    except Exception:
        return None


def build_enhanced_prediction_dashboard(match, viewer_is_subscriber: bool):
    """
    Enhanced AI Prediction Dashboard with team standings and H2H data.
    Includes all 9 markets with enriched context.
    """
    # Get base prediction
    dashboard = build_prediction_dashboard(match, viewer_is_subscriber)
    
    # Add enhanced team data
    home_data = get_enhanced_team_data(match.home_team_id, match.league_id)
    away_data = get_enhanced_team_data(match.away_team_id, match.league_id)
    
    # Add H2H data
    h2h_data = get_enhanced_h2h_data(match.home_team_id, match.away_team_id, match.league_id)
    
    # Enhance dashboard with additional context
    dashboard["team_context"] = {
        "home_team": home_data,
        "away_team": away_data,
        "head_to_head": h2h_data,
    }
    
    return dashboard


def ai_pick_from_prediction(prediction: dict, market_key: str):
    """
    Chaguo la AI (probability kubwa zaidi) kwa soko moja, kutoka kwenye
    prediction iliyokwisha hesabiwa.

    Returns {"option_key", "label", "confidence"} au None.
    `confidence` ni asilimia 0-100: predictions zote za poisson_model tayari
    ziko kwenye asilimia (hakuna kukisia fraction vs percent).
    """
    if market_key not in MARKET_DEFINITIONS:
        return None

    definition = MARKET_DEFINITIONS[market_key]
    source_data = prediction.get(definition["source_key"]) or {}

    if market_key == "CORRECT_SCORE":
        predictions = source_data.get("predictions") or []
        if not predictions:
            return None
        best = max(predictions, key=lambda p: p["probability"])
        return {
            "option_key": best["score"],
            "label": best["score"],
            "confidence": round(float(best["probability_percent"]), 1),
        }

    scored = [
        (opt, source_data.get(opt["key"]))
        for opt in definition["options"]
        if source_data.get(opt["key"]) is not None
    ]
    if not scored:
        return None
    best_opt, value = max(scored, key=lambda item: item[1])
    confidence = round(float(value), 1)
    if not 0.0 <= confidence <= 100.0:
        return None
    return {"option_key": best_opt["key"], "label": best_opt["label"], "confidence": confidence}


def get_ai_recommended_option(match, market_key: str):
    """
    Inarudisha 'option key' yenye probability kubwa zaidi ya soko fulani,
    kutoka kwa AI model KAMILI (si dashboard ya locked-view).
    """
    try:
        prediction = predict_match(match)
    except ValueError:
        return None

    pick = ai_pick_from_prediction(prediction, market_key)
    return pick["option_key"] if pick else None


def annotate_saved_markets_with_ai(items: list) -> list:
    """
    Ongeza `ai_pick` (label) na `ai_confidence` (%) kwa kila saved market.
    Prediction moja tu kwa kila mechi (si mbili kwa kila item kama awali).
    """
    predictions_by_match = {}

    for item in items:
        item["ai_pick"] = None
        item["ai_confidence"] = None
        try:
            match_id = item["match"]["id"]
            if match_id not in predictions_by_match:
                match = Match.objects.select_related(
                    "league", "home_team", "away_team"
                ).get(id=match_id)
                predictions_by_match[match_id] = predict_match(match)
            pick = ai_pick_from_prediction(predictions_by_match[match_id], item["market_key"])
            if pick:
                item["ai_pick"] = pick["label"]
                item["ai_confidence"] = pick["confidence"]
        except Exception:
            logger.warning("AI pick unavailable for saved market %s", item.get("id"), exc_info=True)

    return items


def build_match_analysis(match, viewer_is_subscriber: bool):
    """
    Uchambuzi KAMILI wa baada ya mechi — masoko 9, kila moja likionyesha
    AI ilisema nini, chaguo lipi lilitokea kweli, na AI ilikuwa sahihi
    au la. AI Scorecard (X/9) inaonyeshwa kwa WOTE (hata non-subscriber)
    kama 'teaser' — LAKINI namba za masoko 6 ya locked hazionyeshwi
    (server-side hiding, sawa na Dashboard ya kabla ya mechi).
    """
    try:
        prediction = predict_match(
            match,
        )
    except ValueError as exc:
        raise UnknownTeamError(str(exc)) from exc

    home_score = match.outcome_home_score
    away_score = match.outcome_away_score

    free_markets = set(settings.BASHIRI["FREE_MARKETS"])
    locked_markets = set(settings.BASHIRI["LOCKED_MARKETS"])
    all_market_keys = list(free_markets) + list(locked_markets)

    global_best = compute_global_top_pick(prediction)
    ai_recommendation = {
        "status": "NO_STRONG_PICK",
        "market_key": None,
        "option_key": None,
        "market_label": None,
        "option_label": None,
        "confidence": 0,
        "tier": None,
        "data_quality": "LOW",
        "reason": "Hakuna soko lenye uhakika wa kutosha kwa mechi hii.",
        "was_correct": None,
    }

    if global_best is not None:
        market_key = global_best["market_key"]
        option_key = global_best["option_key"]
        market_label = MARKET_DEFINITIONS[market_key]["label"]
        option_label = global_best["option_label"]
        was_correct = is_prediction_correct(market_key, option_key, home_score, away_score)

        ai_recommendation = {
            "status": global_best.get("status", "STRONG"),
            "market_key": market_key,
            "option_key": option_key,
            "market_label": market_label,
            "option_label": option_label,
            "confidence": global_best.get("confidence", 0),
            "tier": global_best.get("tier"),
            "data_quality": global_best.get("data_quality", "LOW"),
            "reason": global_best.get("reason", "Recommendation ya AI."),
            "was_correct": bool(was_correct),
        }

    markets = []
    correct_count = 0

    for market_key in all_market_keys:
        definition = MARKET_DEFINITIONS[market_key]
        source_data = prediction[definition["source_key"]]
        is_locked = market_key in locked_markets and not viewer_is_subscriber

        # Special handling for CORRECT_SCORE market
        if market_key == "CORRECT_SCORE":
            # CORRECT_SCORE has predictions list, not traditional options
            predictions = source_data.get("predictions", [])
            if not predictions:
                continue  # Skip if no predictions available
            
            # Get best prediction (highest probability)
            best_pred = max(predictions, key=lambda p: p["probability"])
            best_ai_key = best_pred["score"]
            
            ai_correct = is_prediction_correct(market_key, best_ai_key, home_score, away_score)
            if ai_correct:
                correct_count += 1

            options = []
            for pred in predictions[:10]:  # Top 10
                score_key = pred["score"]
                was_actual = is_prediction_correct(market_key, score_key, home_score, away_score)
                options.append({
                    "key": score_key,
                    "label": f"{pred['home_goals']}-{pred['away_goals']}",
                    "prob": None if is_locked else round(pred["probability_percent"] / 100, 4),
                    "was_actual_outcome": None if is_locked else was_actual,
                    "extra": {
                        "rank": pred["rank"],
                        "home_goals": pred["home_goals"],
                        "away_goals": pred["away_goals"],
                    }
                })
        else:
            # Standard market handling
            best_ai_key = max(definition["options"], key=lambda o: source_data[o["key"]])["key"]
            ai_correct = is_prediction_correct(market_key, best_ai_key, home_score, away_score)
            if ai_correct:
                correct_count += 1

            options = []
            for opt in definition["options"]:
                prob_pct = source_data[opt["key"]]
                was_actual = is_prediction_correct(market_key, opt["key"], home_score, away_score)
                options.append({
                    "key": opt["key"],
                    "label": opt["label"],
                    "prob": None if is_locked else round(prob_pct / 100, 4),
                    "was_actual_outcome": None if is_locked else was_actual,
                })

        markets.append({
            "key": market_key,
            "label": definition["label"],
            "is_locked": is_locked,
            "is_free": market_key in free_markets,
            "ai_pick": None if is_locked else best_ai_key,
            "ai_was_correct": None if is_locked else ai_correct,
            "options": options,
        })

    return {
        "model_version": prediction.get("model_version", prediction.get("pipeline_version", "unknown")),
        "ai_scorecard": {"correct": correct_count, "total": len(all_market_keys)},
        "ai_recommendation": ai_recommendation,
        "expected_goals": prediction["expected_goals"],
        "actual_score": {"home": home_score, "away": away_score},
        "markets": markets,
    }
