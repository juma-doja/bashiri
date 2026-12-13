"""
High Confidence Match Tracking Task
Filters matches with home/away win >= 55% and tracks performance
"""
import logging
from datetime import timedelta, datetime as dt
from django.utils import timezone
from django.db.models import Q
from celery import shared_task

from .models import Match, HighConfidenceSnapshot
from .match_prediction import predict_match
from .tasks import prevent_task_overlap
from feed.models import Card

logger = logging.getLogger(__name__)


@shared_task
@prevent_task_overlap("generate-high-confidence-matches", timeout_seconds=30 * 60)
def generate_high_confidence_matches():
    """
    Generate cards for matches with home/away win >= 50%
    Only for HOME_WIN and AWAY_WIN markets
    """
    # Use UTC with timezone-aware datetime for better timezone handling
    now_utc = timezone.now()
    today_utc = now_utc.date()
    # Extend to 30 days ahead to pick future matches like October 9-10
    thirty_days_ahead = today_utc + timedelta(days=30)

    logger.info(f"Generating high confidence matches - UTC Now: {now_utc}, Today: {today_utc}, Range: {today_utc} to {thirty_days_ahead}")
    
    # Get upcoming matches - only from supported leagues
    supported_leagues = [
        "Bundesliga",
        "Campeonato Brasileiro Série A",
        "Championship",
        "Premier League",
        "La Liga",
        "Ligue 1",
        "Serie A",
        "UEFA Champions League"
    ]
    
    upcoming_matches = Match.objects.filter(
        status="SCHEDULED",
        kickoff_at__gte=now_utc - timedelta(days=1),  # Use full datetime instead of date to handle timezone properly
        kickoff_at__lte=now_utc + timedelta(days=30),
        home_score__isnull=True,
        away_score__isnull=True,
        league__name__in=supported_leagues,
    ).select_related("home_team", "away_team", "league")

    logger.info(f"Found {upcoming_matches.count()} upcoming matches in supported leagues")
    
    created_count = 0
    skipped_count = 0
    
    for match in upcoming_matches:
        # Check if card already exists
        if Card.objects.filter(type="HIGH_CONFIDENCE", match_id=match.id).exists():
            skipped_count += 1
            logger.info(f"Skipped (card exists): {match.home_team.name} vs {match.away_team.name} | Kickoff: {match.kickoff_at}")
            continue
        
        try:
            # Get prediction - use the poisson_key from the league
            poisson_key = match.league.poisson_key
            prediction = predict_match(
                match,
            )
            
            # Check home/away win percentages - use match_result for leagues that don't have 1x2
            match_result = prediction.get("match_result", {})
            one_x_two = prediction.get("1x2", {})
            
            # Try 1x2 first, fallback to match_result
            if one_x_two:
                home_win_pct = one_x_two.get("home", 0)
                away_win_pct = one_x_two.get("away", 0)
            else:
                home_win_pct = match_result.get("home_win", 0)
                away_win_pct = match_result.get("away_win", 0)
            
            # Filter: either home or away win >= 50%
            if home_win_pct >= 50 or away_win_pct >= 50:
                # Determine which side is high confidence
                if home_win_pct >= away_win_pct:
                    winner = "home"
                    confidence = home_win_pct
                    team_name = match.home_team.name
                else:
                    winner = "away"
                    confidence = away_win_pct
                    team_name = match.away_team.name

                # Convert to integer if needed (match_result is already percentage)
                if confidence > 1:
                    confidence = round(confidence, 1)

                # Create card
                Card.objects.create(
                    type="HIGH_CONFIDENCE",
                    match_id=match.id,
                    data={
                        "match": {
                            "home_team": match.home_team.name,
                            "away_team": match.away_team.name,
                            "league": match.league.name,
                            "kickoff_at": match.kickoff_at.isoformat(),
                        },
                        "prediction": {
                            "winner": winner,
                            "team": team_name,
                            "confidence": confidence,
                            "market": "1X2",
                        },
                        "created_at": timezone.now().isoformat(),
                    },
                )

                # Create snapshot for tracking
                HighConfidenceSnapshot.objects.create(
                    match=match,
                    winner=winner,
                    confidence=confidence,
                )

                created_count += 1
                logger.info(f"Created high confidence card for {match.home_team.name} vs {match.away_team.name} - {winner} {confidence}%")
            else:
                skipped_count += 1
                logger.info(f"Skipped (low confidence): {match.home_team.name} vs {match.away_team.name} - Home: {home_win_pct}%, Away: {away_win_pct}%")
                
        except Exception as e:
            logger.error(f"Failed to process match {match.id}: {e}")
            skipped_count += 1
    
    logger.info(f"High confidence matches: {created_count} created, {skipped_count} skipped")
    return f"High confidence: {created_count} created, {skipped_count} skipped"


@shared_task
def remove_finished_high_confidence_cards():
    """
    Remove high confidence cards for finished matches and settle snapshots
    """
    today = timezone.localdate()

    # Cancelled fixtures have no outcome; close their tracking snapshots and
    # remove their stale cards alongside finished fixtures.
    HighConfidenceSnapshot.objects.filter(
        status="PENDING", match__status="CANCELLED"
    ).update(status="VOID", settled_at=timezone.now())

    # Get finished matches
    finished_matches = Match.objects.filter(
        status="FINISHED",
        kickoff_at__date__lte=today,
    )

    # Settle snapshots for finished matches
    settled_count = 0
    for match in finished_matches:
        # Get snapshot for this match
        snapshot = HighConfidenceSnapshot.objects.filter(match=match).first()
        if snapshot and snapshot.status == "PENDING":
            # Determine if prediction was correct
            actual_home = match.outcome_home_score
            actual_away = match.outcome_away_score

            if actual_home is not None and actual_away is not None:
                # Check if prediction was correct
                if snapshot.winner == "home":
                    is_correct = actual_home > actual_away
                else:  # away
                    is_correct = actual_away > actual_home

                # Update snapshot
                snapshot.status = "WON" if is_correct else "LOST"
                snapshot.actual_home_score = actual_home
                snapshot.actual_away_score = actual_away
                snapshot.settled_at = timezone.now()
                snapshot.save()
                settled_count += 1
                logger.info(f"Settled high confidence snapshot for {match}: {snapshot.status}")

    # Delete cards for finished matches
    terminal_match_ids = Match.objects.filter(
        status__in=["FINISHED", "CANCELLED"], kickoff_at__date__lte=today
    ).values_list("id", flat=True)
    deleted_count = Card.objects.filter(
        type="HIGH_CONFIDENCE", match_id__in=terminal_match_ids
    ).delete()[0]

    logger.info(f"Settled {settled_count} high confidence snapshots, removed {deleted_count} cards")
    return f"Settled {settled_count} snapshots, removed {deleted_count} cards"
