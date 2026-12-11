"""
Free pre-match market odds from football-data.co.uk (no API key).

Source : https://www.football-data.co.uk/fixtures.csv
         Upcoming fixtures for the major European leagues with the average
         price across many bookmakers (AvgH/AvgD/AvgA, Avg>2.5/Avg<2.5).
         Updated by the publisher roughly twice a week (Tue/Fri).

Stored : OddsBookmaker rows with bookmaker_name == FREE_ODDS_PROVIDER.
Used by: get_market_probabilities() -> poisson_model.predict_fixture(
             market_probabilities=...)

Only rows written by this module are trusted for predictions. If a match has
no such row the prediction falls back to the Poisson model; odds are never
invented.
"""
from __future__ import annotations

import csv
import difflib
import io
import logging
import unicodedata
from datetime import datetime, timedelta
from decimal import Decimal, InvalidOperation
from typing import Dict, Iterable, List, Optional, Tuple

import requests
from django.db import transaction
from django.utils import timezone

from .free_odds_team_names import FDCOUK_TEAM_NAMES
from .models import League, Match, OddsBookmaker, OddsUpdate

logger = logging.getLogger(__name__)

FREE_ODDS_URL = "https://www.football-data.co.uk/fixtures.csv"
FREE_ODDS_PROVIDER = "Market Average (football-data.co.uk)"
REQUEST_TIMEOUT = 30

# football-data.co.uk division -> League.poisson_key
DIVISION_TO_LEAGUE = {
    "E0": "EPL",
    "E1": "Championship",
    "SP1": "LaLiga",
    "D1": "Bundesliga",
    "I1": "Serie A",
    "F1": "Ligue1",
}

# Odds older than this are not used for predictions.
MAX_ODDS_AGE = timedelta(days=10)

MIN_TEAM_SIMILARITY = 0.5
MIN_SIMILARITY_MARGIN = 0.15

_STOPWORDS = {
    "fc", "cf", "afc", "sc", "ac", "as", "ssc", "club", "de", "del", "la",
    "calcio", "rc", "rcd", "ud", "cd", "sd", "ca", "us", "ss", "sv", "tsg",
    "vfl", "vfb", "bv", "fk", "ogc", "losc", "the", "and",
}


# ----------------------------------------------------------------------
# Parsing
# ----------------------------------------------------------------------

def _price(row: Dict[str, str], *names: str) -> Optional[Decimal]:
    for name in names:
        raw = (row.get(name) or "").strip()
        if not raw:
            continue
        try:
            value = Decimal(raw)
        except InvalidOperation:
            continue
        if value > 1:
            return value.quantize(Decimal("0.01"))
    return None


def _parse_date(raw: str) -> Optional[datetime]:
    for fmt in ("%d/%m/%Y", "%d/%m/%y"):
        try:
            return datetime.strptime(raw.strip(), fmt)
        except (ValueError, AttributeError):
            continue
    return None


def parse_fixtures_csv(text: str) -> List[Dict]:
    """Parse fixtures.csv into rows for supported leagues."""
    rows = []
    reader = csv.DictReader(io.StringIO(text.lstrip("﻿")))
    for row in reader:
        league_key = DIVISION_TO_LEAGUE.get((row.get("Div") or "").strip())
        if not league_key:
            continue
        date = _parse_date(row.get("Date", ""))
        home = (row.get("HomeTeam") or "").strip()
        away = (row.get("AwayTeam") or "").strip()
        if not (date and home and away):
            continue
        h = _price(row, "AvgH", "B365H")
        d = _price(row, "AvgD", "B365D")
        a = _price(row, "AvgA", "B365A")
        over = _price(row, "Avg>2.5", "B365>2.5")
        under = _price(row, "Avg<2.5", "B365<2.5")
        if not (h and d and a):
            continue
        rows.append({
            "league_key": league_key,
            "date": date.date(),
            "home": home,
            "away": away,
            "home_win_odds": h,
            "draw_odds": d,
            "away_win_odds": a,
            "over_odds": over if (over and under) else None,
            "under_odds": under if (over and under) else None,
        })
    return rows


# ----------------------------------------------------------------------
# Team / fixture matching
# ----------------------------------------------------------------------

def _words(name: str) -> List[str]:
    value = unicodedata.normalize("NFKD", str(name)).encode("ascii", "ignore").decode().lower()
    value = "".join(ch if ch.isalnum() else " " for ch in value)
    return [w for w in value.split() if w not in _STOPWORDS and not w.isdigit()]


def team_similarity(a: str, b: str) -> float:
    """Similarity of two team names in [0, 1] (handles 'Man United' vs
    'Manchester United FC', 'Ath Madrid' vs 'Club Atlético de Madrid')."""
    wa, wb = _words(a), _words(b)
    if not wa or not wb:
        return 0.0
    seq = difflib.SequenceMatcher(None, " ".join(wa), " ".join(wb)).ratio()
    hits = sum(
        1 for x in wa
        if any(y.startswith(x[:4]) or x.startswith(y[:4]) for y in wb)
    )
    return max(seq, hits / max(len(wa), len(wb)))


def match_fixture(row: Dict, candidates: Iterable[Match]) -> Optional[Match]:
    """Pick the single candidate whose teams clearly match the CSV row."""
    known = FDCOUK_TEAM_NAMES.get(row["league_key"], {})

    def score(csv_name: str, db_name: str) -> float:
        # Verified name map first (exact), similarity only for unseen teams.
        if csv_name in known:
            return 1.0 if known[csv_name] == db_name else 0.0
        return team_similarity(csv_name, db_name)

    scored: List[Tuple[float, float, Match]] = []
    for match in candidates:
        sh = score(row["home"], match.home_team.name)
        sa = score(row["away"], match.away_team.name)
        scored.append((min(sh, sa), sh + sa, match))
    scored = [s for s in scored if s[0] >= MIN_TEAM_SIMILARITY]
    if not scored:
        return None
    scored.sort(key=lambda s: s[1], reverse=True)
    if len(scored) > 1 and scored[0][1] - scored[1][1] < MIN_SIMILARITY_MARGIN:
        return None
    return scored[0][2]


# ----------------------------------------------------------------------
# Sync
# ----------------------------------------------------------------------

def _save(match: Match, market_type: str, values: Dict) -> bool:
    with transaction.atomic():
        existing = OddsBookmaker.objects.filter(
            match=match, bookmaker_name=FREE_ODDS_PROVIDER, market_type=market_type,
        ).first()
        if existing is not None:
            changed = any(getattr(existing, k) != v for k, v in values.items())
            if changed:
                OddsUpdate.objects.create(
                    bookmaker_odds=existing,
                    home_win_odds=existing.home_win_odds,
                    draw_odds=existing.draw_odds,
                    away_win_odds=existing.away_win_odds,
                    over_odds=existing.over_odds,
                    under_odds=existing.under_odds,
                )
            for k, v in values.items():
                setattr(existing, k, v)
            existing.is_live = False
            existing.save()  # refreshes last_updated
            return False
        OddsBookmaker.objects.create(
            match=match, bookmaker_name=FREE_ODDS_PROVIDER,
            market_type=market_type, is_live=False, **values,
        )
        return True


def _invalidate_odds_caches() -> None:
    """New prices must show on /live-odds and match pages immediately."""
    from django.core.cache import cache

    for pattern in ("odds_list_*", "match_odds_*", "bookmakers_list"):
        try:
            cache.delete_pattern(pattern)
        except AttributeError:  # non-redis cache backend (tests)
            cache.clear()
            return


def sync_free_odds(csv_text: Optional[str] = None) -> Dict:
    """
    Download fixtures.csv (unless csv_text is given), match each row to an
    upcoming Match and store the average prices. Returns a summary.
    """
    if csv_text is None:
        response = requests.get(
            FREE_ODDS_URL, timeout=REQUEST_TIMEOUT,
            headers={"User-Agent": "Mozilla/5.0 (BASHIRI odds sync)"},
        )
        response.raise_for_status()
        csv_text = response.content.decode("utf-8-sig", errors="replace")

    rows = parse_fixtures_csv(csv_text)
    leagues = {lg.poisson_key: lg for lg in League.objects.filter(poisson_key__in=DIVISION_TO_LEAGUE.values())}
    summary = {"rows": len(rows), "matched": 0, "created": 0, "updated": 0, "unmatched": []}

    for row in rows:
        league = leagues.get(row["league_key"])
        if league is None:
            summary["unmatched"].append(f"{row['league_key']}: league not in DB")
            continue
        start = timezone.make_aware(datetime.combine(row["date"] - timedelta(days=1), datetime.min.time()))
        end = start + timedelta(days=3)
        candidates = list(
            Match.objects.filter(league=league, kickoff_at__gte=start, kickoff_at__lt=end)
            .exclude(status__in=["FINISHED", "LIVE", "CANCELLED"])
            .select_related("home_team", "away_team")
        )
        match = match_fixture(row, candidates)
        if match is None:
            summary["unmatched"].append(f"{row['league_key']} {row['date']} {row['home']} v {row['away']}")
            continue
        summary["matched"] += 1
        created = _save(match, "1X2", {
            "home_win_odds": row["home_win_odds"],
            "draw_odds": row["draw_odds"],
            "away_win_odds": row["away_win_odds"],
        })
        summary["created" if created else "updated"] += 1
        if row["over_odds"] and row["under_odds"]:
            _save(match, "OVER_UNDER_2_5", {
                "over_odds": row["over_odds"], "under_odds": row["under_odds"],
            })

    if summary["matched"]:
        _invalidate_odds_caches()

    logger.info(
        "Free odds sync: %s rows, %s matched, %s unmatched",
        summary["rows"], summary["matched"], len(summary["unmatched"]),
    )
    return summary


# ----------------------------------------------------------------------
# Read for predictions
# ----------------------------------------------------------------------

def _devig(prices: List[Decimal]) -> List[float]:
    inv = [1.0 / float(p) for p in prices]
    total = sum(inv)
    return [x / total for x in inv]


def get_market_probabilities(match: Match) -> Optional[Dict]:
    """
    De-vigged market probabilities for `match` from FREE_ODDS_PROVIDER only,
    or None when no fresh, complete prices exist.
    """
    rows = {
        o.market_type: o
        for o in OddsBookmaker.objects.filter(
            match=match, bookmaker_name=FREE_ODDS_PROVIDER, is_live=False,
            market_type__in=["1X2", "OVER_UNDER_2_5"],
        )
    }
    one_x_two = rows.get("1X2")
    if one_x_two is None or not all(
        (one_x_two.home_win_odds, one_x_two.draw_odds, one_x_two.away_win_odds)
    ):
        return None
    reference = min(timezone.now(), match.kickoff_at)
    if reference - one_x_two.last_updated > MAX_ODDS_AGE:
        return None

    p_home, p_draw, p_away = _devig(
        [one_x_two.home_win_odds, one_x_two.draw_odds, one_x_two.away_win_odds]
    )
    result = {
        "home": p_home, "draw": p_draw, "away": p_away, "over_2_5": None,
        "provider": FREE_ODDS_PROVIDER,
        "updated_at": one_x_two.last_updated.isoformat(),
    }
    ou = rows.get("OVER_UNDER_2_5")
    if ou is not None and ou.over_odds and ou.under_odds:
        result["over_2_5"] = _devig([ou.over_odds, ou.under_odds])[0]
    return result
