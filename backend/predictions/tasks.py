"""predictions/tasks.py — Celery: sync + generate_daily_picks."""
import logging
import time
import uuid
from functools import wraps
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.core.management import call_command
from django.db.models import Count, F, Q
from django.utils import timezone
import requests

from .match_prediction import predict_match
from .ml.poisson_model import load_models
from .models import Match, League, Team, TeamStanding, HeadToHead
from .sync_service import merge_match_provider_state, parse_match_sync_data

logger = logging.getLogger(__name__)


def apply_match_sync_payload(match, synced, source_label):
    """Apply provider state without allowing stale polls to rewind a match."""
    from django.db import transaction

    with transaction.atomic():
        current = Match.objects.select_for_update().get(pk=match.pk)
        safe_state = merge_match_provider_state(current, synced, source_label)
        if safe_state["ignored"]:
            return False

        fields_to_update = []
        if safe_state["status"] != current.status:
            current.status = safe_state["status"]
            fields_to_update.append("status")

        if safe_state["home_score"] != current.home_score or safe_state["away_score"] != current.away_score:
            current.home_score = safe_state["home_score"]
            current.away_score = safe_state["away_score"]
            fields_to_update.extend(["home_score", "away_score"])

        regulation_home = safe_state["regular_time_home_score"]
        regulation_away = safe_state["regular_time_away_score"]
        if regulation_home is not None and regulation_away is not None:
            if (
                regulation_home != current.regular_time_home_score
                or regulation_away != current.regular_time_away_score
            ):
                current.regular_time_home_score = regulation_home
                current.regular_time_away_score = regulation_away
                fields_to_update.extend([
                    "regular_time_home_score", "regular_time_away_score"
                ])

        if not fields_to_update:
            return False

        fields_to_update.append("updated_at")
        current.save(update_fields=fields_to_update)
        logger.info(
            "%s updated match #%s -> %s (%s-%s)",
            source_label, current.pk, current.status, current.home_score, current.away_score,
        )
        return True


def prevent_task_overlap(lock_name, timeout_seconds):
    """Prevent duplicate Celery deliveries from running the same expensive job together."""
    def decorate(task_function):
        @wraps(task_function)
        def wrapped(*args, **kwargs):
            from django.core.cache import cache

            resolved_lock_name = lock_name(*args, **kwargs) if callable(lock_name) else lock_name
            cache_key = f"celery-task-lock:{resolved_lock_name}"
            token = uuid.uuid4().hex
            if not cache.add(cache_key, token, timeout=timeout_seconds):
                logger.info("Skipping %s: another invocation is still running", resolved_lock_name)
                return f"{resolved_lock_name}: skipped (already running)"

            try:
                return task_function(*args, **kwargs)
            finally:
                # Do not release a lock that expired and was acquired by another worker.
                if cache.get(cache_key) == token:
                    cache.delete(cache_key)

        return wrapped
    return decorate


@shared_task
def sync_daily_task():
    """
    Celery task for daily incremental sync.
    This keeps current and upcoming fixtures updated between full history imports.
    """
    call_command("sync_daily")
    return "sync_daily imekamilika"


@shared_task
def sync_historical_task():
    """
    Celery task for the repeat-safe historical sync across available leagues/seasons.
    Celery Beat schedules it daily at 02:35 Africa/Dar_es_Salaam.
    """
    call_command("sync_historical", "--all-available")
    return "sync_historical imekamilika kwa leagues na seasons zote zilizowekwa."


@shared_task
def generate_daily_picks():
    """
    Kwa kila mechi ya LEO, tengeneza AI_PICK Card ikitumia soko BORA
    ZAIDI KATI YA MASOKO 3 YA BURE PEKEE (1X2, O/U 2.5, BTTS) — Feed
    ni content tuli (haiwezi kubadilika kwa kila mtazamaji kama
    Dashboard inavyoweza), kwa hiyo hatuwezi kuonyesha 'tease' ya soko
    lililofungwa hapa bila muktadha wa subscription ya mtu binafsi.
    
    UPDATED: Now uses canonical Recommendation Engine for consistency.
    """
    from feed.models import Card
    from .services import MARKET_DEFINITIONS
    from .recommendation_engine import generate_recommendation

    today = timezone.localdate()
    end_date = today + timedelta(days=2)  # Generate picks for today + 2 days ahead (3 days total)
    upcoming_matches = Match.objects.filter(
        kickoff_at__date__range=[today, end_date], status="SCHEDULED"
    ).select_related("league", "home_team", "away_team")

    free_market_keys = settings.BASHIRI["FREE_MARKETS"]
    created_count = 0
    skipped_count = 0
    no_pick_count = 0

    for match in upcoming_matches:
        already_exists = Card.objects.filter(type="AI_PICK", match_id=match.id).exists()
        if already_exists:
            continue

        try:
            prediction = predict_match(
                match,
            )
        except ValueError as exc:
            logger.warning(f"Skipping AI pick kwa {match}: {exc}")
            skipped_count += 1
            continue

        # Use canonical Recommendation Engine with free market filter
        # NO HARDCODED THRESHOLDS - let the engine determine quality
        recommendation = generate_recommendation(
            prediction,
            market_filter=free_market_keys,
            min_probability=0.0,  # No hardcoded threshold
            min_confidence=0.0,  # No hardcoded threshold
        )

        if recommendation.status == "NO_STRONG_PICK":
            logger.info(f"No strong pick for {match}: {recommendation.reason}")
            no_pick_count += 1
            continue

        card_type = "BIG_MATCH" if match.is_big_match else "AI_PICK"

        Card.objects.create(
            type=card_type,
            match_id=match.id,
            data={
                "match": {
                    "home_team": match.home_team.name,
                    "away_team": match.away_team.name,
                    "league": match.league.name,
                    "kickoff_at": match.kickoff_at.isoformat(),
                    "is_big_match": match.is_big_match,
                },
                "ai_pick": {
                    "market_key": recommendation.market_key,
                    "market_label": MARKET_DEFINITIONS[recommendation.market_key]["label"],
                    "option_key": recommendation.option_key,
                    "option_label": recommendation.label,
                    "confidence": round(recommendation.raw_probability, 1),
                    "tier": recommendation.tier,
                    "data_quality": recommendation.data_quality,
                    "model_version": recommendation.model_version,
                },
                "reasons": [
                    recommendation.reason,
                ],
            },
        )
        created_count += 1

    logger.info(f"generate_daily_picks: created={created_count}, skipped={skipped_count}, no_pick={no_pick_count}")
    return f"AI Picks: created={created_count}, skipped={skipped_count}, no_pick={no_pick_count}"


@shared_task
@prevent_task_overlap("football-data-match-status-sync", timeout_seconds=60 * 60)
def sync_live_and_upcoming_matches():
    """
    Sync NDOGO, ya HARAKA — inasasisha status/score za mechi zinazoweza
    kubadilika HIVI SASA pekee (kickoff imepita lakini bado 'SCHEDULED',
    au tayari 'LIVE'). Haivuti ligi nzima — inaita football-data.org
    /matches/{id} kwa kila mechi husika pekee, ili kubaki ndani ya rate
    limit (10 req/min). Celery Beat: kila dakika 1.
    """
    from django.core.cache import cache

    api_key = settings.FOOTBALL_DATA_API_KEY
    if not api_key:
        logger.error("FOOTBALL_DATA_API_KEY haijawekwa — sync_live_and_upcoming_matches imesimama.")
        return "FOOTBALL_DATA_API_KEY haijawekwa."

    import requests

    headers = {"X-Auth-Token": api_key}
    base_url = settings.BASHIRI["FOOTBALL_DATA_BASE_URL"]
    now = timezone.now()

    candidates = Match.objects.filter(
        Q(status="LIVE")
        | Q(status="SCHEDULED", kickoff_at__lte=now, kickoff_at__gte=now - timedelta(hours=4))
    )[:20]  # kikomo cha usalama dhidi ya rate limit kwa run moja

    if not candidates:
        return "sync_live_and_upcoming_matches: hakuna mechi za kuangalia sasa."

    updated_count = 0
    checked_count = 0
    data_changed = False

    for match in candidates:
        url = f"{base_url}/matches/{match.external_id}"
        resp = requests.get(url, headers=headers, timeout=60)

        if resp.status_code == 429:
            logger.warning("Rate limited kwenye quick sync, tunasubiri sekunde 60...")
            time.sleep(60)
            resp = requests.get(url, headers=headers, timeout=60)

        if resp.status_code != 200:
            logger.warning(f"Quick sync: error {resp.status_code} kwa match #{match.id}")
            time.sleep(6.5)
            continue

        checked_count += 1
        data = resp.json()
        try:
            synced = parse_match_sync_data(data)
        except Exception as exc:
            logger.warning("Quick sync: unsupported match payload for #%s: %s", match.id, exc)
            time.sleep(6.5)
            continue
        if apply_match_sync_payload(match, synced, "Quick sync"):
            updated_count += 1
            data_changed = True

        time.sleep(6.5)  # heshimu rate limit 10 req/min

    # Invalidate cache if any live match data changed
    if data_changed:
        cache.delete("live_matches")
        logger.info("Cache invalidated: live_matches")

    return f"sync_live_and_upcoming_matches: {updated_count} zimebadilika kati ya {checked_count} zilizoangaliwa"


@shared_task
@prevent_task_overlap("football-data-match-status-sync", timeout_seconds=60 * 60)
def sync_recently_finished_matches():
    """
    Sync mechi zilizoisha hivi karibuni (masaa 72 zilopita).
    Hii inahakikisha mechi zilizoisha siku 3 zilopita zinasasishwa haraka
    badala ya kusubiri sync_daily ya asubuhi.
    Celery Beat: kila dakika 5.
    """
    from django.core.cache import cache

    api_key = settings.FOOTBALL_DATA_API_KEY
    if not api_key:
        logger.error("FOOTBALL_DATA_API_KEY haijawekwa — sync_recently_finished_matches imesimama.")
        return "FOOTBALL_DATA_API_KEY haijawekwa."

    import requests

    headers = {"X-Auth-Token": api_key}
    base_url = settings.BASHIRI["FOOTBALL_DATA_BASE_URL"]
    now = timezone.now()

    # Angalia mechi zilizoisha ndani ya masaa 72 zilopita
    candidates = Match.objects.filter(
        Q(status="SCHEDULED") | Q(status="LIVE"),
        kickoff_at__gte=now - timedelta(hours=72),
        kickoff_at__lte=now - timedelta(hours=1)  # Epuka mechi zinazoendelea
    ).select_related("league", "home_team", "away_team")[:15]

    if not candidates:
        return "sync_recently_finished_matches: hakuna mechi za kuangalia."

    updated_count = 0
    checked_count = 0
    data_changed = False

    for match in candidates:
        url = f"{base_url}/matches/{match.external_id}"
        resp = requests.get(url, headers=headers, timeout=60)

        if resp.status_code == 429:
            logger.warning("Rate limited kwenye finished matches sync, tunasubiri sekunde 60...")
            time.sleep(60)
            resp = requests.get(url, headers=headers, timeout=60)

        if resp.status_code != 200:
            logger.warning(f"Finished sync: error {resp.status_code} kwa match #{match.id}")
            time.sleep(6.5)
            continue

        checked_count += 1
        data = resp.json()
        try:
            synced = parse_match_sync_data(data)
        except Exception as exc:
            logger.warning("Finished sync: unsupported match payload for #%s: %s", match.id, exc)
            time.sleep(6.5)
            continue
        if apply_match_sync_payload(match, synced, "Finished sync"):
            updated_count += 1
            data_changed = True

        time.sleep(6.5)  # heshimu rate limit 10 req/min

    # Invalidate cache if any finished match data changed
    if data_changed:
        cache.delete("live_matches")
        cache.delete("feed_list")
        # Invalidate all finished matches cache keys
        cache.delete_many([key for key in cache.keys("finished_matches_*")])
        logger.info("Cache invalidated: live_matches, feed_list, and finished_matches_*")

    return f"sync_recently_finished_matches: {updated_count} zimebadilika kati ya {checked_count} zilizoangaliwa"


@shared_task
@prevent_task_overlap("ai-track-record-snapshot", timeout_seconds=2 * 60 * 60)
def generate_ai_track_record_snapshot():
    """
    Kila siku (04:00), hesabu utendaji wa Bashiri Picks zilizorekodiwa
    kabla ya kickoff pekee. Usirudie kutabiri historia kwa model artifact
    ya sasa: artifact inaweza kuwa imefunzwa kwa matokeo hayo hayo.
    """
    from .models import AITrackRecordSnapshot, BashiriPickSnapshot

    eligible_picks = BashiriPickSnapshot.objects.filter(
        status__in=["WON", "LOST"],
        created_at__lte=F("match__kickoff_at"),
    ).select_related("match__league", "match__home_team", "match__away_team")

    overall_stats = {}
    league_stats = {}

    def add_result(stats, key, is_correct):
        bucket = stats.setdefault(key, {"correct": 0, "total": 0})
        bucket["total"] += 1
        bucket["correct"] += int(is_correct)

    for pick in eligible_picks.iterator(chunk_size=500):
        add_result(overall_stats, pick.market_key, pick.status == "WON")
        league_stats.setdefault(pick.match.league.poisson_key, {})
        add_result(
            league_stats[pick.match.league.poisson_key],
            pick.market_key,
            pick.status == "WON",
        )

    def finalize(stats):
        return {
            key: {
                "correct": values["correct"],
                "total": values["total"],
                "accuracy_percentage": round(values["correct"] / values["total"] * 100, 1),
            }
            for key, values in sorted(stats.items())
        }

    overall_finalized = finalize(overall_stats)
    leagues_finalized = {
        league_key: {"markets": finalize(markets)}
        for league_key, markets in league_stats.items()
    }

    # Rolling eight-week chart of settled, pre-kickoff Bashiri Picks.
    weekly_trend = []
    now = timezone.now()
    for i in range(7, -1, -1):
        week_end = now - timedelta(weeks=i)
        week_start = week_end - timedelta(days=7)
        week_picks = eligible_picks.filter(settled_at__gte=week_start, settled_at__lt=week_end)
        counts = week_picks.aggregate(
            total=Count("id"), correct=Count("id", filter=Q(status="WON"))
        )
        total = counts["total"] or 0
        if total == 0:
            continue
        weekly_trend.append({
            "week_start": week_start.date().isoformat(),
            "accuracy_percentage": round((counts["correct"] / total) * 100, 1),
        })

    # Lowest-confidence successful picks, sourced from actual pre-match snapshots.
    candidates = eligible_picks.filter(status="WON").order_by("confidence", "-settled_at")[:5]
    boldest_calls = []
    for pick in candidates:
        boldest_calls.append({
            "match_id": pick.match_id,
            "home_team": pick.match.home_team.name,
            "away_team": pick.match.away_team.name,
            "ai_confidence": round(pick.confidence, 1),
            "ai_predicted": pick.option_label,
            "date": pick.match.kickoff_at.date().isoformat(),
        })

    AITrackRecordSnapshot.objects.create(data={
        "record_basis": "BASHIRI_PICK_SNAPSHOTS_PRE_KICKOFF",
        "overall": {"markets": overall_finalized},
        "leagues": leagues_finalized,
        "weekly_trend": weekly_trend,
        "boldest_calls": boldest_calls,
    })

    # Weka snapshots 30 za mwisho pekee (epuka database kujaa)
    old_ids = list(
        AITrackRecordSnapshot.objects.order_by("-generated_at").values_list("id", flat=True)[30:]
    )
    if old_ids:
        AITrackRecordSnapshot.objects.filter(id__in=old_ids).delete()

    return f"AI Track Record snapshot: {eligible_picks.count()} pre-kickoff picks zilizokaa"


@shared_task
@prevent_task_overlap("fetch-team-standings", timeout_seconds=2 * 60 * 60)
def fetch_team_standings_task():
    """
    Fetch current team standings from Football Data Org.
    Updates TeamStanding model for all leagues.
    Celery Beat: daily at 04:15 Africa/Dar_es_Salaam.
    """
    try:
        logger.info("Starting team standings fetch task")
        
        headers = {"X-Auth-Token": settings.FOOTBALL_DATA_API_KEY}
        leagues = League.objects.filter(is_active=True)
        
        total_updated = 0
        
        for league in leagues:
            try:
                # Get standings from Football Data Org
                url = f"https://api.football-data.org/v4/competitions/{league.code}/standings"
                response = requests.get(url, headers=headers, timeout=60)
                
                if response.status_code == 200:
                    data = response.json()
                    standings = data.get("standings", [{}])[0].get("table", [])
                    
                    for standing in standings:
                        team = Team.objects.filter(
                            external_id=standing["team"]["id"],
                            league=league
                        ).first()
                        
                        if team:
                            # Calculate form rating based on last 5 matches
                            form = standing.get("form", "")
                            form_rating = calculate_form_rating(form)
                            
                            TeamStanding.objects.update_or_create(
                                team=team,
                                league=league,
                                defaults={
                                    "position": standing["position"],
                                    "matches_played": standing["playedGames"],
                                    "won": standing["won"],
                                    "draw": standing["draw"],
                                    "lost": standing["lost"],
                                    "goals_for": standing["goalsFor"],
                                    "goals_against": standing["goalsAgainst"],
                                    "goal_difference": standing["goalDifference"],
                                    "points": standing["points"],
                                    "form": form,
                                    "form_rating": form_rating,
                                }
                            )
                            total_updated += 1
                            
                # Rate limiting between leagues
                time.sleep(6.5)
                
            except Exception as e:
                logger.error(f"Error fetching standings for {league.name}: {e}")
                continue
        
        logger.info(f"Team standings fetch completed: {total_updated} standings updated")
        return f"fetch_team_standings_task: {total_updated} standings updated"

    except Exception as e:
        logger.error(f"Error in fetch_team_standings_task: {e}")
        return f"fetch_team_standings_task: failed - {str(e)}"


@shared_task
def settle_bashiri_pick_snapshots_task():
    """
    Scheduled task to settle BashiriPickSnapshot records for finished matches.
    Run this every 5-10 minutes.
    """
    from .services import settle_bashiri_pick_snapshots
    return settle_bashiri_pick_snapshots()


@shared_task  
def fetch_head_to_head_task():
    """
    Fetch head-to-head history between teams.
    Updates HeadToHead model for recent matches.
    Celery Beat: daily at 01:00 UTC.
    """
    try:
        logger.info("Starting head-to-head fetch task")
        
        headers = {"X-Auth-Token": settings.FOOTBALL_DATA_API_KEY}
        
        # Get recent finished matches for H2H analysis
        date_from = (timezone.now() - timedelta(days=365)).strftime("%Y-%m-%d")
        date_to = timezone.now().strftime("%Y-%m-%d")
        
        leagues = League.objects.filter(is_active=True)
        total_updated = 0
        
        for league in leagues:
            try:
                url = f"https://api.football-data.org/v4/competitions/{league.code}/matches"
                params = {"dateFrom": date_from, "dateTo": date_to, "status": "FINISHED"}
                response = requests.get(url, headers=headers, params=params, timeout=60)
                
                if response.status_code == 200:
                    matches = response.json().get("matches", [])
                    
                    # Process matches for H2H data
                    h2h_data = {}
                    
                    for match in matches:
                        home_team_id = match["homeTeam"]["id"]
                        away_team_id = match["awayTeam"]["id"]
                        
                        # Create unique key for team pair (sorted to avoid duplicates)
                        team_pair = tuple(sorted([home_team_id, away_team_id]))
                        
                        if team_pair not in h2h_data:
                            h2h_data[team_pair] = {
                                "total_matches": 0,
                                "home_wins": 0,
                                "draws": 0,
                                "away_wins": 0,
                                "home_goals": 0,
                                "away_goals": 0,
                                "last_5_matches": []
                            }
                        
                        # Update H2H stats
                        h2h = h2h_data[team_pair]
                        h2h["total_matches"] += 1
                        
                        if match["score"]["fullTime"]["home"] > match["score"]["fullTime"]["away"]:
                            if home_team_id == team_pair[0]:
                                h2h["home_wins"] += 1
                            else:
                                h2h["away_wins"] += 1
                        elif match["score"]["fullTime"]["home"] < match["score"]["fullTime"]["away"]:
                            if away_team_id == team_pair[0]:
                                h2h["home_wins"] += 1
                            else:
                                h2h["away_wins"] += 1
                        else:
                            h2h["draws"] += 1
                        
                        h2h["home_goals"] += match["score"]["fullTime"]["home"]
                        h2h["away_goals"] += match["score"]["fullTime"]["away"]
                        
                        # Add to last 5 matches
                        match_result = "W" if (
                            (home_team_id == team_pair[0] and match["score"]["fullTime"]["home"] > match["score"]["fullTime"]["away"]) or
                            (away_team_id == team_pair[0] and match["score"]["fullTime"]["home"] < match["score"]["fullTime"]["away"])
                        ) else "L" if match["score"]["fullTime"]["home"] == match["score"]["fullTime"]["away"] else "D"
                        
                        h2h["last_5_matches"].append({
                            "date": match["utcDate"],
                            "result": match_result,
                            "score": f"{match['score']['fullTime']['home']}-{match['score']['fullTime']['away']}"
                        })
                        
                        # Keep only last 5 matches
                        if len(h2h["last_5_matches"]) > 5:
                            h2h["last_5_matches"] = h2h["last_5_matches"][-5:]
                    
                    # Save H2H data to database
                    for team_pair, h2h in h2h_data.items():
                        home_team = Team.objects.filter(external_id=team_pair[0], league=league).first()
                        away_team = Team.objects.filter(external_id=team_pair[1], league=league).first()
                        
                        if home_team and away_team:
                            HeadToHead.objects.update_or_create(
                                home_team=home_team,
                                away_team=away_team,
                                league=league,
                                defaults={
                                    "total_matches": h2h["total_matches"],
                                    "home_wins": h2h["home_wins"],
                                    "draws": h2h["draws"],
                                    "away_wins": h2h["away_wins"],
                                    "home_goals": h2h["home_goals"],
                                    "away_goals": h2h["away_goals"],
                                    "last_5_matches": h2h["last_5_matches"],
                                }
                            )
                            total_updated += 1
                
                # Rate limiting between leagues
                time.sleep(6.5)
                
            except Exception as e:
                logger.error(f"Error fetching H2H for {league.name}: {e}")
                continue
        
        logger.info(f"Head-to-head fetch completed: {total_updated} H2H records updated")
        return f"fetch_head_to_head_task: {total_updated} H2H records updated"
        
    except Exception as e:
        logger.error(f"Error in fetch_head_to_head_task: {e}")
        return f"fetch_head_to_head_task: failed - {str(e)}"


def calculate_form_rating(form_string: str) -> float:
    """
    Calculate form rating (0-100) based on last 5 matches form string.
    W = 100 points, D = 50 points, L = 0 points.
    """
    if not form_string:
        return 50.0
    
    total = 0
    count = 0
    
    for char in form_string.upper():
        if char == 'W':
            total += 100
        elif char == 'D':
            total += 50
        elif char == 'L':
            total += 0
        count += 1
    
    return (total / count) if count > 0 else 50.0

@shared_task(
    autoretry_for=(requests.RequestException,),
    retry_backoff=60,
    retry_kwargs={"max_retries": 3},
)
def sync_free_odds_task():
    """
    Free pre-match market odds from football-data.co.uk (no API key).
    Celery Beat (setup_celery_schedules.py): 03:30, 05:30, 09:30, 12:30 (before Daily AI Picks at 13:00), 15:30, 21:30.
    """
    from .free_odds_service import sync_free_odds

    summary = sync_free_odds()
    logger.info(
        "sync_free_odds_task: %s rows, %s matched (%s created, %s changed, %s unchanged), %s unmatched (%s)",
        summary["rows"], summary["matched"], summary["created"],
        summary["updated"], summary["unchanged"], len(summary["unmatched"]),
        summary["unmatched_reasons"],
    )
    if summary["unmatched"]:
        logger.info("Unmatched free-odds rows (first 20): %s", summary["unmatched"][:20])
    return {k: v for k, v in summary.items() if k != "unmatched"} | {
        "unmatched_count": len(summary["unmatched"])
    }
