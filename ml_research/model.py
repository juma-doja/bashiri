"""
BASHIRI research model: time-decayed ridge Poisson team ratings with
  * optional shots-on-target blended target (xG proxy)
  * newcomer (promoted team) prior
  * Dixon-Coles low-score correction
Walk-forward: refit weekly per league on data strictly before the week.
"""
from __future__ import annotations

from dataclasses import dataclass, asdict

import numpy as np
import pandas as pd
from scipy.optimize import minimize, minimize_scalar
from scipy.stats import poisson

MAX_GOALS = 10


@dataclass(frozen=True)
class Params:
    half_life_days: float = 240.0
    ridge: float = 4.0
    goal_weight: float = 1.0       # 1.0 = goals only; <1 blends in SOT-based target
    newcomer_prior: float = 0.0    # log-rate shift for teams new to the league
    lookback_days: int = 1100
    dixon_coles: bool = True
    min_train: int = 250

    def key(self):
        return tuple(asdict(self).values())


# ----------------------------------------------------------------------------
# Fitting
# ----------------------------------------------------------------------------

def _fit_ratings(hi, ai, yh, ya, w, n_teams, prior_att, prior_def, ridge):
    """Weighted ridge Poisson. Returns mu, home, att[n], dfn[n]."""
    def unpack(x):
        return x[0], x[1], x[2:2 + n_teams], x[2 + n_teams:]

    def f(x):
        mu, h, att, dfn = unpack(x)
        eh = mu + h + att[hi] + dfn[ai]
        ea = mu + att[ai] + dfn[hi]
        lh, la = np.exp(eh), np.exp(ea)
        loss = np.sum(w * (lh - yh * eh)) + np.sum(w * (la - ya * ea))
        da, dd = att - prior_att, dfn - prior_def
        loss += ridge * (np.sum(da * da) + np.sum(dd * dd))
        rh = w * (lh - yh)
        ra = w * (la - ya)
        g = np.empty_like(x)
        g[0] = rh.sum() + ra.sum()
        g[1] = rh.sum()
        g_att = np.bincount(hi, rh, n_teams) + np.bincount(ai, ra, n_teams)
        g_def = np.bincount(ai, rh, n_teams) + np.bincount(hi, ra, n_teams)
        g[2:2 + n_teams] = g_att + 2 * ridge * da
        g[2 + n_teams:] = g_def + 2 * ridge * dd
        return loss, g

    x0 = np.zeros(2 + 2 * n_teams)
    x0[0] = np.log(max(1e-3, (np.average(yh, weights=w) + np.average(ya, weights=w)) / 2))
    x0[1] = 0.25
    x0[2:2 + n_teams] = prior_att
    x0[2 + n_teams:] = prior_def
    res = minimize(f, x0, jac=True, method="L-BFGS-B", options={"maxiter": 500})
    return unpack(res.x)


def _dc_tau(hg, ag, lh, la, rho):
    t = np.ones_like(lh)
    m00 = (hg == 0) & (ag == 0)
    m01 = (hg == 0) & (ag == 1)
    m10 = (hg == 1) & (ag == 0)
    m11 = (hg == 1) & (ag == 1)
    t[m00] = 1 - lh[m00] * la[m00] * rho
    t[m01] = 1 + lh[m01] * rho
    t[m10] = 1 + la[m10] * rho
    t[m11] = 1 - rho
    return t


def _fit_rho(hg, ag, lh, la, w):
    def nll(rho):
        t = _dc_tau(hg, ag, lh, la, rho)
        if np.any(t <= 0):
            return 1e18
        return -np.sum(w * np.log(t))
    r = minimize_scalar(nll, bounds=(-0.25, 0.15), method="bounded")
    return float(r.x)


@dataclass
class FittedLeague:
    teams: dict
    mu: float
    home: float
    att: np.ndarray
    dfn: np.ndarray
    rho: float
    newcomer_att: float
    newcomer_def: float

    def rates(self, home, away):
        def ix(t):
            return self.teams.get(t)
        ah = self.att[ix(home)] if ix(home) is not None else self.newcomer_att
        dh = self.dfn[ix(home)] if ix(home) is not None else self.newcomer_def
        aa = self.att[ix(away)] if ix(away) is not None else self.newcomer_att
        da = self.dfn[ix(away)] if ix(away) is not None else self.newcomer_def
        lh = np.exp(self.mu + self.home + ah + da)
        la = np.exp(self.mu + aa + dh)
        return lh, la


def fit_league(train: pd.DataFrame, fit_date: pd.Timestamp, p: Params) -> FittedLeague:
    tr = train[train["date"] >= fit_date - pd.Timedelta(days=p.lookback_days)]
    teams = sorted(set(tr["home"]) | set(tr["away"]))
    idx = {t: i for i, t in enumerate(teams)}
    hi = tr["home"].map(idx).to_numpy()
    ai = tr["away"].map(idx).to_numpy()
    age = (fit_date - tr["date"]).dt.days.to_numpy().astype(float)
    w = np.exp(-np.log(2) * age / p.half_life_days)

    hg = tr["hg"].to_numpy(float)
    ag = tr["ag"].to_numpy(float)
    yh, ya = hg.copy(), ag.copy()
    if p.goal_weight < 1.0:
        sot_ok = tr["hst"].notna().to_numpy() & tr["ast"].notna().to_numpy()
        if sot_ok.mean() > 0.9:
            hst = tr["hst"].to_numpy(float)
            ast = tr["ast"].to_numpy(float)
            conv = (hg[sot_ok].sum() + ag[sot_ok].sum()) / max(1.0, hst[sot_ok].sum() + ast[sot_ok].sum())
            gw = p.goal_weight
            yh = np.where(sot_ok, gw * hg + (1 - gw) * conv * np.nan_to_num(hst), hg)
            ya = np.where(sot_ok, gw * ag + (1 - gw) * conv * np.nan_to_num(ast), ag)

    # newcomer = no match in this league older than ~300 days before fit date
    first_seen = pd.concat([
        train[["home", "date"]].rename(columns={"home": "team"}),
        train[["away", "date"]].rename(columns={"away": "team"}),
    ]).groupby("team")["date"].min()
    prior_att = np.zeros(len(teams))
    prior_def = np.zeros(len(teams))
    data_start = train["date"].min()
    for t, i in idx.items():
        fs = first_seen.get(t, fit_date)
        is_new = (fs > fit_date - pd.Timedelta(days=300)) and (fs > data_start + pd.Timedelta(days=200))
        if is_new:
            prior_att[i] = -p.newcomer_prior
            prior_def[i] = +p.newcomer_prior

    mu, home, att, dfn = _fit_ratings(hi, ai, yh, ya, w, len(teams), prior_att, prior_def, p.ridge)
    lh = np.exp(mu + home + att[hi] + dfn[ai])
    la = np.exp(mu + att[ai] + dfn[hi])
    rho = _fit_rho(tr["hg"].to_numpy(), tr["ag"].to_numpy(), lh, la, w) if p.dixon_coles else 0.0
    return FittedLeague(idx, float(mu), float(home), att, dfn, rho,
                        -p.newcomer_prior, p.newcomer_prior)


# ----------------------------------------------------------------------------
# Markets from rates
# ----------------------------------------------------------------------------

_G = np.arange(MAX_GOALS + 1)


def score_matrix(lh, la, rho):
    m = np.outer(poisson.pmf(_G, lh), poisson.pmf(_G, la))
    if rho:
        m[0, 0] *= 1 - lh * la * rho
        m[0, 1] *= 1 + lh * rho
        m[1, 0] *= 1 + la * rho
        m[1, 1] *= 1 - rho
    return m / m.sum()


_TOT = _G[:, None] + _G[None, :]


def markets(lh, la, rho):
    m = score_matrix(lh, la, rho)
    ph = np.tril(m, -1).sum()
    pa = np.triu(m, 1).sum()
    pd_ = np.trace(m)
    over = m[_TOT >= 3].sum()
    btts = m[1:, 1:].sum()
    return ph, pd_, pa, over, btts


# ----------------------------------------------------------------------------
# Walk-forward
# ----------------------------------------------------------------------------

def walk_forward(df: pd.DataFrame, p: Params, start: str, end: str | None = None) -> pd.DataFrame:
    """Predict every match in [start, end) using only earlier matches."""
    start = pd.Timestamp(start)
    end = pd.Timestamp(end) if end else df["date"].max() + pd.Timedelta(days=1)
    out = []
    for league, ldf in df.groupby("league"):
        ldf = ldf.sort_values("date")
        test = ldf[(ldf["date"] >= start) & (ldf["date"] < end)]
        if test.empty:
            continue
        weeks = test["date"].dt.to_period("W-SUN").dt.start_time
        for wk, chunk in test.groupby(weeks):
            fit_date = pd.Timestamp(wk)
            train = ldf[ldf["date"] < fit_date]
            if len(train) < p.min_train:
                continue
            model = fit_league(train, fit_date, p)
            for r in chunk.itertuples():
                lh, la = model.rates(r.home, r.away)
                ph, pdr, pa, over, btts = markets(lh, la, model.rho)
                out.append((r.match_id, lh, la, ph, pdr, pa, over, btts, model.rho,
                            r.home not in model.teams or r.away not in model.teams))
    cols = ["match_id", "xg_h", "xg_a", "p_h", "p_d", "p_a", "p_over", "p_btts", "rho", "cold_start"]
    return pd.DataFrame(out, columns=cols)
