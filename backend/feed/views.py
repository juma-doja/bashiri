"""feed/views.py"""
from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import AnonRateThrottle

from .models import Card, PollVote
from .ranking import rank_cards
from .serializers import CardSerializer, PollVoteSerializer, card_serializer_context

FEED_WINDOW_DAYS = 3
MAX_FEED_ITEMS = 200


class NoThrottle(AnonRateThrottle):
    rate = '10000/hour'  # effectively unlimited for feed endpoints


class FeedListView(APIView):
    """Milestone Cards ni PRIVATE — query-level filtering, sio UI-hiding."""
    permission_classes = [AllowAny]
    throttle_classes = []  # No throttling for feed endpoint

    def get(self, request):
        user = request.user
        since = timezone.now() - timedelta(days=FEED_WINDOW_DAYS)

        base_qs = Card.objects.filter(is_active=True, created_at__gte=since).select_related(
            "match", "match__home_team", "match__away_team", "match__league"
        )

        if user and user.is_authenticated:
            visible = base_qs.filter(Q(~Q(type="MILESTONE")) | Q(type="MILESTONE", data__user_id=user.id))
        else:
            visible = base_qs.exclude(type="MILESTONE")

        cards = list(visible[:MAX_FEED_ITEMS])
        ranked = rank_cards(cards, user)

        try:
            limit = int(request.query_params.get("limit", 20))
            offset = int(request.query_params.get("offset", 0))
        except ValueError:
            limit, offset = 20, 0

        page = ranked[offset:offset + limit]
        serializer = CardSerializer(page, many=True, context=card_serializer_context(page, user))
        return Response({"count": len(ranked), "results": serializer.data})


class HighConfidenceCardsListView(APIView):
    """GET /api/feed/high-confidence/ — complete paginated high-confidence archive."""
    permission_classes = [AllowAny]
    throttle_classes = []

    def get(self, request):
        try:
            limit = int(request.query_params.get("limit", 100))
            offset = int(request.query_params.get("offset", 0))
        except (TypeError, ValueError):
            limit, offset = 100, 0

        limit = max(1, min(limit, 500))
        offset = max(0, offset)
        queryset = Card.objects.filter(
            is_active=True,
            type="HIGH_CONFIDENCE",
        ).select_related(
            "match", "match__home_team", "match__away_team", "match__league"
        ).order_by("match__kickoff_at", "-created_at")

        count = queryset.count()
        results = queryset[offset:offset + limit]
        return Response({"count": count, "results": CardSerializer(results, many=True).data})


class PollVoteView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, card_id):
        card = get_object_or_404(Card, pk=card_id, type="POLL", is_active=True)
        tallies = {
            row["choice"]: row["total"]
            for row in PollVote.objects.filter(card=card).values("choice").annotate(total=Count("id"))
        }
        vote = PollVote.objects.filter(card=card, user=request.user).only("choice").first()
        return Response({"tallies": tallies, "vote_count": sum(tallies.values()), "user_vote": vote.choice if vote else None})

    def post(self, request, card_id):
        choice = request.data.get("choice")
        if not isinstance(choice, str) or not choice:
            return Response({"detail": "choice inahitajika."}, status=status.HTTP_400_BAD_REQUEST)
        return cast_card_vote(request, card_id, "POLL", choice)


class DebateVoteView(APIView):
    """POST /api/feed/debates/{card_id}/vote/ — sawa na PollVoteView lakini kwa DEBATE type."""
    permission_classes = [IsAuthenticated]

    def post(self, request, card_id):
        choice = request.data.get("choice")
        if not isinstance(choice, str):
            return Response({"detail": "choice si sahihi."}, status=status.HTTP_400_BAD_REQUEST)
        return cast_card_vote(request, card_id, "DEBATE", choice)


def cast_card_vote(request, card_id, card_type, choice):
    """Persist one vote per user and return fresh, database-derived results."""
    with transaction.atomic():
        card = get_object_or_404(Card.objects.select_for_update(), pk=card_id, type=card_type, is_active=True)
        if card_type == "DEBATE" and (card.data.get("voting_closed") or card.data.get("is_closed")):
            return Response({"detail": "Debate hii imefungwa kwa kura mpya."}, status=status.HTTP_400_BAD_REQUEST)
        if choice not in card.data.get("options", []):
            return Response({"detail": "choice si sahihi."}, status=status.HTTP_400_BAD_REQUEST)

        vote, created = PollVote.objects.get_or_create(
            card=card, user=request.user, defaults={"choice": choice}
        )
        if not created:
            return Response(
                {"detail": "Tayari umeshiriki kwenye debate hii." if card_type == "DEBATE" else "Tayari umepiga kura."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        tallies = {
            row["choice"]: row["total"]
            for row in PollVote.objects.filter(card=card).values("choice").annotate(total=Count("id"))
        }
        card.data = {**card.data, "tallies": tallies, "vote_count": sum(tallies.values())}
        card.save(update_fields=["data"])
        payload = PollVoteSerializer(vote).data
        payload.update({"tallies": tallies, "vote_count": sum(tallies.values()), "user_vote": vote.choice})
        return Response(payload, status=status.HTTP_201_CREATED)


class DebateListView(APIView):
    """GET /api/feed/debates/?status=open|closed — archive KAMILI ya Debate cards, si Feed rotation."""
    permission_classes = [AllowAny]
    throttle_classes = [NoThrottle]

    def get(self, request):
        qs = Card.objects.filter(type="DEBATE", is_active=True).order_by("-created_at")

        status_filter = request.query_params.get("status")
        if status_filter == "open":
            qs = qs.exclude(data__is_closed=True).exclude(data__voting_closed=True)
        elif status_filter == "closed":
            qs = qs.filter(Q(data__is_closed=True) | Q(data__voting_closed=True))

        cards = list(qs[:100])
        return Response(CardSerializer(cards, many=True, context=card_serializer_context(cards, request.user)).data)


class CardsListView(APIView):
    """GET /api/feed/cards/ — get all cards for AI picks page."""
    permission_classes = [AllowAny]
    throttle_classes = [NoThrottle]

    def get(self, request):
        qs = Card.objects.filter(is_active=True).select_related(
            "match", "match__home_team", "match__away_team", "match__league"
        ).order_by("-created_at")
        cards = list(qs[:50])
        return Response(CardSerializer(cards, many=True, context=card_serializer_context(cards, request.user)).data)
