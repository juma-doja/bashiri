# ============================================================================
# CELL 14B — FOOTBALL-DATA.CO.UK ENRICHMENT (SHOTS ON TARGET + ODDS)
# BASHIRI ML v3
#
# * Free source, no API key. Existing API-key configuration is untouched.
# * Raw CSVs: {archive_base}/01_raw_archive/football_data_co_uk/<YYYYMMDD>/
#   (dated folder; files are never overwritten).
# * master_matches.csv is NOT modified. Enrichment is a separate table keyed by
#   match_id: {archive_base}/03_features/fdcouk_enrichment.csv
# * Fixtures are matched by competition + kickoff date (±1 day) + exact score,
#   then a team-name map is learned by majority vote and re-applied strictly.
# ============================================================================

import difflib
import glob
import unicodedata
import urllib.request
from collections import Counter, defaultdict

print("\n" + "=" * 80)
print("BASHIRI ML v3 — CELL 14B: FOOTBALL-DATA.CO.UK ENRICHMENT")
print("=" * 80)

# 1.0 = v2 behaviour (pure goals). 0.5 selected on 2019–2022 validation.
SOT_GOAL_WEIGHT = float(globals().get("SOT_GOAL_WEIGHT", 0.5))
SOT_MIN_COVERAGE = 0.5
if not 0.0 < SOT_GOAL_WEIGHT <= 1.0:
    raise ValueError("SOT_GOAL_WEIGHT must be in (0, 1].")

FDCOUK_DIVISIONS = {
    "E0": "EPL", "E1": "Championship", "SP1": "LaLiga",
    "D1": "Bundesliga", "I1": "Serie A", "F1": "Ligue1",
}
FDCOUK_BRAZIL_COMPETITION = "Campeonato Brasileiro Série A"
FDCOUK_RAW_ROOT = f"{archive_base}/01_raw_archive/football_data_co_uk"
FDCOUK_ENRICHMENT_PATH = f"{archive_base}/03_features/fdcouk_enrichment.csv"
os.makedirs(FDCOUK_RAW_ROOT, exist_ok=True)
os.makedirs(f"{archive_base}/03_features", exist_ok=True)

_fd_master = master_df[[
    "match_id", "date", "competition", "home_team", "away_team", "home_goals", "away_goals"
]].copy()
_fd_master["date"] = pd.to_datetime(_fd_master["date"], utc=True, errors="raise")

# ----------------------------------------------------------------------------
# 1. DOWNLOAD (dated, immutable)
# ----------------------------------------------------------------------------
_first_year = int(_fd_master["date"].min().year) - 1
_last_year = int(_fd_master["date"].max().year)
FDCOUK_SEASONS = [f"{y % 100:02d}{(y + 1) % 100:02d}" for y in range(_first_year, _last_year + 1)]
FDCOUK_RAW_DIR = f"{FDCOUK_RAW_ROOT}/{datetime.now(timezone.utc).strftime('%Y%m%d')}"
os.makedirs(FDCOUK_RAW_DIR, exist_ok=True)

_fd_jobs = [
    (f"https://www.football-data.co.uk/mmz4281/{s}/{code}.csv", f"{code}_{s}.csv")
    for s in FDCOUK_SEASONS for code in FDCOUK_DIVISIONS
]
_fd_jobs.append(("https://www.football-data.co.uk/new/BRA.csv", "BRA.csv"))
_fd_skipped = []
for _url, _name in _fd_jobs:
    _path = os.path.join(FDCOUK_RAW_DIR, _name)
    if os.path.exists(_path) and os.path.getsize(_path) > 0:
        continue
    try:
        _req = urllib.request.Request(_url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(_req, timeout=60) as _resp:
            _payload = _resp.read()
        if not _payload:
            raise ValueError("empty response")
        with open(_path + ".part", "wb") as _fh:
            _fh.write(_payload)
        os.replace(_path + ".part", _path)
    except Exception as _exc:
        _fd_skipped.append(f"{_name} ({type(_exc).__name__})")
print(f"📁 Raw dir: {FDCOUK_RAW_DIR}")
print(f"   Seasons: {FDCOUK_SEASONS}")
print(f"   Files available: {len(glob.glob(FDCOUK_RAW_DIR + '/*.csv'))}")
if _fd_skipped:
    print(f"   ℹ️ Skipped (bado haijatoka / haipo): {_fd_skipped}")

# ----------------------------------------------------------------------------
# 2. LOAD
# ----------------------------------------------------------------------------
_FD_EARLY_1X2 = [("AvgH", "AvgD", "AvgA"), ("BbAvH", "BbAvD", "BbAvA"), ("B365H", "B365D", "B365A")]
_FD_CLOSE_1X2 = [("PSCH", "PSCD", "PSCA"), ("AvgCH", "AvgCD", "AvgCA"), ("B365CH", "B365CD", "B365CA")]
_FD_EARLY_OU = [("Avg>2.5", "Avg<2.5"), ("BbAv>2.5", "BbAv<2.5"), ("B365>2.5", "B365<2.5")]
_FD_CLOSE_OU = [("PC>2.5", "PC<2.5"), ("AvgC>2.5", "AvgC<2.5"), ("B365C>2.5", "B365C<2.5")]


def _fd_pick(raw, options, names):
    out = pd.DataFrame(np.nan, index=raw.index, columns=names)
    for opt in options:
        if not all(col in raw.columns for col in opt):
            continue
        vals = raw[list(opt)].apply(pd.to_numeric, errors="coerce")
        ok = vals.notna().all(axis=1) & (vals > 1.0).all(axis=1) & out.isna().any(axis=1)
        out.loc[ok, names] = vals.loc[ok].to_numpy()
    return out


def _fd_dates(series):
    d1 = pd.to_datetime(series, format="%d/%m/%Y", errors="coerce")
    d2 = pd.to_datetime(series, format="%d/%m/%y", errors="coerce")
    return d1.fillna(d2)


def _fd_load_division(path, competition):
    raw = pd.read_csv(path, encoding="utf-8-sig", on_bad_lines="skip").dropna(how="all")
    if "HomeTeam" not in raw.columns or "FTHG" not in raw.columns:
        return pd.DataFrame()
    raw = raw[raw["HomeTeam"].notna() & raw["FTHG"].notna()].copy()
    out = pd.DataFrame({
        "competition": competition,
        "fd_date": _fd_dates(raw["Date"]),
        "fd_home": raw["HomeTeam"].astype(str).str.strip(),
        "fd_away": raw["AwayTeam"].astype(str).str.strip(),
        "fd_hg": pd.to_numeric(raw["FTHG"], errors="coerce"),
        "fd_ag": pd.to_numeric(raw["FTAG"], errors="coerce"),
        "hst": pd.to_numeric(raw["HST"], errors="coerce") if "HST" in raw.columns else np.nan,
        "ast": pd.to_numeric(raw["AST"], errors="coerce") if "AST" in raw.columns else np.nan,
    }, index=raw.index)
    return pd.concat([
        out,
        _fd_pick(raw, _FD_EARLY_1X2, ["odds_early_h", "odds_early_d", "odds_early_a"]),
        _fd_pick(raw, _FD_CLOSE_1X2, ["odds_close_h", "odds_close_d", "odds_close_a"]),
        _fd_pick(raw, _FD_EARLY_OU, ["odds_early_over_2_5", "odds_early_under_2_5"]),
        _fd_pick(raw, _FD_CLOSE_OU, ["odds_close_over_2_5", "odds_close_under_2_5"]),
    ], axis=1)


def _fd_load_brazil(path):
    raw = pd.read_csv(path, encoding="utf-8-sig", on_bad_lines="skip")
    raw = raw[raw["Home"].notna() & raw["HG"].notna()].copy()
    out = pd.DataFrame({
        "competition": FDCOUK_BRAZIL_COMPETITION,
        "fd_date": _fd_dates(raw["Date"]),
        "fd_home": raw["Home"].astype(str).str.strip(),
        "fd_away": raw["Away"].astype(str).str.strip(),
        "fd_hg": pd.to_numeric(raw["HG"], errors="coerce"),
        "fd_ag": pd.to_numeric(raw["AG"], errors="coerce"),
        "hst": np.nan, "ast": np.nan,
    }, index=raw.index)
    # Brazil file carries closing prices only (no early line, no O/U).
    out = pd.concat([
        out,
        _fd_pick(raw, [("AvgCH", "AvgCD", "AvgCA"), ("B365CH", "B365CD", "B365CA")],
                 ["odds_early_h", "odds_early_d", "odds_early_a"]),
        _fd_pick(raw, _FD_CLOSE_1X2, ["odds_close_h", "odds_close_d", "odds_close_a"]),
    ], axis=1)
    for col in ["odds_early_over_2_5", "odds_early_under_2_5", "odds_close_over_2_5", "odds_close_under_2_5"]:
        out[col] = np.nan
    return out


_fd_frames = []
for _code, _comp in FDCOUK_DIVISIONS.items():
    for _f in sorted(glob.glob(f"{FDCOUK_RAW_DIR}/{_code}_*.csv")):
        _fd_frames.append(_fd_load_division(_f, _comp))
if os.path.exists(f"{FDCOUK_RAW_DIR}/BRA.csv"):
    _fd_frames.append(_fd_load_brazil(f"{FDCOUK_RAW_DIR}/BRA.csv"))
fdcouk_df = pd.concat([f for f in _fd_frames if len(f)], ignore_index=True)
fdcouk_df = fdcouk_df.dropna(subset=["fd_date", "fd_hg", "fd_ag"])
fdcouk_df = fdcouk_df[fdcouk_df["fd_date"] >= _fd_master["date"].min().tz_localize(None) - pd.Timedelta(days=3)]
fdcouk_df = fdcouk_df.drop_duplicates(["competition", "fd_date", "fd_home", "fd_away"]).reset_index(drop=True)
fdcouk_df["fd_row"] = np.arange(len(fdcouk_df))
print(f"📊 football-data.co.uk rows in master window: {len(fdcouk_df):,}")

# ----------------------------------------------------------------------------
# 3. FIXTURE MATCHING
# ----------------------------------------------------------------------------
_FD_STOP = {"fc", "cf", "afc", "sc", "ac", "as", "ssc", "club", "de", "del", "la", "calcio",
            "rc", "rcd", "ud", "cd", "sd", "ca", "us", "ss", "sv", "tsg", "vfl", "vfb", "bv",
            "fk", "ec", "se", "cr", "ogc", "losc", "stade", "olympique", "ea", "sp", "the", "and"}


def _fd_norm(name):
    s = unicodedata.normalize("NFKD", str(name)).encode("ascii", "ignore").decode().lower()
    s = "".join(ch if ch.isalnum() else " " for ch in s)
    return [t for t in s.split() if t not in _FD_STOP and not t.isdigit()]


def _fd_similarity(a, b):
    ta, tb = _fd_norm(a), _fd_norm(b)
    if not ta or not tb:
        return 0.0
    seq = difflib.SequenceMatcher(None, " ".join(ta), " ".join(tb)).ratio()
    hits = sum(1 for x in ta if any(y.startswith(x[:4]) or x.startswith(y[:4]) for y in tb))
    tok = hits / max(len(ta), len(tb))
    return max(seq, tok)


_fd_master["kick_date"] = _fd_master["date"].dt.tz_convert(None).dt.normalize()
_fd_pairs = []
for _comp, _m in _fd_master.groupby("competition"):
    _b = fdcouk_df[fdcouk_df["competition"] == _comp]
    if _b.empty:
        continue
    _by_key = defaultdict(list)
    for _r in _b.itertuples(index=False):
        for _shift in (-1, 0, 1):
            _by_key[(_r.fd_date + pd.Timedelta(days=_shift), int(_r.fd_hg), int(_r.fd_ag))].append(_r)
    # Pass 1: score + date candidates, best name similarity
    _votes = defaultdict(Counter)
    for _r in _m.itertuples(index=False):
        _cands = _by_key.get((_r.kick_date, int(_r.home_goals), int(_r.away_goals)), [])
        if not _cands:
            continue
        _scored = sorted(
            ((_fd_similarity(_r.home_team, c.fd_home) + _fd_similarity(_r.away_team, c.fd_away), c)
             for c in _cands), key=lambda x: -x[0])
        if len(_scored) > 1 and _scored[0][0] - _scored[1][0] < 0.15:
            continue
        if _scored[0][0] < 0.6:
            continue
        _votes[_r.home_team][_scored[0][1].fd_home] += 1
        _votes[_r.away_team][_scored[0][1].fd_away] += 1
    # Team map: clear majority, minimum support
    _team_map = {}
    for _team, _cnt in _votes.items():
        _best, _n = _cnt.most_common(1)[0]
        if _n >= 3 and _n / sum(_cnt.values()) >= 0.8:
            _team_map[_team] = _best
    _inv = Counter(_team_map.values())
    _team_map = {k: v for k, v in _team_map.items() if _inv[v] == 1}  # one-to-one only
    # Pass 2: strict join with learned map
    _b_idx = defaultdict(list)
    for _r in _b.itertuples(index=False):
        _b_idx[(_r.fd_home, _r.fd_away)].append(_r)
    for _r in _m.itertuples(index=False):
        _h, _a = _team_map.get(_r.home_team), _team_map.get(_r.away_team)
        if _h is None or _a is None:
            continue
        _ok = [c for c in _b_idx.get((_h, _a), [])
               if abs((c.fd_date - _r.kick_date).days) <= 1
               and int(c.fd_hg) == int(_r.home_goals) and int(c.fd_ag) == int(_r.away_goals)]
        if len(_ok) == 1:
            _fd_pairs.append((int(_r.match_id), int(_ok[0].fd_row)))

_pairs = pd.DataFrame(_fd_pairs, columns=["match_id", "fd_row"])
_pairs = _pairs[~_pairs["match_id"].duplicated(keep=False) & ~_pairs["fd_row"].duplicated(keep=False)]
FDCOUK_ENRICHMENT = (
    _pairs.merge(fdcouk_df, on="fd_row", how="left")
    .drop(columns=["fd_row"])
    .set_index("match_id")
    .sort_index()
)

# Hard contracts
_chk = FDCOUK_ENRICHMENT.join(_fd_master.set_index("match_id")[["home_goals", "away_goals", "competition"]],
                              rsuffix="_master")
if not ((_chk["fd_hg"] == _chk["home_goals"]) & (_chk["fd_ag"] == _chk["away_goals"])).all():
    raise RuntimeError("Enrichment contract: matched scores differ.")
if not (_chk["competition"] == _chk["competition_master"]).all():
    raise RuntimeError("Enrichment contract: competition mismatch.")
if not FDCOUK_ENRICHMENT.index.is_unique:
    raise RuntimeError("Enrichment contract: duplicate match_id.")

_sot_ok = FDCOUK_ENRICHMENT["hst"].notna() & FDCOUK_ENRICHMENT["ast"].notna()
SOT_BY_MATCH = {
    int(mid): (float(r.hst), float(r.ast))
    for mid, r in FDCOUK_ENRICHMENT[_sot_ok].iterrows()
}

FDCOUK_ENRICHMENT.reset_index().to_csv(FDCOUK_ENRICHMENT_PATH + ".part", index=False)
os.replace(FDCOUK_ENRICHMENT_PATH + ".part", FDCOUK_ENRICHMENT_PATH)

print("\n📈 Coverage per competition (matched / master):")
_cov = _fd_master.groupby("competition").agg(master=("match_id", "size"))
_cov["matched"] = FDCOUK_ENRICHMENT.groupby("competition").size()
_cov["with_sot"] = FDCOUK_ENRICHMENT[_sot_ok].groupby("competition").size()
_cov["with_early_odds"] = FDCOUK_ENRICHMENT[FDCOUK_ENRICHMENT["odds_early_h"].notna()].groupby("competition").size()
_cov = _cov.fillna(0).astype(int)
_cov["matched_pct"] = (100.0 * _cov["matched"] / _cov["master"]).round(1)
print(_cov.to_string())


def _sot_blended_goal_target(df, goals_long):
    """
    Training target for the canonical GLM:
        y = w·goals + (1−w)·c·SOT,  c = goals/SOT on THESE training rows only.
    Falls back to pure goals when SOT coverage is low (UCL, Brazil) or w = 1.
    goals_long is [home rows..., away rows...] exactly as built in fit_league_model.
    """
    n = len(df)
    goals_long = np.asarray(goals_long, dtype=float)
    if SOT_GOAL_WEIGHT >= 1.0 or not SOT_BY_MATCH or "match_id" not in df.columns:
        return goals_long
    if goals_long.shape[0] != 2 * n:
        raise RuntimeError("SOT target: long-format length mismatch.")
    mids = pd.to_numeric(df["match_id"], errors="raise").astype(int).to_numpy()
    pairs = np.array([SOT_BY_MATCH.get(int(m), (np.nan, np.nan)) for m in mids], dtype=float)
    hst, ast = pairs[:, 0], pairs[:, 1]
    ok = np.isfinite(hst) & np.isfinite(ast)
    if ok.mean() < SOT_MIN_COVERAGE:
        return goals_long
    hg, ag = goals_long[:n], goals_long[n:]
    shots = hst[ok].sum() + ast[ok].sum()
    if shots <= 0:
        return goals_long
    conv = (hg[ok].sum() + ag[ok].sum()) / shots
    w = SOT_GOAL_WEIGHT
    yh = np.where(ok, w * hg + (1.0 - w) * conv * np.nan_to_num(hst), hg)
    ya = np.where(ok, w * ag + (1.0 - w) * conv * np.nan_to_num(ast), ag)
    out = np.concatenate([yh, ya])
    if not np.isfinite(out).all() or (out < 0).any():
        raise RuntimeError("SOT target produced invalid values.")
    return out


print(f"\n⚙️ SOT_GOAL_WEIGHT = {SOT_GOAL_WEIGHT}  (1.0 = v2 goals-only)")
print(f"💾 Enrichment: {FDCOUK_ENRICHMENT_PATH}")
print("🔒 master_matches.csv unchanged | API-key cell unchanged")
print("=" * 80)
print("🔥 CELL 14B PASSED — ENRICHMENT READY")
print("=" * 80)
