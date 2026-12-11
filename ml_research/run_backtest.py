"""
Step 2: one-shot evaluation on the held-out TEST window with the parameters
chosen in run_tuning.py. Nothing here is tuned on the test data.
"""
import json
import os

import numpy as np
import pandas as pd

import fd_data as F
import model as M
import evaluate as E

HERE = os.path.dirname(os.path.abspath(__file__))
TEST_START = "2022-07-01"
RES = os.path.join(HERE, "results")

with open(os.path.join(RES, "tuning.json")) as f:
    tun = json.load(f)

df = F.load_all(os.path.join(HERE, "data_raw"))
best = M.Params(**tun["best_params"])
base = M.Params(**tun["baseline_params"])
b1, bo = tun["pool_weight_1x2"], tun["pool_weight_ou"]

pred_best = M.walk_forward(df, best, TEST_START)
pred_base = M.walk_forward(df, base, TEST_START)
d_best = E.attach(pred_best, df)
d_base = E.attach(pred_base, df)
d_best.to_csv(os.path.join(RES, "test_predictions.csv"), index=False)

# ---------------- scoring ----------------
summary = {"test_start": TEST_START, "n_matches": int(len(d_best)),
           "improved_model": E.score(d_best), "goals_only_baseline": E.score(d_base)}

# pooled (model + early market) probabilities, decided with validation weights
m = d_best["m_early_h"].notna()
x = d_best[m]
Pp = E.pool_1x2(x[["p_h", "p_d", "p_a"]].to_numpy(), x[["m_early_h", "m_early_d", "m_early_a"]].to_numpy(), b1)
summary["pooled_ll_1x2"] = E.ll_1x2(Pp, x["res"].to_numpy())
summary["pool_weight_1x2"] = b1
summary["pool_weight_ou"] = bo

per_league = []
for lg, g in d_best.groupby("league"):
    s = E.score(g)
    s["league"] = lg
    per_league.append(s)
per_league = pd.DataFrame(per_league).set_index("league")

# ---------------- betting ----------------
results = {}
for label, b1_, bo_ in [("model_only", 1.0, 1.0), ("pooled", b1, bo)]:
    t = E.bets_table(d_best, b1_, bo_)
    roi = E.roi_summary(t)
    roi.insert(0, "strategy", label)
    results[label] = roi
    t.to_csv(os.path.join(RES, f"bets_{label}.csv"), index=False)
roi_all = pd.concat(results.values(), ignore_index=True)

# per-league ROI for the pooled strategy at 5% edge
t = E.bets_table(d_best, b1, bo)
lg_roi = []
for lg, g in t.groupby("league"):
    r = E.roi_summary(g, thresholds=(0.05,), n_boot=500)
    r = r[r.market == "ALL"].assign(league=lg)
    lg_roi.append(r)
lg_roi = pd.concat(lg_roi, ignore_index=True)

# per-season stability (pooled, ALL markets, edge > 5%)
t["season"] = pd.to_datetime(t["date"]).apply(lambda d: f"{d.year}/{d.year+1}" if d.month >= 7 else f"{d.year-1}/{d.year}")
yr = []
for s, g in t.groupby("season"):
    r = E.roi_summary(g, thresholds=(0.05,), n_boot=500)
    r = r[r.market == "ALL"].assign(season=s)
    yr.append(r)
yr = pd.concat(yr, ignore_index=True)

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 30)
print(json.dumps(summary, indent=2, default=float))
print("\nPER LEAGUE (improved model):\n", per_league.round(4))
print("\nROI:\n", roi_all.round(4))
print("\nROI per league (pooled, edge>5%):\n", lg_roi.round(4))
print("\nROI per season (pooled, edge>5%):\n", yr.round(4))

with open(os.path.join(RES, "test_summary.json"), "w") as f:
    json.dump(summary, f, indent=2, default=float)
per_league.to_csv(os.path.join(RES, "test_per_league.csv"))
roi_all.to_csv(os.path.join(RES, "test_roi.csv"), index=False)
lg_roi.to_csv(os.path.join(RES, "test_roi_per_league.csv"), index=False)
yr.to_csv(os.path.join(RES, "test_roi_per_season.csv"), index=False)
