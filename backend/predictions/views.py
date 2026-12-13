"""
predictions/views.py
"""
import datetime
import math
from django.db.models import Case, Count, F, IntegerField, Q, Sum, Value, When, Max
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.http import HttpResponse
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle

from core.cache_utils import cache_response

from .models import ActiveDerby, Match, OddsBookmaker, SavedMatch, SavedMarket, Team, League, TeamStanding, HeadToHead
from feed.models import Card
from .serializers import ActiveDerbySerializer, MatchListSerializer, OddsBookmakerSerializer, SavedMatchSerializer, SavedMarketSerializer, TeamSerializer, LeagueSerializer, TeamStandingSerializer, HeadToHeadSerializer
from .services import UnknownTeamError, build_prediction_dashboard, build_match_analysis, head_to_head, team_form, build_enhanced_prediction_dashboard, get_enhanced_team_data, get_enhanced_h2h_data


class NoThrottle(AnonRateThrottle):
    rate = '10000/hour'  # effectively unlimited for search endpoints


class SyncHistoricalView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = []  # No throttling for sync

    def post(self, request):
        from django.core.management import call_command
        from io import StringIO
        import sys
        
        seasons = request.data.get('seasons', [])
        if not seasons:
            return Response({'error': 'No seasons provided'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Convert seasons to list of strings for command with --seasons flag
        seasons_args = ['--seasons'] + [str(s) for s in seasons]
        
        # Capture output
        output = StringIO()
        try:
            call_command('sync_historical', *seasons_args, stdout=output, stderr=output)
            output_str = output.getvalue()
            return Response({'status': 'success', 'output': output_str})
        except Exception as e:
            return Response({'status': 'error', 'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class FixturesView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = []  # Disable throttling for fixtures

    def get(self, request):
        from django.core.cache import cache
        from datetime import datetime, timedelta

        # Get date parameter (format: YYYY-MM-DD)
        date_str = request.query_params.get("date")
        
        # Get range filter (today, tomorrow, this_week, next_week, this_month)
        range_filter = request.query_params.get("range", "this_week")
        
        # Get league filter
        league_filter = request.query_params.get("league")
        
        # Get bounded pagination parameters
        try:
            offset = int(request.query_params.get("offset", 0))
            limit = int(request.query_params.get("limit", 50))
        except (TypeError, ValueError):
            return Response({"detail": "limit and offset must be integers."}, status=400)
        if offset < 0 or limit < 1 or limit > 100:
            return Response(
                {"detail": "limit must be 1–100 and offset must be 0 or greater."},
                status=400,
            )
        
        if date_str:
            try:
                target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
                # The Fixtures tab is upcoming-only. Live and finished matches
                # have dedicated tabs and must not reappear in this date list.
                start_of_day = timezone.make_aware(datetime.combine(target_date, datetime.min.time()))
                end_of_day = timezone.make_aware(datetime.combine(target_date, datetime.max.time()))
                
                cache_key = f"fixtures_upcoming_list_{date_str}_{league_filter or 'all'}_{offset}_{limit}"
                cached_data = cache.get(cache_key)
                
                if cached_data is not None:
                    return Response(cached_data)
                
                matches = (
                    Match.objects.filter(
                        status="SCHEDULED",
                        kickoff_at__gt=timezone.now(),
                        kickoff_at__gte=start_of_day,
                        kickoff_at__lte=end_of_day,
                    )
                    .select_related("league", "home_team", "away_team")
                    .order_by("kickoff_at")
                )
                if league_filter:
                    matches = matches.filter(
                        Q(league__code__iexact=league_filter)
                        | Q(league__poisson_key__iexact=league_filter)
                    )
                matches = matches[offset:offset + limit]
                data = MatchListSerializer(matches, many=True).data
                cache.set(cache_key, data, timeout=300)  # 5 minutes cache for specific date
                
                return Response(data)
            except ValueError:
                return Response({"detail": "Invalid date format. Use YYYY-MM-DD"}, status=400)
        
        # Calculate date range based on filter
        now = timezone.now()
        start_date = None
        end_date = None
        
        if range_filter == "today":
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = now.replace(hour=23, minute=59, second=59, microsecond=999999)
        elif range_filter == "tomorrow":
            tomorrow = now + timedelta(days=1)
            start_date = tomorrow.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = tomorrow.replace(hour=23, minute=59, second=59, microsecond=999999)
        elif range_filter == "this_week":
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = now + timedelta(days=7)
        elif range_filter == "next_week":
            start_date = (now + timedelta(days=7)).replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = (now + timedelta(days=14)).replace(hour=23, minute=59, second=59, microsecond=999999)
        elif range_filter == "this_month":
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = now + timedelta(days=30)
        else:  # Default to this_week
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = now + timedelta(days=7)
        
        cache_key = f"fixtures_list_{range_filter}_{league_filter or 'all'}_{offset}_{limit}"
        cached_data = cache.get(cache_key)
        
        if cached_data is not None:
            return Response(cached_data)

        # Build query with optional league filter
        query = Match.objects.filter(
            status="SCHEDULED",
            kickoff_at__gt=now,
            kickoff_at__gte=start_date,
            kickoff_at__lte=end_date
        )
        
        if league_filter:
            query = query.filter(
                Q(league__code__iexact=league_filter)
                | Q(league__poisson_key__iexact=league_filter)
            )
        
        matches = (
            query
            .select_related("league", "home_team", "away_team")
            .order_by("kickoff_at")[offset:offset + limit]
        )
        data = MatchListSerializer(matches, many=True).data
        cache.set(cache_key, data, timeout=120)  # 2 minutes cache
        
        return Response(data)


class LiveMatchesView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = []  # Disable throttling for live matches

    def get(self, request):
        # The live list is small and changes during matches. Read the current
        # DB snapshot directly so cached results cannot hide a match after a
        # status/score poll.
        matches = Match.objects.filter(status="LIVE").select_related(
            "league", "home_team", "away_team"
        ).order_by("kickoff_at")
        data = MatchListSerializer(matches, many=True).data
        return Response(data)


class FinishedMatchesView(APIView):
    """GET /finished/ — mechi zilizoisha (kama Sofascore)"""
    permission_classes = [AllowAny]
    throttle_classes = []  # Disable throttling for finished matches

    def get(self, request):
        from django.core.cache import cache
        from datetime import datetime

        # Get query params for pagination and filtering
        try:
            limit = int(request.query_params.get("limit", 20))
            offset = int(request.query_params.get("offset", 0))
        except (TypeError, ValueError):
            return Response({"detail": "limit and offset must be integers."}, status=400)
        if limit < 1 or limit > 100 or offset < 0:
            return Response(
                {"detail": "limit must be 1–100 and offset must be 0 or greater."},
                status=400,
            )
        league_code = request.query_params.get("league", None)
        team_name = request.query_params.get("team", None)
        date_str = request.query_params.get("date", None)

        # Cache key based on filters (shorter cache for filtered queries)
        cache_key = f"finished_matches_{limit}_{offset}_{league_code or 'all'}_{team_name or 'all'}_{date_str or 'all'}"
        cached_data = cache.get(cache_key)
        
        if cached_data is not None:
            return Response(cached_data)

        # Base query for finished matches
        matches = Match.objects.filter(status="FINISHED").select_related(
            "league", "home_team", "away_team"
        )

        # Filter by date if provided
        if date_str:
            try:
                target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
                start_of_day = timezone.make_aware(datetime.combine(target_date, datetime.min.time()))
                end_of_day = timezone.make_aware(datetime.combine(target_date, datetime.max.time()))
                matches = matches.filter(kickoff_at__gte=start_of_day, kickoff_at__lte=end_of_day)
            except ValueError:
                return Response({"detail": "Invalid date format. Use YYYY-MM-DD"}, status=400)

        # Filter by league if provided
        if league_code:
            matches = matches.filter(
                Q(league__code__iexact=league_code)
                | Q(league__poisson_key__iexact=league_code)
            )

        # Filter by team if provided
        if team_name:
            matches = matches.filter(
                Q(home_team__name__icontains=team_name) | Q(away_team__name__icontains=team_name)
            )

        # Order by most recent first
        matches = matches.order_by("-kickoff_at")

        # Apply pagination
        total = matches.count()
        matches = matches[offset:offset + limit]

        data = {
            "count": total,
            "results": MatchListSerializer(matches, many=True).data
        }
        cache.set(cache_key, data, timeout=60)  # 1 minute cache
        
        return Response(data)


class MatchOverviewView(APIView):
    """GET /matches/{id}/overview/ — Hatua 2 ya Create Prediction: H2H + form, BILA masoko bado."""
    permission_classes = [AllowAny]
    throttle_classes = []  # Disable throttling for match overview

    def get(self, request, match_id):
        from django.core.cache import cache

        # Get range parameters from query string (default to 5)
        form_range = int(request.query_params.get("form_range", 5))
        h2h_range = int(request.query_params.get("h2h_range", 5))

        # Cache overview for 2 minutes (match data changes infrequently)
        cache_key = f"match_overview_{match_id}_{form_range}_{h2h_range}"
        cached_data = cache.get(cache_key)
        
        if cached_data is not None:
            return Response(cached_data)

        match = get_object_or_404(
            Match.objects.select_related("league", "home_team", "away_team"), pk=match_id
        )
        
        # Get enhanced team data and H2H
        home_data = get_enhanced_team_data(match.home_team_id, match.league_id)
        away_data = get_enhanced_team_data(match.away_team_id, match.league_id)
        h2h_data = get_enhanced_h2h_data(match.home_team_id, match.away_team_id, match.league_id)
        
        data = {
            "match": MatchListSerializer(match).data,
            "home_form": team_form(match.home_team_id, exclude_match_id=match.id, n=form_range),
            "away_form": team_form(match.away_team_id, exclude_match_id=match.id, n=form_range),
            "head_to_head": head_to_head(match.home_team_id, match.away_team_id, n=h2h_range),
            "home_team_context": home_data,
            "away_team_context": away_data,
            "enhanced_h2h": h2h_data,
        }
        cache.set(cache_key, data, timeout=120)  # 2 minutes cache
        
        return Response(data)


class MatchDashboardView(APIView):
    """GET /matches/{id}/dashboard/ — Hatua 3, CORE FEATURE with enhanced data."""
    permission_classes = [AllowAny]

    def get(self, request, match_id):
        match = get_object_or_404(
            Match.objects.select_related("league", "home_team", "away_team"), pk=match_id
        )
        user = request.user
        is_subscriber = bool(user and user.is_authenticated and getattr(user, "is_subscription_active", False))

        try:
            dashboard = build_enhanced_prediction_dashboard(match, is_subscriber)
        except UnknownTeamError:
            return Response(
                {"detail": "AI Prediction bado haipatikani kwa mechi hii — timu haina data ya kutosha."},
                status=status.HTTP_404_NOT_FOUND,
            )

        dashboard["match"] = MatchListSerializer(match).data
        return Response(dashboard)


def _rank_match_search_queryset(queryset, query):
    """Put exact and prefix team-name matches ahead of partial-name matches."""
    return queryset.annotate(
        search_rank=Case(
            When(home_team__name__iexact=query, then=Value(0)),
            When(away_team__name__iexact=query, then=Value(0)),
            When(home_team__name__istartswith=query, then=Value(1)),
            When(away_team__name__istartswith=query, then=Value(1)),
            default=Value(2),
            output_field=IntegerField(),
        )
    )


def _rank_matches_by_status(queryset, now, limit):
    """Return live first, nearest scheduled next, then the latest finished games."""
    results = list(queryset.filter(status="LIVE").order_by("search_rank", "kickoff_at")[:limit])
    remaining = limit - len(results)
    if remaining:
        upcoming = list(
            queryset.filter(status="SCHEDULED", kickoff_at__gt=now)
            .order_by("search_rank", "kickoff_at")[:remaining]
        )
        results.extend(upcoming)
        remaining -= len(upcoming)
    if remaining:
        results.extend(
            queryset.filter(status="FINISHED").order_by("search_rank", "-kickoff_at")[:remaining]
        )
    return results


class SearchView(APIView):
    """GET /search/?q=...&date=YYYY-MM-DD — tafuta mechi kwa jina la timu, optionally by date."""
    permission_classes = [AllowAny]

    def get(self, request):
        from datetime import datetime

        query = request.query_params.get("q", "").strip()
        if len(query) < 2:
            return Response({"results": []})

        date_str = request.query_params.get("date", None)
        league_code = request.query_params.get("league", None)
        status_scope = request.query_params.get("status", "all")
        status_filters = {
            "fixtures": "SCHEDULED",
            "live": "LIVE",
            "finished": "FINISHED",
        }
        if status_scope not in {"all", *status_filters}:
            return Response({"detail": "status must be fixtures, live, finished, or all."}, status=400)

        matches = _rank_match_search_queryset(Match.objects.filter(
            Q(home_team__name__icontains=query) | Q(away_team__name__icontains=query)
        ).select_related("league", "home_team", "away_team"), query)

        # Filter by date if provided
        if date_str:
            try:
                target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
                start_of_day = timezone.make_aware(datetime.combine(target_date, datetime.min.time()))
                end_of_day = timezone.make_aware(datetime.combine(target_date, datetime.max.time()))
                matches = matches.filter(kickoff_at__gte=start_of_day, kickoff_at__lte=end_of_day)
            except ValueError:
                return Response({"detail": "Invalid date format. Use YYYY-MM-DD"}, status=400)

        # Filter by league if provided
        if league_code:
            matches = matches.filter(
                Q(league__code__iexact=league_code)
                | Q(league__poisson_key__iexact=league_code)
            )

        now = timezone.now()
        if status_scope == "fixtures":
            matches = matches.filter(status="SCHEDULED", kickoff_at__gt=now).order_by("search_rank", "kickoff_at")[:20]
        elif status_scope == "live":
            matches = matches.filter(status="LIVE").order_by("search_rank", "kickoff_at")[:20]
        elif status_scope == "finished":
            matches = matches.filter(status="FINISHED").order_by("search_rank", "-kickoff_at")[:20]
        else:
            matches = _rank_matches_by_status(matches, now, 20)

        return Response({"results": MatchListSerializer(matches, many=True).data})


class SaveMatchView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        match = get_object_or_404(Match, pk=request.data.get("match_id"))
        saved, created = SavedMatch.objects.get_or_create(user=request.user, match=match)
        return Response(
            SavedMatchSerializer(saved).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def delete(self, request):
        SavedMatch.objects.filter(user=request.user, match_id=request.data.get("match_id")).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SavedMatchesListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        saved = SavedMatch.objects.filter(user=request.user).select_related(
            "match", "match__league", "match__home_team", "match__away_team"
        ).order_by("-created_at")
        return Response(SavedMatchSerializer(saved, many=True).data)


class SaveMarketView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        match = get_object_or_404(Match, pk=request.data.get("match_id"))
        market_key = request.data.get("market_key")
        if not market_key:
            return Response({"detail": "market_key is required"}, status=status.HTTP_400_BAD_REQUEST)
        
        saved, created = SavedMarket.objects.get_or_create(
            user=request.user, 
            match=match, 
            market_key=market_key
        )
        return Response(
            SavedMarketSerializer(saved).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def delete(self, request):
        SavedMarket.objects.filter(
            user=request.user, 
            match_id=request.data.get("match_id"),
            market_key=request.data.get("market_key")
        ).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SavedMarketsListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        match_id = request.query_params.get("match_id")
        queryset = SavedMarket.objects.filter(user=request.user).select_related(
            "match", "match__league", "match__home_team", "match__away_team"
        )
        
        if match_id:
            queryset = queryset.filter(match_id=match_id)
            
        saved = queryset.order_by("-created_at")
        data = SavedMarketSerializer(saved, many=True).data
        
        from .services import annotate_saved_markets_with_ai
        annotate_saved_markets_with_ai(data)

        return Response(data)


class GenerateSavedMarketsPDFView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from .pdf_service import generate_saved_markets_pdf

        tab_name = request.data.get("tab_name", "All Markets")

        queryset = SavedMarket.objects.filter(user=request.user).select_related(
            "match", "match__league", "match__home_team", "match__away_team"
        )

        if tab_name == "over_under":
            queryset = queryset.filter(market_key__contains='OVER_UNDER')
        elif tab_name == "match_result":
            queryset = queryset.filter(market_key__in=['1X2', 'DOUBLE_CHANCE', 'DRAW_NO_BET'])
        elif tab_name == "btts":
            queryset = queryset.filter(market_key='BTTS')

        saved = queryset.order_by("-created_at")
        data = SavedMarketSerializer(saved, many=True).data

        from .services import annotate_saved_markets_with_ai
        annotate_saved_markets_with_ai(data)

        pdf_buffer = generate_saved_markets_pdf(data, tab_name)

        response = HttpResponse(pdf_buffer.getvalue(), content_type='application/pdf')
        response['Content-Disposition'] = (
            f'attachment; filename="bashiri_saved_markets_{tab_name.lower().replace(" ", "_")}.pdf"'
        )
        return response


class GenerateHighConfidencePDFView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from .pdf_service import generate_high_confidence_pdf

        league_filter = request.data.get("league", "all")
        card_ids = request.data.get("card_ids", [])

        # Get high confidence cards from feed
        queryset = Card.objects.filter(
            type="HIGH_CONFIDENCE"
        ).select_related(
            "match", "match__league", "match__home_team", "match__away_team"
        ).order_by("-created_at")

        # Filter by league if specified
        if league_filter != "all":
            queryset = queryset.filter(match__league__name=league_filter)

        # Filter by specific card IDs if provided
        if card_ids:
            queryset = queryset.filter(id__in=card_ids)

        # Serialize the cards
        cards = []
        for card in queryset:
            cards.append({
                'id': card.id,
                'match': {
                    'id': card.match.id,
                    'home_team': {'name': card.match.home_team.name},
                    'away_team': {'name': card.match.away_team.name},
                    'league': {'name': card.match.league.name},
                    'kickoff_at': card.match.kickoff_at.isoformat() if card.match.kickoff_at else None
                },
                'data': card.data
            })

        pdf_buffer = generate_high_confidence_pdf(cards, league_filter)

        response = HttpResponse(pdf_buffer.getvalue(), content_type='application/pdf')
        league_name = league_filter if league_filter != "all" else "all_leagues"
        response['Content-Disposition'] = (
            f'attachment; filename="bashiri_high_confidence_{league_name}.pdf"'
        )
        return response


class PublicSavedMarketsListView(APIView):
    """GET /api/predictions/public-saved-markets/ — Get public saved markets from other users"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        limit = int(request.query_params.get("limit", 20))
        offset = int(request.query_params.get("offset", 0))
        
        # Get public saved markets from other users (excluding current user)
        queryset = SavedMarket.objects.filter(
            is_public=True
        ).exclude(
            user=request.user
        ).select_related(
            "match", "match__league", "match__home_team", "match__away_team", "user"
        ).order_by("-created_at")
        
        public_markets = queryset[offset:offset + limit]
        data = SavedMarketSerializer(public_markets, many=True).data
        
        from .services import annotate_saved_markets_with_ai
        annotate_saved_markets_with_ai(data)

        return Response(data)


class ToggleSavedMarketPublicView(APIView):
    """PATCH /api/predictions/saved-markets/{id}/toggle-public/ — Toggle is_public status"""
    permission_classes = [IsAuthenticated]

    def patch(self, request, id):
        try:
            saved_market = SavedMarket.objects.get(id=id, user=request.user)
            saved_market.is_public = not saved_market.is_public
            saved_market.save()
            return Response(SavedMarketSerializer(saved_market).data)
        except SavedMarket.DoesNotExist:
            return Response(
                {"detail": "Saved market not found or doesn't belong to you"},
                status=status.HTTP_404_NOT_FOUND
            )
        
        tab_name = request.data.get("tab_name", "All Markets")
        
        # Filter markets based on tab
        queryset = SavedMarket.objects.filter(user=request.user).select_related(
            "match", "match__league", "match__home_team", "match__away_team"
        )
        
        # Apply tab filtering
        if tab_name == "over_under":
            queryset = queryset.filter(market_key__contains='OVER_UNDER')
        elif tab_name == "match_result":
            queryset = queryset.filter(market_key__in=['1X2', 'DOUBLE_CHANCE', 'DRAW_NO_BET'])
        elif tab_name == "btts":
            queryset = queryset.filter(market_key='BTTS')
        
        saved = queryset.order_by("-created_at")
        data = SavedMarketSerializer(saved, many=True).data
        
        # Add AI pick data
        from .services import annotate_saved_markets_with_ai
        annotate_saved_markets_with_ai(data)

        # Generate PDF
        pdf_buffer = generate_saved_markets_pdf(data, tab_name)
        
        # Return PDF as response
        response = HttpResponse(pdf_buffer.getvalue(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="bashiri_saved_markets_{tab_name.lower().replace(" ", "_")}.pdf"'
        return response


class LeagueListView(APIView):
    """GET /api/predictions/leagues/ — kwa Settings/leagues page."""
    permission_classes = [AllowAny]
    throttle_classes = []  # Disable throttling for static league data

    @cache_response("leagues", timeout=3600)  # saa 1 — ligi hazibadiliki mara kwa mara
    def get(self, request):
        from .models import League
        from .serializers import LeagueSerializer
        from .ml.poisson_model import get_available_leagues

        # Get leagues from database that are active
        db_leagues = League.objects.filter(is_active=True)
        db_league_data = LeagueSerializer(db_leagues, many=True).data
        
        # Get available leagues from ML model JSON for validation
        ml_leagues = get_available_leagues()
        
        # Filter to only include leagues that exist in both DB and ML model
        # This ensures frontend only shows leagues that have working prediction models
        valid_leagues = [league for league in db_league_data if league['poisson_key'] in ml_leagues]
        
        return Response(valid_leagues)


class TeamListView(APIView):
    """GET /api/predictions/teams/?league=EPL — kwa Settings/teams page."""
    permission_classes = [AllowAny]
    throttle_classes = []  # Disable throttling for static team data

    @cache_response("teams", timeout=3600)  # saa 1 — timu hazibadiliki mara kwa mara
    def get(self, request):
        from .models import Team
        from .serializers import TeamSerializer

        league_code = request.query_params.get("league")
        qs = Team.objects.select_related("league").all()
        if league_code:
            qs = qs.filter(league__poisson_key=league_code)
        return Response(TeamSerializer(qs.order_by("name"), many=True).data)


class ActiveDerbyView(APIView):
    """GET /api/predictions/active-derby/ — inarudisha derby inayoendelea sasa (null kama hakuna)."""
    permission_classes = [AllowAny]
    throttle_classes = []  # Disable throttling for active derby

    def get(self, request):
        from django.core.cache import cache

        # Cache active derbies for 1 minute (derby status changes infrequently)
        cache_key = "active_derbies"
        cached_data = cache.get(cache_key)
        
        if cached_data is not None:
            return Response(cached_data)

        now = timezone.now()
        derbies = ActiveDerby.objects.filter(is_active=True, starts_at__lte=now, ends_at__gte=now).order_by("starts_at")

        if not derbies.exists():
            data = {"active": False, "derbies": []}
            cache.set(cache_key, data, timeout=60)
            return Response(data)

        derbies_data = []
        for derby in derbies:
            derby_data = ActiveDerbySerializer(derby).data
            # Derby Hub extra data — H2H kati ya timu hizi mbili
            derby_data["head_to_head"] = head_to_head(derby.home_team_id, derby.away_team_id, n=10)
            derbies_data.append(derby_data)

        data = {"active": True, "derbies": derbies_data}
        cache.set(cache_key, data, timeout=60)  # 1 minute cache
        
        return Response(data)


class MatchAnalysisView(APIView):
    """GET /matches/{id}/analysis/ — 'Bashiri Track Record' ya mechi moja, baada ya FT."""
    permission_classes = [AllowAny]
    throttle_classes = []  # Disable throttling for match analysis

    def get(self, request, match_id):
        match = get_object_or_404(
            Match.objects.select_related("league", "home_team", "away_team"), pk=match_id
        )

        if match.status != "FINISHED" or match.outcome_home_score is None or match.outcome_away_score is None:
            return Response(
                {"detail": "Bashiri Track Record inapatikana tu baada ya mechi kuisha."},
                status=status.HTTP_404_NOT_FOUND,
            )

        user = request.user
        is_subscriber = bool(user and user.is_authenticated and getattr(user, "is_subscription_active", False))

        try:
            analysis = build_match_analysis(match, is_subscriber)
        except UnknownTeamError:
            return Response(
                {"detail": "Uchambuzi haupatikani — timu haina data ya kutosha."},
                status=status.HTTP_404_NOT_FOUND,
            )

        analysis["match"] = MatchListSerializer(match).data
        return Response(analysis)


class AITrackRecordView(APIView):
    """GET /ai-track-record/?league=EPL — utendaji wa AI kwa ujumla (snapshot ya siku)."""
    permission_classes = [AllowAny]
    throttle_classes = [NoThrottle]

    def get(self, request):
        from .models import AITrackRecordSnapshot

        snapshot = AITrackRecordSnapshot.objects.order_by("-generated_at").first()
        if not snapshot:
            return Response(
                {"detail": "Takwimu za AI Track Record bado hazijatengenezwa. Rudi baadaye."},
                status=status.HTTP_404_NOT_FOUND,
            )

        league_filter = request.query_params.get("league")
        data = snapshot.data

        scope_data = None
        scope = "overall"
        if league_filter:
            scope_data = data.get("leagues", {}).get(league_filter)
            if scope_data:
                scope = league_filter

        if not scope_data:
            scope_data = data.get("overall", {"markets": {}})

        return Response({
            "generated_at": snapshot.generated_at,
            "scope": scope,
            "markets": scope_data.get("markets", {}),
            "weekly_trend": data.get("weekly_trend", []),
            "boldest_calls": data.get("boldest_calls", []),
        })


class AIPerformanceStatsView(APIView):
    """
    GET /ai-performance/ — Daily & Weekly AI accuracy stats kwa profile page.
    Updated to use AIPick model for accurate tracking.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        from datetime import timedelta
        from .models import AIPick

        today = timezone.localdate()
        week_ago = today - timedelta(days=7)
        month_ago = today - timedelta(days=30)

        # Daily performance (today) - using AIPick model
        daily_picks = AIPick.objects.filter(created_at__date=today, feed='STANDARD')
        daily_total = daily_picks.count()
        daily_won = daily_picks.filter(status='WON').count()
        daily_lost = daily_picks.filter(status='LOST').count()
        daily_push = daily_picks.filter(status='PUSH').count()

        # Calculate daily accuracy
        daily_decisions = daily_won + daily_lost
        daily_accuracy = round((daily_won / daily_decisions * 100), 1) if daily_decisions > 0 else 0.0

        # Daily market-specific accuracy
        daily_1x2_picks = daily_picks.filter(market__startswith='1x2')
        daily_1x2_won = daily_1x2_picks.filter(status='WON').count()
        daily_1x2_lost = daily_1x2_picks.filter(status='LOST').count()
        daily_1x2_accuracy = round((daily_1x2_won / (daily_1x2_won + daily_1x2_lost) * 100), 1) if (daily_1x2_won + daily_1x2_lost) > 0 else None

        daily_btts_picks = daily_picks.filter(market__startswith='btts')
        daily_btts_won = daily_btts_picks.filter(status='WON').count()
        daily_btts_lost = daily_btts_picks.filter(status='LOST').count()
        daily_btts_accuracy = round((daily_btts_won / (daily_btts_won + daily_btts_lost) * 100), 1) if (daily_btts_won + daily_btts_lost) > 0 else None

        daily_ou_picks = daily_picks.filter(market__in=['over_2_5', 'under_2_5'])
        daily_ou_won = daily_ou_picks.filter(status='WON').count()
        daily_ou_lost = daily_ou_picks.filter(status='LOST').count()
        daily_ou_accuracy = round((daily_ou_won / (daily_ou_won + daily_ou_lost) * 100), 1) if (daily_ou_won + daily_ou_lost) > 0 else None

        # High confidence (Elite tier) accuracy
        daily_elite_picks = daily_picks.filter(tier='ELITE')
        daily_elite_won = daily_elite_picks.filter(status='WON').count()
        daily_elite_lost = daily_elite_picks.filter(status='LOST').count()
        daily_elite_accuracy = round((daily_elite_won / (daily_elite_won + daily_elite_lost) * 100), 1) if (daily_elite_won + daily_elite_lost) > 0 else None

        # Additional daily market calculations
        daily_dc_picks = daily_picks.filter(market__startswith='dc')
        daily_dc_won = daily_dc_picks.filter(status='WON').count()
        daily_dc_lost = daily_dc_picks.filter(status='LOST').count()
        daily_dc_accuracy = round((daily_dc_won / (daily_dc_won + daily_dc_lost) * 100), 1) if (daily_dc_won + daily_dc_lost) > 0 else None

        daily_ou15_picks = daily_picks.filter(market__in=['over_1_5', 'under_1_5'])
        daily_ou15_won = daily_ou15_picks.filter(status='WON').count()
        daily_ou15_lost = daily_ou15_picks.filter(status='LOST').count()
        daily_ou15_accuracy = round((daily_ou15_won / (daily_ou15_won + daily_ou15_lost) * 100), 1) if (daily_ou15_won + daily_ou15_lost) > 0 else None

        daily_home_goals_picks = daily_picks.filter(market__startswith='home_')
        daily_home_goals_won = daily_home_goals_picks.filter(status='WON').count()
        daily_home_goals_lost = daily_home_goals_picks.filter(status='LOST').count()
        daily_home_goals_accuracy = round((daily_home_goals_won / (daily_home_goals_won + daily_home_goals_lost) * 100), 1) if (daily_home_goals_won + daily_home_goals_lost) > 0 else None

        daily_away_goals_picks = daily_picks.filter(market__startswith='away_')
        daily_away_goals_won = daily_away_goals_picks.filter(status='WON').count()
        daily_away_goals_lost = daily_away_goals_picks.filter(status='LOST').count()
        daily_away_goals_accuracy = round((daily_away_goals_won / (daily_away_goals_won + daily_away_goals_lost) * 100), 1) if (daily_away_goals_won + daily_away_goals_lost) > 0 else None

        # Calculate streak
        all_settled = AIPick.objects.filter(status__in=['WON', 'LOST']).order_by('settled_at')
        current_streak = 0
        best_streak = 0
        temp_streak = 0

        for pick in all_settled:
            if pick.status == 'WON':
                temp_streak += 1
                best_streak = max(best_streak, temp_streak)
            else:
                temp_streak = 0

        current_streak = temp_streak  # This is the ongoing streak from the end

        if daily_total > 0:
            daily_stats = {
                "accuracy_percentage": daily_accuracy,
                "total_predictions": daily_total,
                "correct_predictions": daily_won,
                "high_confidence_accuracy": daily_elite_accuracy,
                "market_accuracy": {
                    "1x2": daily_1x2_accuracy,
                    "btts": daily_btts_accuracy,
                    "over_under": daily_ou_accuracy,
                    "double_chance": daily_dc_accuracy,
                    "over_under_15": daily_ou15_accuracy,
                    "home_goals": daily_home_goals_accuracy,
                    "away_goals": daily_away_goals_accuracy,
                },
                "market_counts": {
                    "1x2": daily_1x2_picks.count(),
                    "btts": daily_btts_picks.count(),
                    "over_under": daily_ou_picks.count(),
                    "double_chance": daily_dc_picks.count(),
                    "over_under_15": daily_ou15_picks.count(),
                    "home_goals": daily_home_goals_picks.count(),
                    "away_goals": daily_away_goals_picks.count(),
                },
                "current_streak": current_streak,
                "best_streak": best_streak,
            }
        else:
            daily_stats = {
                "accuracy_percentage": None,
                "total_predictions": 0,
                "correct_predictions": 0,
                "high_confidence_accuracy": None,
                "market_accuracy": {
                    "1x2": None,
                    "btts": None,
                    "over_under": None,
                    "double_chance": None,
                    "over_under_15": None,
                    "home_goals": None,
                    "away_goals": None,
                },
                "market_counts": {
                    "1x2": 0,
                    "btts": 0,
                    "over_under": 0,
                    "double_chance": 0,
                    "over_under_15": 0,
                    "home_goals": 0,
                    "away_goals": 0,
                },
                "current_streak": 0,
                "best_streak": 0,
            }

        # Weekly performance (last 7 days) - using AIPick model
        weekly_picks = AIPick.objects.filter(
            created_at__date__gte=week_ago,
            created_at__date__lte=today,
            feed='STANDARD'
        )
        weekly_total = weekly_picks.count()
        weekly_won = weekly_picks.filter(status='WON').count()
        weekly_lost = weekly_picks.filter(status='LOST').count()
        weekly_push = weekly_picks.filter(status='PUSH').count()

        # Calculate weekly accuracy
        weekly_decisions = weekly_won + weekly_lost
        weekly_accuracy = round((weekly_won / weekly_decisions * 100), 1) if weekly_decisions > 0 else None

        # Weekly market-specific accuracy
        weekly_1x2_picks = weekly_picks.filter(market__startswith='1x2')
        weekly_1x2_won = weekly_1x2_picks.filter(status='WON').count()
        weekly_1x2_lost = weekly_1x2_picks.filter(status='LOST').count()
        weekly_1x2_accuracy = round((weekly_1x2_won / (weekly_1x2_won + weekly_1x2_lost) * 100), 1) if (weekly_1x2_won + weekly_1x2_lost) > 0 else None

        weekly_btts_picks = weekly_picks.filter(market__startswith='btts')
        weekly_btts_won = weekly_btts_picks.filter(status='WON').count()
        weekly_btts_lost = weekly_btts_picks.filter(status='LOST').count()
        weekly_btts_accuracy = round((weekly_btts_won / (weekly_btts_won + weekly_btts_lost) * 100), 1) if (weekly_btts_won + weekly_btts_lost) > 0 else None

        weekly_ou_picks = weekly_picks.filter(market__in=['over_2_5', 'under_2_5'])
        weekly_ou_won = weekly_ou_picks.filter(status='WON').count()
        weekly_ou_lost = weekly_ou_picks.filter(status='LOST').count()
        weekly_ou_accuracy = round((weekly_ou_won / (weekly_ou_won + weekly_ou_lost) * 100), 1) if (weekly_ou_won + weekly_ou_lost) > 0 else None

        # Additional market calculations
        weekly_dc_picks = weekly_picks.filter(market__startswith='dc')
        weekly_dc_won = weekly_dc_picks.filter(status='WON').count()
        weekly_dc_lost = weekly_dc_picks.filter(status='LOST').count()
        weekly_dc_accuracy = round((weekly_dc_won / (weekly_dc_won + weekly_dc_lost) * 100), 1) if (weekly_dc_won + weekly_dc_lost) > 0 else None

        weekly_ou15_picks = weekly_picks.filter(market__in=['over_1_5', 'under_1_5'])
        weekly_ou15_won = weekly_ou15_picks.filter(status='WON').count()
        weekly_ou15_lost = weekly_ou15_picks.filter(status='LOST').count()
        weekly_ou15_accuracy = round((weekly_ou15_won / (weekly_ou15_won + weekly_ou15_lost) * 100), 1) if (weekly_ou15_won + weekly_ou15_lost) > 0 else None

        weekly_home_goals_picks = weekly_picks.filter(market__startswith='home_')
        weekly_home_goals_won = weekly_home_goals_picks.filter(status='WON').count()
        weekly_home_goals_lost = weekly_home_goals_picks.filter(status='LOST').count()
        weekly_home_goals_accuracy = round((weekly_home_goals_won / (weekly_home_goals_won + weekly_home_goals_lost) * 100), 1) if (weekly_home_goals_won + weekly_home_goals_lost) > 0 else None

        weekly_away_goals_picks = weekly_picks.filter(market__startswith='away_')
        weekly_away_goals_won = weekly_away_goals_picks.filter(status='WON').count()
        weekly_away_goals_lost = weekly_away_goals_picks.filter(status='LOST').count()
        weekly_away_goals_accuracy = round((weekly_away_goals_won / (weekly_away_goals_won + weekly_away_goals_lost) * 100), 1) if (weekly_away_goals_won + weekly_away_goals_lost) > 0 else None

        # Weekly high confidence accuracy
        weekly_elite_picks = weekly_picks.filter(tier='ELITE')
        weekly_elite_won = weekly_elite_picks.filter(status='WON').count()
        weekly_elite_lost = weekly_elite_picks.filter(status='LOST').count()
        weekly_elite_accuracy = round((weekly_elite_won / (weekly_elite_won + weekly_elite_lost) * 100), 1) if (weekly_elite_won + weekly_elite_lost) > 0 else None

        weekly_stats = {
            "accuracy_percentage": weekly_accuracy,
            "total_predictions": weekly_total,
            "correct_predictions": weekly_won,
            "high_confidence_accuracy": weekly_elite_accuracy,
            "market_accuracy": {
                "1x2": weekly_1x2_accuracy,
                "btts": weekly_btts_accuracy,
                "over_under": weekly_ou_accuracy,
                "double_chance": weekly_dc_accuracy,
                "over_under_15": weekly_ou15_accuracy,
                "home_goals": weekly_home_goals_accuracy,
                "away_goals": weekly_away_goals_accuracy,
            },
            "market_counts": {
                "1x2": weekly_1x2_picks.count(),
                "btts": weekly_btts_picks.count(),
                "over_under": weekly_ou_picks.count(),
                "double_chance": weekly_dc_picks.count(),
                "over_under_15": weekly_ou15_picks.count(),
                "home_goals": weekly_home_goals_picks.count(),
                "away_goals": weekly_away_goals_picks.count(),
            },
            "best_streak": best_streak,
        }

        # Monthly performance (last 30 days) - using AIPick model
        monthly_picks = AIPick.objects.filter(
            created_at__date__gte=month_ago,
            created_at__date__lte=today,
            feed='STANDARD'
        )
        monthly_total = monthly_picks.count()
        monthly_won = monthly_picks.filter(status='WON').count()
        monthly_lost = monthly_picks.filter(status='LOST').count()

        # Calculate monthly accuracy
        monthly_decisions = monthly_won + monthly_lost
        monthly_accuracy = round((monthly_won / monthly_decisions * 100), 1) if monthly_decisions > 0 else None

        # Monthly high confidence accuracy
        monthly_elite_picks = monthly_picks.filter(tier='ELITE')
        monthly_elite_won = monthly_elite_picks.filter(status='WON').count()
        monthly_elite_lost = monthly_elite_picks.filter(status='LOST').count()
        monthly_elite_accuracy = round((monthly_elite_won / (monthly_elite_won + monthly_elite_lost) * 100), 1) if (monthly_elite_won + monthly_elite_lost) > 0 else None

        monthly_stats = {
            "accuracy_percentage": monthly_accuracy,
            "total_predictions": monthly_total,
            "correct_predictions": monthly_won,
            "high_confidence_accuracy": monthly_elite_accuracy,
        }

        # All-time performance - using AIPick model
        all_time_picks = AIPick.objects.filter(feed='STANDARD')
        all_time_total = all_time_picks.count()
        all_time_won = all_time_picks.filter(status='WON').count()
        all_time_lost = all_time_picks.filter(status='LOST').count()

        # Calculate all-time accuracy
        all_time_decisions = all_time_won + all_time_lost
        all_time_accuracy = round((all_time_won / all_time_decisions * 100), 1) if all_time_decisions > 0 else 0.0

        # All-time high confidence accuracy
        all_time_elite_picks = all_time_picks.filter(tier='ELITE')
        all_time_elite_won = all_time_elite_picks.filter(status='WON').count()
        all_time_elite_lost = all_time_elite_picks.filter(status='LOST').count()
        all_time_elite_accuracy = round((all_time_elite_won / (all_time_elite_won + all_time_elite_lost) * 100), 1) if (all_time_elite_won + all_time_elite_lost) > 0 else 0.0

        all_time_stats = {
            "accuracy_percentage": all_time_accuracy,
            "total_predictions": all_time_total,
            "correct_predictions": all_time_won,
            "high_confidence_accuracy": all_time_elite_accuracy,
        }

        # Weekly trend (last 7 days daily accuracy) - using AIPick model
        weekly_trend = []
        for i in range(7):
            date = today - timedelta(days=i)
            day_picks = AIPick.objects.filter(created_at__date=date, feed='STANDARD')
            day_total = day_picks.count()
            day_won = day_picks.filter(status='WON').count()
            day_lost = day_picks.filter(status='LOST').count()

            if day_total > 0:
                day_decisions = day_won + day_lost
                day_accuracy = round((day_won / day_decisions * 100), 1) if day_decisions > 0 else 0.0
                weekly_trend.append({
                    "date": date.isoformat(),
                    "accuracy_percentage": day_accuracy,
                    "total_predictions": day_total,
                })
            else:
                # Add placeholder for days with no data
                weekly_trend.append({
                    "date": date.isoformat(),
                    "accuracy_percentage": 0.0,
                    "total_predictions": 0,
                })

        data = {
            "daily": daily_stats,
            "weekly": weekly_stats,
            "monthly": monthly_stats,
            "all_time": all_time_stats,
            "weekly_trend": list(reversed(weekly_trend)),
        }

        return Response(data)


class CommandSearchView(APIView):
    """GET /api/predictions/command-search/?q=... — Command Palette (⌘K): matches+teams+leagues kwa pamoja."""
    permission_classes = [AllowAny]
    throttle_classes = [NoThrottle]

    def get(self, request):
        from .models import League, Team
        from .serializers import LeagueSerializer, TeamSerializer

        query = request.query_params.get("q", "").strip()
        if len(query) < 2:
            return Response({"matches": [], "teams": [], "leagues": []})

        match_queryset = _rank_match_search_queryset(
            Match.objects.filter(Q(home_team__name__icontains=query) | Q(away_team__name__icontains=query))
            .select_related("league", "home_team", "away_team"),
            query,
        )
        matches = _rank_matches_by_status(match_queryset, timezone.now(), 5)
        teams = Team.objects.filter(name__icontains=query).select_related("league").annotate(
            search_rank=Case(
                When(name__iexact=query, then=Value(0)),
                When(name__istartswith=query, then=Value(1)),
                default=Value(2),
                output_field=IntegerField(),
            )
        ).order_by("search_rank", "name")[:5]
        leagues = League.objects.filter(name__icontains=query, is_active=True).annotate(
            search_rank=Case(
                When(name__iexact=query, then=Value(0)),
                When(name__istartswith=query, then=Value(1)),
                default=Value(2),
                output_field=IntegerField(),
            )
        ).order_by("search_rank", "name")[:3]

        return Response({
            "matches": MatchListSerializer(matches, many=True).data,
            "teams": TeamSerializer(teams, many=True).data,
            "leagues": LeagueSerializer(leagues, many=True).data,
        })


class TeamStandingsView(APIView):
    """GET /api/predictions/standings/ — Get current team standings."""
    permission_classes = [AllowAny]
    
    def get(self, request):
        league_code = request.query_params.get("league")
        
        standings = TeamStanding.objects.select_related("team", "league")
        
        if league_code:
            standings = standings.filter(league__code=league_code)
        
        standings = standings.order_by("league", "position")
        
        return Response(TeamStandingSerializer(standings, many=True).data)


class TeamDetailView(APIView):
    """GET /api/predictions/teams/{id}/ — Get detailed team information like sofascore."""
    permission_classes = [AllowAny]
    
    def get(self, request, team_id):
        try:
            team = Team.objects.get(id=team_id)
        except Team.DoesNotExist:
            return Response({"detail": "Team not found"}, status=status.HTTP_404_NOT_FOUND)
        
        # Get team standings
        standings = TeamStanding.objects.filter(team=team).select_related("league").first()
        
        # Get upcoming matches
        upcoming_matches = Match.objects.filter(
            Q(home_team=team) | Q(away_team=team),
            status="SCHEDULED"
        ).select_related("league", "home_team", "away_team").order_by("kickoff_at")[:10]
        
        # Get recent finished matches
        finished_matches = Match.objects.filter(
            Q(home_team=team) | Q(away_team=team),
            status="FINISHED"
        ).select_related("league", "home_team", "away_team").order_by("-kickoff_at")[:10]
        
        # Get league for the team
        league = team.league
        
        return Response({
            "team": TeamSerializer(team).data,
            "league": LeagueSerializer(league).data if league else None,
            "standings": TeamStandingSerializer(standings).data if standings else None,
            "upcoming_matches": MatchListSerializer(upcoming_matches, many=True).data,
            "finished_matches": MatchListSerializer(finished_matches, many=True).data,
        })


class LeagueDetailView(APIView):
    """GET /api/predictions/leagues/{code}/ — Get detailed league information like sofascore."""
    permission_classes = [AllowAny]
    
    def get(self, request, league_code):
        try:
            league = League.objects.get(code=league_code)
        except League.DoesNotExist:
            return Response({"detail": "League not found"}, status=status.HTTP_404_NOT_FOUND)
        
        # Get league standings
        standings = TeamStanding.objects.filter(
            league=league
        ).select_related("team", "league").order_by("position")
        
        # Get upcoming matches
        upcoming_matches = Match.objects.filter(
            league=league,
            status="SCHEDULED"
        ).select_related("home_team", "away_team").order_by("kickoff_at")[:20]
        
        # Get recent finished matches
        finished_matches = Match.objects.filter(
            league=league,
            status="FINISHED"
        ).select_related("home_team", "away_team").order_by("-kickoff_at")[:20]
        
        # Get all teams in league
        teams = Team.objects.filter(league=league).order_by("name")
        
        return Response({
            "league": LeagueSerializer(league).data,
            "standings": TeamStandingSerializer(standings, many=True).data,
            "upcoming_matches": MatchListSerializer(upcoming_matches, many=True).data,
            "finished_matches": MatchListSerializer(finished_matches, many=True).data,
            "teams": TeamSerializer(teams, many=True).data,
        })


class HeadToHeadView(APIView):
    """GET /api/predictions/h2h/ — Get head-to-head history between teams."""
    permission_classes = [AllowAny]
    
    def get(self, request):
        home_team_id = request.query_params.get("home_team")
        away_team_id = request.query_params.get("away_team")
        league_code = request.query_params.get("league")
        
        if not home_team_id or not away_team_id:
            return Response(
                {"detail": "home_team and away_team parameters are required"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        h2h = HeadToHead.objects.select_related("home_team", "away_team", "league")
        
        if league_code:
            h2h = h2h.filter(league__code=league_code)
        
        # Check both team orderings
        h2h = h2h.filter(
            Q(home_team_id=home_team_id, away_team_id=away_team_id) |
            Q(home_team_id=away_team_id, away_team_id=home_team_id)
        ).first()
        
        if not h2h:
            return Response(
                {"detail": "No head-to-head data found for these teams"},
                status=status.HTTP_404_NOT_FOUND
            )
        
        return Response(HeadToHeadSerializer(h2h).data)


class OddsListView(APIView):
    """GET /api/predictions/odds/ — Get odds for matches with filtering."""
    permission_classes = [AllowAny]
    throttle_classes = [NoThrottle]

    def get(self, request):
        from django.core.cache import cache
        
        # Get query parameters
        league = request.query_params.get("league")
        status = request.query_params.get("status", "upcoming")  # upcoming, live, all
        lang = request.query_params.get("lang", "en")
        
        # Build cache key
        cache_key = f"odds_list_{league}_{status}_{lang}"
        cached_data = cache.get(cache_key)
        
        if cached_data is not None:
            return Response(cached_data)
        
        # Build query
        from .free_odds_service import FREE_ODDS_PROVIDER

        # Real market prices only — legacy/synthetic rows are never shown to users.
        queryset = OddsBookmaker.objects.filter(bookmaker_name=FREE_ODDS_PROVIDER).select_related(
            "match", "match__league", "match__home_team", "match__away_team"
        )
        
        if league:
            queryset = queryset.filter(match__league__code=league)
        
        if status == "live":
            queryset = queryset.filter(match__status="LIVE", is_live=True)
        else:
            from .free_odds_service import MAX_ODDS_AGE

            now = timezone.now()
            upcoming_odds = Q(
                match__status="SCHEDULED",
                match__kickoff_at__gt=now,
                is_live=False,
                last_updated__gte=now - MAX_ODDS_AGE,
                last_updated__lte=F("match__kickoff_at"),
            )
            if status == "upcoming":
                queryset = queryset.filter(upcoming_odds)
            else:
                queryset = queryset.filter(upcoming_odds | Q(match__status="LIVE", is_live=True))
        # else: all
        
        queryset = queryset.order_by("-last_updated")[:100]
        
        # Serialize with language context
        from .serializers import OddsBookmakerSerializer
        serializer = OddsBookmakerSerializer(queryset, many=True, context={"lang": lang})
        data = serializer.data
        
        # Cache for 5 minutes
        cache.set(cache_key, data, timeout=300)
        
        return Response(data)


class MatchOddsView(APIView):
    """GET /api/predictions/matches/{match_id}/odds/ — Get odds for a specific match."""
    permission_classes = [AllowAny]
    throttle_classes = [NoThrottle]

    def get(self, request, match_id):
        from django.core.cache import cache
        
        lang = request.query_params.get("lang", "en")
        cache_key = f"match_odds_{match_id}_{lang}"
        cached_data = cache.get(cache_key)
        
        if cached_data is not None:
            return Response(cached_data)
        
        try:
            match = Match.objects.get(id=match_id)
        except Match.DoesNotExist:
            return Response({"detail": "Match not found"}, status=404)
        
        from .free_odds_service import FREE_ODDS_PROVIDER

        # Real market prices only — legacy/synthetic rows are never shown to users.
        from .free_odds_service import MAX_ODDS_AGE
        odds_reference = min(timezone.now(), match.kickoff_at)
        queryset = OddsBookmaker.objects.filter(
            match=match,
            bookmaker_name=FREE_ODDS_PROVIDER,
            is_live=False,
            last_updated__gte=odds_reference - MAX_ODDS_AGE,
            last_updated__lte=odds_reference,
        ).select_related(
            "match", "match__league", "match__home_team", "match__away_team"
        ).order_by("-last_updated")
        
        from .serializers import OddsBookmakerSerializer
        serializer = OddsBookmakerSerializer(queryset, many=True, context={"lang": lang})
        data = serializer.data
        
        # Include odds history (last 10 updates)
        from .models import OddsUpdate
        history = OddsUpdate.objects.filter(
            bookmaker_odds__match=match,
            bookmaker_odds__bookmaker_name=FREE_ODDS_PROVIDER,
            timestamp__lte=match.kickoff_at,
        ).select_related("bookmaker_odds").order_by("-timestamp")[:10]
        
        # Simple history serialization
        history_data = []
        for update in history:
            history_data.append({
                "bookmaker": update.bookmaker_odds.bookmaker_name,
                "market_type": update.bookmaker_odds.market_type,
                "source_kind": update.source_kind,
                "home_win_odds": float(update.home_win_odds) if update.home_win_odds else None,
                "draw_odds": float(update.draw_odds) if update.draw_odds else None,
                "away_win_odds": float(update.away_win_odds) if update.away_win_odds else None,
                "over_odds": float(update.over_odds) if update.over_odds else None,
                "under_odds": float(update.under_odds) if update.under_odds else None,
                "btts_yes_odds": float(update.btts_yes_odds) if update.btts_yes_odds else None,
                "btts_no_odds": float(update.btts_no_odds) if update.btts_no_odds else None,
                "timestamp": update.timestamp.isoformat(),
            })
        
        response_data = {
            "match": {
                "id": match.id,
                "home_team": match.home_team.name,
                "away_team": match.away_team.name,
                "kickoff_at": match.kickoff_at.isoformat(),
                "status": match.status,
            },
            "odds": data,
            "history": history_data,
        }
        
        # Cache for 5 minutes
        cache.set(cache_key, response_data, timeout=300)
        
        return Response(response_data)


class BookmakersView(APIView):
    """GET /api/predictions/bookmakers/ — Get list of bookmakers and their supported leagues."""
    permission_classes = [AllowAny]
    throttle_classes = [NoThrottle]

    def get(self, request):
        from django.core.cache import cache
        from .models import OddsBookmaker
        
        cache_key = "bookmakers_list"
        cached_data = cache.get(cache_key)
        
        if cached_data is not None:
            return Response(cached_data)
        
        # Get unique bookmakers and their leagues
        from .free_odds_service import FREE_ODDS_PROVIDER

        bookmakers = OddsBookmaker.objects.filter(bookmaker_name=FREE_ODDS_PROVIDER).values(
            "bookmaker_name"
        ).distinct().order_by("bookmaker_name")
        
        bookmaker_data = []
        for bm in bookmakers:
            bookmaker_name = bm["bookmaker_name"]
            leagues = OddsBookmaker.objects.filter(
                bookmaker_name=bookmaker_name
            ).values_list("match__league__name", flat=True).distinct()
            
            bookmaker_data.append({
                "name": bookmaker_name,
                "leagues": list(leagues),
            })
        
        # Cache for 1 hour
        cache.set(cache_key, bookmaker_data, timeout=3600)
        
        return Response(bookmaker_data)


class BashiriPickAnalyticsView(APIView):
    """
    GET /api/predictions/bashiri-pick-analytics/ — Analytics for Bashiri Pick snapshots only.
    These are EXACTLY the picks shown in TopPickCard (Bashiri Pick cards).
    Filters by league, date range, and confidence level.
    """
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "bashiri_analytics"

    def get(self, request):
        from datetime import timedelta
        from .models import BashiriPickSnapshot

        # Get filter parameters
        league = request.query_params.get("league")  # League name
        range_filter = request.query_params.get("range", "last_30_days")  # last_7_days, last_30_days, last_90_days, custom
        start_date_str = request.query_params.get("start_date")  # YYYY-MM-DD for custom range
        end_date_str = request.query_params.get("end_date")  # YYYY-MM-DD for custom range
        min_confidence = request.query_params.get("min_confidence")  # Minimum confidence percentage
        max_confidence = request.query_params.get("max_confidence")  # Maximum confidence percentage

        # Calculate date range
        today = timezone.localdate()
        start_date = None
        end_date = None

        if range_filter == "last_7_days":
            start_date = today - timedelta(days=6)
            end_date = today
        elif range_filter == "last_30_days":
            start_date = today - timedelta(days=29)
            end_date = today
        elif range_filter == "last_90_days":
            start_date = today - timedelta(days=89)
            end_date = today
        elif range_filter == "custom":
            if not start_date_str or not end_date_str:
                return Response(
                    {"detail": "Custom range needs start_date and end_date."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                start_date = datetime.datetime.strptime(start_date_str, "%Y-%m-%d").date()
                end_date = datetime.datetime.strptime(end_date_str, "%Y-%m-%d").date()
            except ValueError:
                return Response(
                    {"detail": "Invalid date format. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            return Response(
                {"range": "Use last_7_days, last_30_days, last_90_days, or custom."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if start_date > end_date:
            return Response(
                {"detail": "start_date must be on or before end_date."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if end_date > today:
            return Response(
                {"detail": "Analytics cannot include future dates."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if (end_date - start_date).days > 365:
            return Response(
                {"detail": "Analytics date range cannot exceed 366 days."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            min_confidence_value = float(min_confidence) if min_confidence is not None else None
            max_confidence_value = float(max_confidence) if max_confidence is not None else None
        except (TypeError, ValueError):
            return Response(
                {"detail": "Confidence filters must be numbers from 0 to 100."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if any(
            value is not None and (not math.isfinite(value) or value < 0 or value > 100)
            for value in (min_confidence_value, max_confidence_value)
        ):
            return Response(
                {"detail": "Confidence filters must be numbers from 0 to 100."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if (
            min_confidence_value is not None
            and max_confidence_value is not None
            and min_confidence_value > max_confidence_value
        ):
            return Response(
                {"detail": "min_confidence cannot exceed max_confidence."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Build base query - filter for BashiriPickSnapshot records
        # These are EXACTLY the picks shown in TopPickCard (Bashiri Pick cards)
        queryset = BashiriPickSnapshot.objects.filter(
            created_at__date__gte=start_date,
            created_at__date__lte=end_date,
            created_at__lte=F("match__kickoff_at"),
        ).select_related('match', 'match__league', 'match__home_team', 'match__away_team')

        # Apply league filter
        if league:
            queryset = queryset.filter(
                Q(match__league__name__iexact=league)
                | Q(match__league__poisson_key__iexact=league)
                | Q(match__league__code__iexact=league)
            )

        # Apply confidence filters
        if min_confidence_value is not None:
            queryset = queryset.filter(confidence__gte=min_confidence_value)
        if max_confidence_value is not None:
            queryset = queryset.filter(confidence__lte=max_confidence_value)

        # Get all snapshots
        all_snapshots = queryset.order_by('-created_at')
        # Terminal results include VOID; accuracy denominators include only
        # decisions (WON/LOST), while pushes and voids are reported separately.
        counts = all_snapshots.aggregate(
            total=Count('pk'),
            settled=Count('pk', filter=Q(status__in=['WON', 'LOST', 'PUSH', 'VOID'])),
            won=Count('pk', filter=Q(status='WON')),
            lost=Count('pk', filter=Q(status='LOST')),
            push=Count('pk', filter=Q(status='PUSH')),
            void=Count('pk', filter=Q(status='VOID')),
        )
        total_snapshots = counts['total'] or 0
        total_settled = counts['settled'] or 0
        won_snapshots = counts['won'] or 0
        lost_snapshots = counts['lost'] or 0
        push_snapshots = counts['push'] or 0
        void_snapshots = counts['void'] or 0
        decision_snapshots = all_snapshots.filter(status__in=['WON', 'LOST'])
        
        decisions = won_snapshots + lost_snapshots
        accuracy = round((won_snapshots / decisions * 100), 1) if decisions > 0 else None

        # Calculate current/best streak in deterministic match order.
        current_streak = 0
        best_streak = 0
        streak = 0
        for snapshot in decision_snapshots.order_by('match__kickoff_at', 'pk').iterator(chunk_size=500):
            if snapshot.status == 'WON':
                streak += 1
            elif snapshot.status == 'LOST':
                streak = 0
            current_streak = streak
            best_streak = max(best_streak, streak)

        # Market breakdown
        market_breakdown = []
        market_stats = decision_snapshots.order_by().values('market_key').annotate(
            total=Count('pk'),
            won=Count('pk', filter=Q(status='WON')),
            lost=Count('pk', filter=Q(status='LOST')),
        )
        for stats in market_stats:
            market_decisions = stats['won'] + stats['lost']
            market_accuracy = round((stats['won'] / market_decisions * 100), 1) if market_decisions > 0 else 0.0
            market_breakdown.append({
                'market': stats['market_key'],
                'total': stats['total'],
                'won': stats['won'],
                'lost': stats['lost'],
                'accuracy': market_accuracy
            })

        # Sort by accuracy
        market_breakdown.sort(key=lambda x: x['accuracy'], reverse=True)

        # League breakdown
        league_breakdown = []
        league_stats = decision_snapshots.order_by().values('match__league__name').annotate(
            total=Count('pk'),
            won=Count('pk', filter=Q(status='WON')),
            lost=Count('pk', filter=Q(status='LOST')),
        )
        for stats in league_stats:
            league_decisions = stats['won'] + stats['lost']
            league_accuracy = round((stats['won'] / league_decisions * 100), 1) if league_decisions > 0 else 0.0
            league_breakdown.append({
                'league': stats['match__league__name'],
                'total': stats['total'],
                'won': stats['won'],
                'lost': stats['lost'],
                'accuracy': league_accuracy
            })

        # Sort by accuracy
        league_breakdown.sort(key=lambda x: x['accuracy'], reverse=True)

        # Confidence ranges breakdown
        confidence_bins = {
            '80%+': {'total': 0, 'won': 0, 'lost': 0},
            '70-79%': {'total': 0, 'won': 0, 'lost': 0},
            '60-69%': {'total': 0, 'won': 0, 'lost': 0},
            '<60%': {'total': 0, 'won': 0, 'lost': 0},
        }
        for confidence, result in decision_snapshots.values_list('confidence', 'status').iterator(chunk_size=500):
            if confidence >= 80:
                label = '80%+'
            elif confidence >= 70:
                label = '70-79%'
            elif confidence >= 60:
                label = '60-69%'
            else:
                label = '<60%'
            confidence_bins[label]['total'] += 1
            confidence_bins[label]['won' if result == 'WON' else 'lost'] += 1

        confidence_breakdown = []
        for label, values in confidence_bins.items():
            decisions_in_bin = values['won'] + values['lost']
            confidence_breakdown.append({
                'label': label,
                'total': values['total'],
                'won': values['won'],
                'lost': values['lost'],
                'accuracy': round(values['won'] / decisions_in_bin * 100, 1) if decisions_in_bin else None,
            })

        # Aggregate daily decisions in one query, then fill missing dates in Python.
        trend_rows = decision_snapshots.order_by().annotate(day=TruncDate('created_at')).values('day').annotate(
            total=Count('pk'),
            won=Count('pk', filter=Q(status='WON')),
            lost=Count('pk', filter=Q(status='LOST')),
        )
        trend_by_date = {row['day']: row for row in trend_rows}
        daily_trend = []
        current_date = start_date
        while current_date <= end_date:
            day_row = trend_by_date.get(current_date, {})
            day_total = day_row.get('total', 0)
            day_won = day_row.get('won', 0)
            day_lost = day_row.get('lost', 0)
            day_decisions = day_won + day_lost
            day_accuracy = round((day_won / day_decisions * 100), 1) if day_decisions > 0 else None
            
            daily_trend.append({
                'date': current_date.isoformat(),
                'accuracy': day_accuracy,
                'total': day_total,
                'won': day_won,
                'lost': day_lost
            })
            current_date += timedelta(days=1)

        # Recent snapshots (last 20)
        recent_snapshots = all_snapshots[:20]
        recent_picks_data = []
        for snapshot in recent_snapshots:
            recent_picks_data.append({
                'snapshot_id': snapshot.id,
                'match_id': snapshot.match.id,
                'home_team': snapshot.match.home_team.name,
                'away_team': snapshot.match.away_team.name,
                'league': snapshot.match.league.name,
                'market_key': snapshot.market_key,
                'market_label': snapshot.market_label,
                'option_key': snapshot.option_key,
                'option_label': snapshot.option_label,
                'confidence': snapshot.confidence,
                'status': snapshot.status,
                'created_at': snapshot.created_at.isoformat(),
                'settled_at': snapshot.settled_at.isoformat() if snapshot.settled_at else None,
                'actual_home_score': snapshot.actual_home_score,
                'actual_away_score': snapshot.actual_away_score,
            })

        return Response({
            'summary': {
                'total_picks': total_snapshots,
                'settled_picks': total_settled,
                'decision_picks': decisions,
                'won': won_snapshots,
                'lost': lost_snapshots,
                'push': push_snapshots,
                'void': void_snapshots,
                'accuracy': accuracy,
                'current_streak': current_streak,
                'best_streak': best_streak,
                'date_range': {
                    'start': start_date.isoformat(),
                    'end': end_date.isoformat()
                },
                'filters_applied': {
                    'league': league,
                    'range': range_filter,
                    'min_confidence': min_confidence,
                    'max_confidence': max_confidence
                }
            },
            'market_breakdown': market_breakdown,
            'league_breakdown': league_breakdown,
            'confidence_breakdown': confidence_breakdown,
            'daily_trend': daily_trend,
            'recent_picks': recent_picks_data
        })


class HighConfidenceAnalyticsView(APIView):
    """
    GET /api/predictions/high-confidence-analytics/ — Analytics for High Confidence snapshots.
    These are EXACTLY the picks shown in HighConfidenceCard (home/away win >= 50%).
    Filters by league, date range, and confidence level.
    """
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "high_confidence_analytics"

    def get(self, request):
        from datetime import timedelta
        from .models import HighConfidenceSnapshot

        # Get filter parameters
        league = request.query_params.get("league")  # League name
        range_filter = request.query_params.get("range", "last_30_days")  # last_7_days, last_30_days, last_90_days, custom
        start_date_str = request.query_params.get("start_date")  # YYYY-MM-DD for custom range
        end_date_str = request.query_params.get("end_date")  # YYYY-MM-DD for custom range
        min_confidence = request.query_params.get("min_confidence")  # Minimum confidence percentage
        max_confidence = request.query_params.get("max_confidence")  # Maximum confidence percentage

        # Calculate date range
        today = timezone.localdate()
        start_date = None
        end_date = None

        if range_filter == "last_7_days":
            start_date = today - timedelta(days=6)
            end_date = today
        elif range_filter == "last_30_days":
            start_date = today - timedelta(days=29)
            end_date = today
        elif range_filter == "last_90_days":
            start_date = today - timedelta(days=89)
            end_date = today
        elif range_filter == "custom":
            if not start_date_str or not end_date_str:
                return Response(
                    {"detail": "Custom range needs start_date and end_date."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                start_date = datetime.datetime.strptime(start_date_str, "%Y-%m-%d").date()
                end_date = datetime.datetime.strptime(end_date_str, "%Y-%m-%d").date()
            except ValueError:
                return Response(
                    {"detail": "Invalid date format. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            return Response(
                {"range": "Use last_7_days, last_30_days, last_90_days, or custom."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if start_date > end_date:
            return Response(
                {"detail": "start_date must be on or before end_date."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if end_date > today:
            return Response(
                {"detail": "Analytics cannot include future dates."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if (end_date - start_date).days > 365:
            return Response(
                {"detail": "Analytics date range cannot exceed 366 days."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            min_confidence_value = float(min_confidence) if min_confidence is not None else None
            max_confidence_value = float(max_confidence) if max_confidence is not None else None
        except (TypeError, ValueError):
            return Response(
                {"detail": "Confidence filters must be numbers from 0 to 100."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if any(
            value is not None and (not math.isfinite(value) or value < 0 or value > 100)
            for value in (min_confidence_value, max_confidence_value)
        ):
            return Response(
                {"detail": "Confidence filters must be numbers from 0 to 100."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if (
            min_confidence_value is not None
            and max_confidence_value is not None
            and min_confidence_value > max_confidence_value
        ):
            return Response(
                {"detail": "min_confidence cannot exceed max_confidence."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Build base query - filter for HighConfidenceSnapshot records
        queryset = HighConfidenceSnapshot.objects.filter(
            created_at__date__gte=start_date,
            created_at__date__lte=end_date,
            created_at__lte=F("match__kickoff_at"),
        ).select_related('match', 'match__league', 'match__home_team', 'match__away_team')

        # Apply league filter
        if league:
            queryset = queryset.filter(
                Q(match__league__name__iexact=league)
                | Q(match__league__poisson_key__iexact=league)
                | Q(match__league__code__iexact=league)
            )

        # Apply confidence filters
        if min_confidence_value is not None:
            queryset = queryset.filter(confidence__gte=min_confidence_value)
        if max_confidence_value is not None:
            queryset = queryset.filter(confidence__lte=max_confidence_value)

        # Get all snapshots
        all_snapshots = queryset.order_by('-created_at')
        counts = all_snapshots.aggregate(
            total=Count('pk'),
            settled=Count('pk', filter=Q(status__in=['WON', 'LOST', 'VOID'])),
            won=Count('pk', filter=Q(status='WON')),
            lost=Count('pk', filter=Q(status='LOST')),
            void=Count('pk', filter=Q(status='VOID')),
        )
        total_snapshots = counts['total'] or 0
        total_settled = counts['settled'] or 0
        won_snapshots = counts['won'] or 0
        lost_snapshots = counts['lost'] or 0
        void_snapshots = counts['void'] or 0
        settled_snapshots = all_snapshots.filter(status__in=['WON', 'LOST'])

        decisions = won_snapshots + lost_snapshots
        accuracy = round((won_snapshots / decisions * 100), 1) if decisions > 0 else None

        # Streaks follow kickoff order; current streak is the final run,
        # separate from the best run inside this date window.
        current_streak = 0
        best_streak = 0
        streak = 0
        for snapshot in settled_snapshots.order_by('match__kickoff_at', 'pk').iterator(chunk_size=500):
            if snapshot.status == 'WON':
                streak += 1
            elif snapshot.status == 'LOST':
                streak = 0
            current_streak = streak
            best_streak = max(best_streak, streak)

        # League breakdown
        league_breakdown = []
        league_stats = settled_snapshots.order_by().values('match__league__name').annotate(
            total=Count('pk'),
            won=Count('pk', filter=Q(status='WON')),
            lost=Count('pk', filter=Q(status='LOST')),
        )
        for stats in league_stats:
            league_decisions = stats['won'] + stats['lost']
            league_accuracy = round((stats['won'] / league_decisions * 100), 1) if league_decisions > 0 else 0.0
            league_breakdown.append({
                'league': stats['match__league__name'],
                'total': stats['total'],
                'won': stats['won'],
                'lost': stats['lost'],
                'accuracy': league_accuracy
            })

        # Sort by accuracy
        league_breakdown.sort(key=lambda x: x['accuracy'], reverse=True)

        # Confidence ranges breakdown
        confidence_bins = {
            '80%+': {'total': 0, 'won': 0, 'lost': 0},
            '70-79%': {'total': 0, 'won': 0, 'lost': 0},
            '60-69%': {'total': 0, 'won': 0, 'lost': 0},
            '50-59%': {'total': 0, 'won': 0, 'lost': 0},
        }
        for confidence, result in settled_snapshots.values_list('confidence', 'status').iterator(chunk_size=500):
            if confidence >= 80:
                label = '80%+'
            elif confidence >= 70:
                label = '70-79%'
            elif confidence >= 60:
                label = '60-69%'
            else:
                label = '50-59%'
            confidence_bins[label]['total'] += 1
            confidence_bins[label]['won' if result == 'WON' else 'lost'] += 1

        confidence_breakdown = []
        for label, values in confidence_bins.items():
            decisions_in_bin = values['won'] + values['lost']
            confidence_breakdown.append({
                'label': label,
                'total': values['total'],
                'won': values['won'],
                'lost': values['lost'],
                'accuracy': round(values['won'] / decisions_in_bin * 100, 1) if decisions_in_bin else None,
            })

        # Daily decisions are aggregated in one query, then missing dates are filled in Python.
        trend_rows = settled_snapshots.order_by().annotate(day=TruncDate('created_at')).values('day').annotate(
            total=Count('pk'),
            won=Count('pk', filter=Q(status='WON')),
            lost=Count('pk', filter=Q(status='LOST')),
        )
        trend_by_date = {row['day']: row for row in trend_rows}
        daily_trend = []
        current_date = start_date
        while current_date <= end_date:
            day_row = trend_by_date.get(current_date, {})
            day_total = day_row.get('total', 0)
            day_won = day_row.get('won', 0)
            day_lost = day_row.get('lost', 0)
            day_decisions = day_won + day_lost
            day_accuracy = round((day_won / day_decisions * 100), 1) if day_decisions > 0 else None

            daily_trend.append({
                'date': current_date.isoformat(),
                'accuracy': day_accuracy,
                'total': day_total,
                'won': day_won,
                'lost': day_lost
            })
            current_date += timedelta(days=1)

        # Recent snapshots (last 20)
        recent_snapshots = all_snapshots[:20]
        recent_picks_data = []
        for snapshot in recent_snapshots:
            recent_picks_data.append({
                'snapshot_id': snapshot.id,
                'match_id': snapshot.match.id,
                'home_team': snapshot.match.home_team.name,
                'away_team': snapshot.match.away_team.name,
                'league': snapshot.match.league.name,
                'winner': snapshot.winner,
                'confidence': snapshot.confidence,
                'status': snapshot.status,
                'created_at': snapshot.created_at.isoformat(),
                'settled_at': snapshot.settled_at.isoformat() if snapshot.settled_at else None,
                'actual_home_score': snapshot.actual_home_score,
                'actual_away_score': snapshot.actual_away_score,
            })

        return Response({
            'summary': {
                'total_picks': total_snapshots,
                'settled_picks': total_settled,
                'decision_picks': decisions,
                'won': won_snapshots,
                'lost': lost_snapshots,
                'void': void_snapshots,
                'accuracy': accuracy,
                'current_streak': current_streak,
                'best_streak': best_streak,
                'date_range': {
                    'start': start_date.isoformat(),
                    'end': end_date.isoformat()
                },
                'filters_applied': {
                    'league': league,
                    'range': range_filter,
                    'min_confidence': min_confidence,
                    'max_confidence': max_confidence
                }
            },
            'league_breakdown': league_breakdown,
            'confidence_breakdown': confidence_breakdown,
            'daily_trend': daily_trend,
            'recent_picks': recent_picks_data
        })
