"""
Metrics, market comparison and value-bet ROI backtest.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from fd_data import devig

EPS = 1e-12


def attach(pred: pd.DataFrame, df: pd.DataFrame) -> pd.DataFrame:
    d = pred.merge(df, on="match_id", how="left")
    d["res"] = np.select([d.hg > d.ag, d.hg == d.ag], [0, 1], 2)
    d["is_over"] = ((d.hg + d.ag) >= 3).astype(int)
    d["is_btts"] = ((d.hg > 0) & (d.ag > 0)).astype(int)
    # market fair probabilities
    for pre, cols in [("m_close", ["c_h", "c_d", "c_a"]), ("m_early", ["o_h", "o_d", "o_a"])]:
        ok = d[cols].notna().all(axis=1)
        P = np.full((len(d), 3), np.nan)
        P[ok.to_numpy()] = devig(d.loc[ok, cols].to_numpy(float))
        d[[f"{pre}_h", f"{pre}_d", f"{pre}_a"]] = P
    for pre, cols in [("m_close", ["c_over", "c_under"]), ("m_early", ["o_over", "o_under"])]:
        ok = d[cols].notna().all(axis=1)
        P = np.full((len(d), 2), np.nan)
        P[ok.to_numpy()] = devig(d.loc[ok, cols].to_numpy(float))
        d[f"{pre}_over"] = P[:, 0]
    return d


def ll_1x2(P, res):
    P = np.clip(P, EPS, 1)
    return -np.mean(np.log(P[np.arange(len(res)), res]))


def ll_bin(p, y):
    p = np.clip(p, EPS, 1 - EPS)
    return -np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))


def pool_1x2(Pm, Pk, b):
    """Logarithmic pooling: model weight b, market weight 1-b."""
    L = b * np.log(np.clip(Pm, EPS, 1)) + (1 - b) * np.log(np.clip(Pk, EPS, 1))
    E = np.exp(L - L.max(axis=1, keepdims=True))
    return E / E.sum(axis=1, keepdims=True)


def pool_bin(pm, pk, b):
    return pool_1x2(np.c_[pm, 1 - pm], np.c_[pk, 1 - pk], b)[:, 0]


def score(d: pd.DataFrame) -> dict:
    """Log loss / accuracy for model and both market lines on the same rows."""
    out = {}
    m = d[["m_close_h", "m_early_h"]].notna().all(axis=1)
    x = d[m]
    res = x["res"].to_numpy()
    Pm = x[["p_h", "p_d", "p_a"]].to_numpy()
    out["n_1x2"] = len(x)
    out["ll_1x2_model"] = ll_1x2(Pm, res)
    out["ll_1x2_early_mkt"] = ll_1x2(x[["m_early_h", "m_early_d", "m_early_a"]].to_numpy(), res)
    out["ll_1x2_close_mkt"] = ll_1x2(x[["m_close_h", "m_close_d", "m_close_a"]].to_numpy(), res)
    out["acc_1x2_model"] = float(np.mean(Pm.argmax(1) == res))
    out["acc_1x2_close_mkt"] = float(np.mean(x[["m_close_h", "m_close_d", "m_close_a"]].to_numpy().argmax(1) == res))
    m2 = d[["m_close_over", "m_early_over"]].notna().all(axis=1)
    y = d[m2]
    out["n_ou"] = len(y)
    if len(y):
        out["ll_ou_model"] = ll_bin(y["p_over"].to_numpy(), y["is_over"].to_numpy())
        out["ll_ou_early_mkt"] = ll_bin(y["m_early_over"].to_numpy(), y["is_over"].to_numpy())
        out["ll_ou_close_mkt"] = ll_bin(y["m_close_over"].to_numpy(), y["is_over"].to_numpy())
    out["ll_btts_model"] = ll_bin(d["p_btts"].to_numpy(), d["is_btts"].to_numpy())
    base = d["is_btts"].mean()
    out["ll_btts_baserate"] = ll_bin(np.full(len(d), base), d["is_btts"].to_numpy())
    return out


# ----------------------------------------------------------------------------
# Betting
# ----------------------------------------------------------------------------

def bets_table(d: pd.DataFrame, b_1x2: float, b_ou: float) -> pd.DataFrame:
    """
    One row per (match, selection) with:
      p      = probability used for the decision (pooled with EARLY market only,
               which is known at bet time; closing line is never used to decide)
      price  = early market-average odds (what you can get)
      close_fair = de-vigged closing probability (for CLV)
    """
    rows = []
    ok = d[["o_h", "o_d", "o_a", "m_early_h"]].notna().all(axis=1)
    x = d[ok]
    Pm = x[["p_h", "p_d", "p_a"]].to_numpy()
    Pe = x[["m_early_h", "m_early_d", "m_early_a"]].to_numpy()
    Pp = pool_1x2(Pm, Pe, b_1x2)
    price = x[["o_h", "o_d", "o_a"]].to_numpy()
    Pc = x[["m_close_h", "m_close_d", "m_close_a"]].to_numpy()
    res = x["res"].to_numpy()
    for j, sel in enumerate(["H", "D", "A"]):
        rows.append(pd.DataFrame({
            "match_id": x["match_id"].to_numpy(), "date": x["date"].to_numpy(),
            "league": x["league"].to_numpy(), "market": "1X2", "sel": sel,
            "p_model": Pm[:, j], "p": Pp[:, j], "price": price[:, j],
            "close_fair": Pc[:, j], "win": (res == j).astype(int),
        }))
    ok = d[["o_over", "o_under", "m_early_over"]].notna().all(axis=1)
    y = d[ok]
    pm = y["p_over"].to_numpy()
    pp = pool_bin(pm, y["m_early_over"].to_numpy(), b_ou)
    for sel, pr, pmod, col, cf, win in [
        ("Over", pp, pm, "o_over", y["m_close_over"].to_numpy(), y["is_over"].to_numpy()),
        ("Under", 1 - pp, 1 - pm, "o_under", 1 - y["m_close_over"].to_numpy(), 1 - y["is_over"].to_numpy()),
    ]:
        rows.append(pd.DataFrame({
            "match_id": y["match_id"].to_numpy(), "date": y["date"].to_numpy(),
            "league": y["league"].to_numpy(), "market": "OU2.5", "sel": sel,
            "p_model": pmod, "p": pr, "price": y[col].to_numpy(),
            "close_fair": cf, "win": win,
        }))
    t = pd.concat(rows, ignore_index=True)
    t["edge"] = t["p"] * t["price"] - 1
    t["profit"] = np.where(t["win"] == 1, t["price"] - 1, -1.0)
    # CLV: how much better our price is than the fair closing price
    t["clv"] = t["price"] * t["close_fair"] - 1
    return t


def roi_summary(t: pd.DataFrame, thresholds=(0.0, 0.02, 0.05, 0.08, 0.12),
                max_price=6.0, n_boot=2000, seed=0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    out = []
    for mkt in ["1X2", "OU2.5", "ALL"]:
        base = t if mkt == "ALL" else t[t.market == mkt]
        for th in thresholds:
            b = base[(base.edge > th) & (base.price <= max_price)]
            # at most one bet per match+market: take the largest edge
            b = b.sort_values("edge", ascending=False).drop_duplicates(["match_id", "market"])
            n = len(b)
            if n == 0:
                out.append(dict(market=mkt, edge_gt=th, bets=0))
                continue
            pr = b["profit"].to_numpy()
            boots = rng.choice(pr, size=(n_boot, n), replace=True).mean(axis=1)
            out.append(dict(
                market=mkt, edge_gt=th, bets=n, hit=b["win"].mean(),
                avg_price=b["price"].mean(), roi=pr.mean(),
                roi_ci_lo=np.percentile(boots, 2.5), roi_ci_hi=np.percentile(boots, 97.5),
                mean_clv=b["clv"].mean(), pct_pos_clv=(b["clv"] > 0).mean(),
            ))
    return pd.DataFrame(out)
