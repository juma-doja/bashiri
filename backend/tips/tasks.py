from celery import shared_task
from django.utils import timezone
from django.db import transaction
from django.db.models import F
from django.core.cache import cache
from asgiref.sync import async_to_sync
import logging

from .models import UserTip, TipPerformance, TipVote, TipShare
from predictions.models import Match
from predictions.tasks import prevent_task_overlap

logger = logging.getLogger(__name__)


from .verification import verify_tip, VerificationResult


@shared_task(bind=True, max_retries=3)
@prevent_task_overlap("verify-tips", timeout_seconds=30 * 60)
def verify_tips_task(self):
    """
    Verify pending tips when matches finish.
    Runs every 5 minutes via Celery Beat.
    """
    
    try:
        pending_tip_ids = UserTip.objects.filter(
            status="PENDING", match__status__in=["FINISHED", "CANCELLED"]
        ).values_list("id", flat=True).iterator(chunk_size=100)

        verified_count = 0
        for tip_id in pending_tip_ids:
            try:
                with transaction.atomic():
                    tip = UserTip.objects.select_for_update().get(pk=tip_id)
                    if tip.status != "PENDING":
                        continue

                    match = tip.match
                    if match.status == "CANCELLED":
                        result = VerificationResult.VOID
                        tip.status = result.value
                        tip.verified_at = timezone.now()
                        tip.save(update_fields=["status", "verified_at"])

                        performance, _ = TipPerformance.objects.get_or_create(user_id=tip.user_id)
                        performance = TipPerformance.objects.select_for_update().get(pk=performance.pk)
                        performance.void_tips += 1
                        performance.calculate_accuracy()
                        performance.calculate_tipster_score()
                        performance.save()
                        tip.user.tip_accuracy = performance.accuracy_percentage
                        tip.user.tipster_score = performance.tipster_score
                        tip.user.save(update_fields=["tip_accuracy", "tipster_score"])
                        transaction.on_commit(lambda tip_id=tip.id: _broadcast_tip_verified(
                            tip_id, VerificationResult.VOID.value, False
                        ))
                        verified_count += 1
                        continue
                    home_score = match.outcome_home_score
                    away_score = match.outcome_away_score
                    if match.status != "FINISHED" or home_score is None or away_score is None:
                        continue

                    result = verify_tip(tip.market_key, tip.selection, home_score, away_score)
                    tip.status = result.value
                    tip.verified_at = timezone.now()
                    tip.save(update_fields=["status", "verified_at"])

                    performance, _ = TipPerformance.objects.get_or_create(user_id=tip.user_id)
                    performance = TipPerformance.objects.select_for_update().get(pk=performance.pk)
                    is_correct = result == VerificationResult.WON
                    is_void = result == VerificationResult.VOID

                    # total_tips was counted when the tip was created. Only
                    # settled outcome counters belong in this settlement path.
                    if is_correct:
                        performance.correct_tips += 1
                    elif is_void:
                        performance.void_tips += 1
                    else:
                        performance.incorrect_tips += 1

                    if not is_void:
                        market_fields = {
                            "1X2": ("tips_1x2", "correct_1x2"),
                            "BTTS": ("tips_btts", "correct_btts"),
                            "DOUBLE_CHANCE": ("tips_double_chance", "correct_double_chance"),
                            "DRAW_NO_BET": ("tips_dnb", "correct_dnb"),
                        }
                        if tip.market_key.startswith("OVER_UNDER"):
                            fields = ("tips_over_under", "correct_over_under")
                        else:
                            fields = market_fields.get(tip.market_key)
                        if fields:
                            setattr(performance, fields[0], getattr(performance, fields[0]) + 1)
                            if is_correct:
                                setattr(performance, fields[1], getattr(performance, fields[1]) + 1)

                        league_code = match.league.code.lower() if match.league else ""
                        league_fields = {
                            "epl": ("tips_epl", "correct_epl"),
                            "premier league": ("tips_epl", "correct_epl"),
                            "laliga": ("tips_laliga", "correct_laliga"),
                            "la liga": ("tips_laliga", "correct_laliga"),
                            "seriea": ("tips_seriea", "correct_seriea"),
                            "serie a": ("tips_seriea", "correct_seriea"),
                            "bundesliga": ("tips_bundesliga", "correct_bundesliga"),
                            "ligue1": ("tips_ligue1", "correct_ligue1"),
                            "ligue 1": ("tips_ligue1", "correct_ligue1"),
                        }
                        fields = league_fields.get(league_code)
                        if fields:
                            setattr(performance, fields[0], getattr(performance, fields[0]) + 1)
                            if is_correct:
                                setattr(performance, fields[1], getattr(performance, fields[1]) + 1)
                        performance.update_recent_form()

                    performance.recalculate_streaks()

                    performance.calculate_accuracy()
                    performance.calculate_tipster_score()
                    performance.save()

                    tip.user.tip_accuracy = performance.accuracy_percentage
                    tip.user.tipster_score = performance.tipster_score
                    tip.user.current_streak = performance.current_streak
                    tip.user.best_streak = performance.best_streak
                    tip.user.save(update_fields=[
                        "tip_accuracy", "tipster_score", "current_streak", "best_streak"
                    ])

                    if is_correct:
                        _award_tip_gamification(tip.user, performance.current_streak)

                    transaction.on_commit(lambda tip_id=tip.id, status_value=tip.status, won=is_correct: (
                        _broadcast_tip_verified(tip_id, status_value, won)
                    ))

                verified_count += 1
            except Exception:
                logger.exception("Error verifying tip %s", tip_id)

        cache.delete("tips:leaderboard")
        cache.delete_pattern("tips:list:*")

        from tips.consumers import broadcast_leaderboard_update
        from tips.serializers import TipPerformanceSerializer

        leaderboard = TipPerformance.objects.annotate(
            settled_tips=F("correct_tips") + F("incorrect_tips")
        ).filter(
            settled_tips__gte=10
        ).select_related("user").order_by("-accuracy_percentage")[:50]
        serializer = TipPerformanceSerializer(leaderboard, many=True)
        async_to_sync(broadcast_leaderboard_update)(serializer.data)

        logger.info("verify_tips_task: verified %s tips", verified_count)
        return {"status": "success", "verified_count": verified_count}
    except Exception as exc:
        logger.exception("verify_tips_task failed")
        raise self.retry(countdown=60, exc=exc)


def _award_tip_gamification(user, current_streak):
    """Apply tip XP and daily challenge progress inside the settlement transaction."""
    from datetime import date
    from gamification.models import DailyChallenge, UserChallenge, UserProgress
    from gamification.services import check_and_award_achievements

    progress, _ = UserProgress.objects.get_or_create(user=user)
    progress.add_xp(20)

    win_challenge = DailyChallenge.objects.filter(
        challenge_type="WIN_3_TIPS", challenge_date=date.today(), is_active=True
    ).first()
    if win_challenge:
        challenge, _ = UserChallenge.objects.get_or_create(user=user, challenge=win_challenge)
        challenge.update_progress(1)

    streak_challenge = DailyChallenge.objects.filter(
        challenge_type="STREAK_3", challenge_date=date.today(), is_active=True
    ).first()
    if streak_challenge and current_streak >= 3:
        challenge, _ = UserChallenge.objects.get_or_create(user=user, challenge=streak_challenge)
        challenge.current_value = current_streak
        if challenge.current_value >= challenge.challenge.target_value and not challenge.completed:
            challenge.completed = True
            challenge.completed_at = timezone.now()
            progress.add_xp(challenge.challenge.reward_xp)
        challenge.save()

    check_and_award_achievements(user)
    progress.save()


def _broadcast_tip_verified(tip_id, status_value, is_correct):
    """Broadcast after commit; a websocket outage must not undo settlement."""
    try:
        from tips.consumers import broadcast_tip_verified
        async_to_sync(broadcast_tip_verified)(tip_id, status_value, is_correct)
    except Exception:
        logger.exception("Failed to broadcast verification for tip %s", tip_id)


@shared_task
def update_leaderboard_task():
    """
    Update leaderboard rankings and cache.
    Runs every 10 minutes.
    """
    
    try:
        # Get top performers
        leaderboard = TipPerformance.objects.annotate(
            settled_tips=F('correct_tips') + F('incorrect_tips')
        ).filter(
            settled_tips__gte=10
        ).select_related('user').order_by(
            '-accuracy_percentage', '-settled_tips'
        )[:100]
        
        # Cache results
        from .serializers import TipPerformanceSerializer
        serializer = TipPerformanceSerializer(leaderboard, many=True)
        cache.set("tips:leaderboard", serializer.data, 600)  # 10 min cache
        
        logger.info("Leaderboard cache updated")
        return {'status': 'success', 'updated_count': len(leaderboard)}
    
    except Exception as e:
        logger.error(f"update_leaderboard_task failed: {str(e)}")
        return {'status': 'error', 'error': str(e)}


@shared_task
def clean_old_shares_task():
    """
    Clean up old share records (older than 30 days).
    Runs daily.
    """
    
    try:
        from datetime import timedelta
        cutoff_date = timezone.now() - timedelta(days=30)
        
        from .models import TipShare
        deleted_count, _ = TipShare.objects.filter(
            created_at__lt=cutoff_date
        ).delete()
        
        logger.info(f"Cleaned {deleted_count} old share records")
        return {'status': 'success', 'deleted_count': deleted_count}
    
    except Exception as e:
        logger.error(f"clean_old_shares_task failed: {str(e)}")
        return {'status': 'error', 'error': str(e)}


@shared_task(bind=True, max_retries=3)
def create_best_streak_card_task(self):
    """
    Create Best Streak User card for the feed.
    Runs daily at 5 AM via Celery Beat.
    """
    
    try:
        from django.utils import timezone
        from feed.models import Card
        from .models import TipPerformance
        
        today = timezone.localdate()
        
        # Get user with highest best_streak overall
        best_streak_user = TipPerformance.objects.filter(
            best_streak__gt=0
        ).order_by('-best_streak').first()
        
        if not best_streak_user:
            logger.info("No user with streak found")
            return {'status': 'success', 'message': 'No user with streak found'}
        
        # Check if card already exists for today
        existing_card = Card.objects.filter(
            type='BEST_STREAK_USER',
            created_at__date=today
        ).first()
        
        if existing_card:
            logger.info(f"Best Streak card already exists for {today}")
            return {'status': 'success', 'message': 'Card already exists for today'}
        
        # Create the card
        card = Card.objects.create(
            type='BEST_STREAK_USER',
            data={
                'user_id': best_streak_user.user.id,
                'username': best_streak_user.user.username,
                'avatar_url': best_streak_user.user.avatar_url,
                'verified_tipster': best_streak_user.user.verified_tipster,
                'best_streak': best_streak_user.best_streak,
                'total_tips': best_streak_user.total_tips,
                'accuracy': best_streak_user.accuracy_percentage,
                'current_streak': best_streak_user.current_streak,
            },
        )
        
        logger.info(f"Created Best Streak card for user {best_streak_user.user.username} with streak {best_streak_user.best_streak}")
        return {
            'status': 'success',
            'user': best_streak_user.user.username,
            'best_streak': best_streak_user.best_streak,
        }
    
    except Exception as exc:
        logger.error(f"create_best_streak_card_task failed: {str(exc)}")
        return {'status': 'error', 'error': str(exc)}


@shared_task(bind=True, max_retries=3)
def lock_tips_at_kickoff_task(self):
    """
    Lock tips when their matches start.
    Runs every minute via Celery Beat.
    """
    
    try:
        # Get tips for matches that have started but tips aren't locked yet
        from .models import UserTip
        
        tips_to_lock = UserTip.objects.filter(
            locked_at__isnull=True,
            match__kickoff_at__lte=timezone.now(),
            match__status="SCHEDULED"
        ).select_related("match")
        
        locked_count = 0
        for tip in tips_to_lock:
            try:
                tip.lock()
                locked_count += 1
            except Exception as e:
                logger.error(f"Error locking tip {tip.id}: {str(e)}")
                continue
        
        logger.info(f"lock_tips_at_kickoff_task: locked {locked_count} tips")
        return {
            'status': 'success',
            'locked_count': locked_count
        }
    
    except Exception as exc:
        logger.error(f"lock_tips_at_kickoff_task failed: {str(exc)}")
        raise self.retry(countdown=60, exc=exc)


@shared_task(bind=True, max_retries=3)
def verify_slips_task(self):
    """
    Verify tip slips when all legs are finished.
    Runs every 5 minutes via Celery Beat.
    """
    
    try:
        from .models import TipSlip, TipSlipLeg
        
        # Get pending slips that have all legs finished
        pending_slips = TipSlip.objects.filter(
            status="PENDING"
        ).prefetch_related('legs__tip__match')
        
        verified_count = 0
        
        for slip in pending_slips:
            try:
                # Check if all legs are verified
                all_verified = all(
                    leg.tip.status in ["CORRECT", "INCORRECT", "VOID"]
                    for leg in slip.legs.all()
                )
                
                if not all_verified:
                    continue
                
                # Update leg statuses to match tip statuses
                for leg in slip.legs.all():
                    leg.status = leg.tip.status
                    leg.save(update_fields=['status'])
                
                # Calculate aggregate status
                slip.calculate_aggregate_status()
                slip.verified_at = timezone.now()
                slip.save(update_fields=['status', 'verified_at'])
                
                # Update slip stats
                slip.total_legs = slip.legs.count()
                slip.won_legs = slip.legs.filter(status="CORRECT").count()
                slip.lost_legs = slip.legs.filter(status="INCORRECT").count()
                slip.void_legs = slip.legs.filter(status="VOID").count()
                slip.save(update_fields=['total_legs', 'won_legs', 'lost_legs', 'void_legs'])
                
                verified_count += 1
                
            except Exception as e:
                logger.error(f"Error verifying slip {slip.id}: {str(e)}")
                continue
        
        logger.info(f"verify_slips_task: verified {verified_count} slips")
        return {
            'status': 'success',
            'verified_count': verified_count
        }
    
    except Exception as exc:
        logger.error(f"verify_slips_task failed: {str(exc)}")
        raise self.retry(countdown=60, exc=exc)


@shared_task
def deactivate_old_tips_task():
    """
    Deactivate tips older than 30 days to keep the main feed clean.
    Tips remain in database for analytics and user history.
    Runs daily at 3 AM via Celery Beat.
    """
    try:
        from datetime import timedelta
        from .models import UserTip
        
        cutoff_date = timezone.now() - timedelta(days=30)
        
        deactivated_count = UserTip.objects.filter(
            is_active=True,
            created_at__lt=cutoff_date
        ).update(is_active=False)
        
        logger.info(f"deactivate_old_tips_task: deactivated {deactivated_count} old tips")
        return {
            'status': 'success',
            'deactivated_count': deactivated_count
        }
    
    except Exception as e:
        logger.error(f"deactivate_old_tips_task failed: {str(e)}")
        return {
            'status': 'error',
            'error': str(e)
        }


@shared_task
def create_daily_challenges_task():
    """
    Create daily gamification challenges for the day.
    Runs daily at midnight via Celery Beat.
    """
    try:
        from gamification.services import create_daily_challenges
        
        count = create_daily_challenges()
        
        logger.info(f"create_daily_challenges_task: created {count} daily challenges")
        return {
            'status': 'success',
            'created_count': count
        }
    
    except Exception as e:
        logger.error(f"create_daily_challenges_task failed: {str(e)}")
        return {
            'status': 'error',
            'error': str(e)
        }
