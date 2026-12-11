"""
football-data.co.uk loader for BASHIRI research.

Produces one tidy match table with:
  - results (goals), shots / shots on target (where available)
  - EARLY odds  (price a user can actually bet before kickoff)
  - CLOSING odds (sharp market benchmark; Pinnacle preferred)

Column sources are recorded so every number is traceable.
"""
from __future__ import annotations

import glob
import os
from typing import Optional

import numpy as np
import pandas as pd

LEAGUES = {
    "E0": "EPL",
    "E1": "Championship",
    "SP1": "LaLiga",
    "D1": "Bundesliga",
    "I1": "Serie A",
    "F1": "Ligue1",
}

# (preferred, fallback, ...) column names
EARLY_1X2 = [("AvgH", "AvgD", "AvgA"), ("BbAvH", "BbAvD", "BbAvA"), ("B365H", "B365D", "B365A")]
CLOSE_1X2 = [("PSCH", "PSCD", "PSCA"), ("AvgCH", "AvgCD", "AvgCA"), ("B365CH", "B365CD", "B365CA")]
EARLY_OU = [("Avg>2.5", "Avg<2.5"), ("BbAv>2.5", "BbAv<2.5"), ("B365>2.5", "B365<2.5")]
CLOSE_OU = [("PC>2.5", "PC<2.5"), ("AvgC>2.5", "AvgC<2.5"), ("B365C>2.5", "B365C<2.5")]


def _pick(df: pd.DataFrame, options, out_names, src_name):
    """Row-wise first non-null option set."""
    out = pd.DataFrame(np.nan, index=df.index, columns=out_names)
    src = pd.Series(None, index=df.index, dtype=object)
    for opt in options:
        if not all(c in df.columns for c in opt):
            continue
        vals = df[list(opt)].apply(pd.to_numeric, errors="coerce")
        ok = vals.notna().all(axis=1) & (vals > 1.0).all(axis=1) & out.isna().any(axis=1)
        out.loc[ok, out_names] = vals.loc[ok].to_numpy()
        src.loc[ok] = opt[0]
    out[src_name] = src
    return out


def _parse_dates(df):
    d = pd.to_datetime(df["Date"], format="%d/%m/%Y", errors="coerce")
    d2 = pd.to_datetime(df["Date"], format="%d/%m/%y", errors="coerce")
    return d.fillna(d2)


def load_league_file(path: str, league: str) -> pd.DataFrame:
    raw = pd.read_csv(path, encoding="utf-8-sig", on_bad_lines="skip")
    raw = raw.dropna(how="all")
    raw = raw[raw.get("HomeTeam").notna() & raw.get("FTHG").notna()].copy()
    out = pd.DataFrame({
        "league": league,
        "date": _parse_dates(raw),
        "home": raw["HomeTeam"].astype(str).str.strip(),
        "away": raw["AwayTeam"].astype(str).str.strip(),
        "hg": pd.to_numeric(raw["FTHG"], errors="coerce"),
        "ag": pd.to_numeric(raw["FTAG"], errors="coerce"),
        "hs": pd.to_numeric(raw.get("HS"), errors="coerce"),
        "as_": pd.to_numeric(raw.get("AS"), errors="coerce"),
        "hst": pd.to_numeric(raw.get("HST"), errors="coerce"),
        "ast": pd.to_numeric(raw.get("AST"), errors="coerce"),
    }, index=raw.index)
    e = _pick(raw, EARLY_1X2, ["o_h", "o_d", "o_a"], "src_early_1x2")
    c = _pick(raw, CLOSE_1X2, ["c_h", "c_d", "c_a"], "src_close_1x2")
    eo = _pick(raw, EARLY_OU, ["o_over", "o_under"], "src_early_ou")
    co = _pick(raw, CLOSE_OU, ["c_over", "c_under"], "src_close_ou")
    out = pd.concat([out, e, c, eo, co], axis=1)
    return out


def load_brazil(path: str) -> pd.DataFrame:
    raw = pd.read_csv(path, encoding="utf-8-sig", on_bad_lines="skip")
    raw = raw[raw["Home"].notna() & raw["HG"].notna()].copy()
    out = pd.DataFrame({
        "league": "Brasileirao",
        "date": _parse_dates(raw),
        "home": raw["Home"].astype(str).str.strip(),
        "away": raw["Away"].astype(str).str.strip(),
        "hg": pd.to_numeric(raw["HG"], errors="coerce"),
        "ag": pd.to_numeric(raw["AG"], errors="coerce"),
        "hs": np.nan, "as_": np.nan, "hst": np.nan, "ast": np.nan,
    }, index=raw.index)
    # Brazil file only carries closing prices. Bet price = market-average closing
    # (honest: no early line available), benchmark = Pinnacle closing.
    e = _pick(raw, [("AvgCH", "AvgCD", "AvgCA"), ("B365CH", "B365CD", "B365CA")],
              ["o_h", "o_d", "o_a"], "src_early_1x2")
    c = _pick(raw, CLOSE_1X2, ["c_h", "c_d", "c_a"], "src_close_1x2")
    out = pd.concat([out, e, c], axis=1)
    for col in ["o_over", "o_under", "c_over", "c_under"]:
        out[col] = np.nan
    out["src_early_ou"] = None
    out["src_close_ou"] = None
    return out


def load_all(raw_dir: str, include_brazil: bool = True,
             brazil_from: str = "2017-01-01") -> pd.DataFrame:
    frames = []
    for code, name in LEAGUES.items():
        for f in sorted(glob.glob(os.path.join(raw_dir, f"{code}_*.csv"))):
            frames.append(load_league_file(f, name))
    if include_brazil and os.path.exists(os.path.join(raw_dir, "BRA.csv")):
        b = load_brazil(os.path.join(raw_dir, "BRA.csv"))
        frames.append(b[b["date"] >= pd.Timestamp(brazil_from)])
    df = pd.concat(frames, ignore_index=True)
    df = df.dropna(subset=["date", "hg", "ag"])
    df["hg"] = df["hg"].astype(int)
    df["ag"] = df["ag"].astype(int)
    df = df.drop_duplicates(subset=["league", "date", "home", "away"])
    df = df.sort_values(["date", "league", "home"]).reset_index(drop=True)
    df["match_id"] = np.arange(len(df))
    return df


def devig(odds: np.ndarray) -> np.ndarray:
    """Proportional margin removal. odds shape (n, k)."""
    inv = 1.0 / odds
    return inv / inv.sum(axis=1, keepdims=True)


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    df = load_all(os.path.join(here, "data_raw"))
    print(df.groupby("league").agg(
        n=("match_id", "size"), first=("date", "min"), last=("date", "max"),
        sot=("hst", lambda s: s.notna().mean()),
        early=("o_h", lambda s: s.notna().mean()),
        close=("c_h", lambda s: s.notna().mean()),
        ou=("o_over", lambda s: s.notna().mean()),
    ))
    print(df["src_close_1x2"].value_counts(dropna=False))
