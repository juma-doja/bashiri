"""
Builds BASHIRI_MARKET_BACKTEST.ipynb from the tested research modules, so the
Colab notebook runs exactly the same code as the local backtest.

The notebook:
  * does NOT touch the API-key cell or the original notebook (no key needed),
  * reuses the existing Drive archive root  /content/gdrive/My Drive/Bashiri_ML,
  * only ADDS folders inside it; never deletes or overwrites existing files.
"""
import os
import re

import nbformat as nbf

HERE = os.path.dirname(os.path.abspath(__file__))


def module_source(name):
    src = open(os.path.join(HERE, name), encoding="utf-8").read()
    src = src.split('\nif __name__ == "__main__":')[0]
    # modules are inlined; drop cross-module imports
    src = re.sub(r"^from fd_data import devig\n", "", src, flags=re.M)
    src = src.replace("from __future__ import annotations\n", "")
    return src.rstrip() + "\n"


cells = []
md = lambda s: cells.append(nbf.v4.new_markdown_cell(s))
code = lambda s: cells.append(nbf.v4.new_code_cell(s))

md("""# BASHIRI ML — MARKET BACKTEST (football-data.co.uk)

Notebook hii **inajitegemea**. Haigusi notebook ya training wala cell ya API key, na haihitaji key yoyote.

- Archive: inatumia ileile `/content/gdrive/My Drive/Bashiri_ML`. Inaongeza folder tu:
  - `01_raw_archive/football_data_co_uk/<YYYYMMDD>/` : CSV ghafi. Hazibadilishwi wala kufutwa tena. Download mpya inaenda kwenye folder ya tarehe mpya.
  - `06_evaluation/market_backtest/<YYYYMMDD_HHMMSS>/` : matokeo ya kila run.
- Validation (kuchagua parameters): Jul 2019 – Jun 2022.
- **Test (haiguswi wakati wa tuning): Jul 2022 – sasa.**
- Bei ya kubet = odds za mapema (wastani wa soko). Benchmark = closing odds (Pinnacle).
""")

code("""# CELL A — Imports + Drive + Archive (muundo uleule wa BASHIRI_ML)
import os, json, time, glob, urllib.request
from datetime import datetime, timezone
from dataclasses import dataclass, asdict, replace

import numpy as np
import pandas as pd
from scipy.optimize import minimize, minimize_scalar
from scipy.stats import poisson

try:
    from google.colab import drive
    COLAB_ACTIVE = True
except ImportError:
    COLAB_ACTIVE = False

if COLAB_ACTIVE:
    drive.mount('/content/gdrive')
    archive_base = "/content/gdrive/My Drive/Bashiri_ML"
else:
    archive_base = os.environ.get(
        "BASHIRI_ARCHIVE_BASE", os.path.join(os.path.expanduser("~"), "bashiri_ml"))

for directory in [
    f"{archive_base}/01_raw_archive",
    f"{archive_base}/06_evaluation",
    f"{archive_base}/01_raw_archive/football_data_co_uk",
    f"{archive_base}/06_evaluation/market_backtest",
]:
    os.makedirs(directory, exist_ok=True)

FD_RAW_ROOT = f"{archive_base}/01_raw_archive/football_data_co_uk"
RUN_ID = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
RESULTS_DIR = f"{archive_base}/06_evaluation/market_backtest/{RUN_ID}"
os.makedirs(RESULTS_DIR, exist_ok=False)

# QUICK=True: tuning fupi (~2 dk) kwa majaribio. QUICK=False: tuning kamili (~12 dk).
QUICK = os.environ.get("BASHIRI_QUICK", "0") == "1"

print("Archive base :", archive_base)
print("Raw (FD)     :", FD_RAW_ROOT)
print("Results      :", RESULTS_DIR)
print("QUICK mode   :", QUICK)
""")

code("""# CELL B — Download football-data.co.uk (raw archive haibadilishwi)
FD_LEAGUE_CODES = ["E0", "E1", "SP1", "D1", "I1", "F1"]
FD_SEASONS = ["1718", "1819", "1920", "2021", "2122", "2223", "2324", "2425", "2526", "2627"]

existing = sorted(d for d in glob.glob(f"{FD_RAW_ROOT}/*") if os.path.isdir(d))
today_dir = f"{FD_RAW_ROOT}/{datetime.now(timezone.utc).strftime('%Y%m%d')}"

if os.path.isdir(today_dir) and len(glob.glob(f"{today_dir}/*.csv")) >= 50:
    FD_RAW_DIR = today_dir
    print("✅ Kutumia download ya leo iliyopo:", FD_RAW_DIR)
else:
    FD_RAW_DIR = today_dir
    os.makedirs(FD_RAW_DIR, exist_ok=True)
    jobs = [(f"https://www.football-data.co.uk/mmz4281/{s}/{l}.csv", f"{l}_{s}.csv")
            for s in FD_SEASONS for l in FD_LEAGUE_CODES]
    jobs.append(("https://www.football-data.co.uk/new/BRA.csv", "BRA.csv"))
    ok, skipped = 0, []
    for url, name in jobs:
        path = os.path.join(FD_RAW_DIR, name)
        if os.path.exists(path):
            ok += 1
            continue
        try:
            tmp = path + ".part"
            urllib.request.urlretrieve(url, tmp)
            os.replace(tmp, path)
            ok += 1
        except Exception as exc:
            skipped.append(name)
    print(f"✅ Files: {ok} | skipped (msimu haujatoka bado n.k.): {skipped}")

assert len(glob.glob(f"{FD_RAW_DIR}/*.csv")) >= 50, "Download haikukamilika — run cell hii tena."
""")

code("# CELL C — Data loader\n" + module_source("fd_data.py").replace("LEAGUES = {", "FD_LEAGUES = {")
     .replace("LEAGUES.items()", "FD_LEAGUES.items()"))
code("# CELL D — Model (ridge Poisson + SOT + Dixon-Coles, walk-forward)\n" + module_source("model.py"))
code("# CELL E — Evaluation + ROI\n" + module_source("evaluate.py"))

code("""# CELL F — Load data
df = load_all(FD_RAW_DIR)
print(f"✅ Mechi: {len(df):,} | {df.date.min().date()} → {df.date.max().date()}")
print(df.groupby("league").size())
assert df["match_id"].is_unique
assert df[["hg", "ag"]].ge(0).all().all()
""")

code("""# CELL G — Tuning kwenye VALIDATION tu (test haiguswi)
VAL_START, VAL_END, TEST_START = "2019-07-01", "2022-07-01", "2022-07-01"
cache = {}

def objective(p):
    if p.key() not in cache:
        pred = walk_forward(df, p, VAL_START, VAL_END)
        s = score(attach(pred, df))
        cache[p.key()] = (s["ll_1x2_model"] + s["ll_ou_model"], s)
        print(f"{cache[p.key()][0]:.5f} {asdict(p)}", flush=True)
    return cache[p.key()][0]

if QUICK:
    grid = {"goal_weight": [1.0, 0.5], "dixon_coles": [False, True]}
    best = Params(half_life_days=365, ridge=3.0, newcomer_prior=0.1)
else:
    grid = {
        "half_life_days": [90, 150, 240, 365, 540],
        "ridge": [1.0, 3.0, 6.0, 12.0],
        "goal_weight": [1.0, 0.7, 0.5, 0.35, 0.2],
        "newcomer_prior": [0.0, 0.1, 0.2],
        "dixon_coles": [False, True],
    }
    best = Params()

best_obj = objective(best)
for sweep in range(2):
    improved = False
    for name, values in grid.items():
        for v in values:
            cand = replace(best, **{name: v})
            o = objective(cand)
            if o < best_obj - 1e-6:
                best, best_obj, improved = cand, o, True
    if not improved:
        break

baseline = replace(best, goal_weight=1.0, dixon_coles=False, newcomer_prior=0.0)
objective(baseline)

# uzito wa kuchanganya model na soko (validation)
dv = attach(walk_forward(df, best, VAL_START, VAL_END), df)
xv = dv[dv["m_early_h"].notna()]
bs = np.linspace(0, 1, 21)
ll1 = [ll_1x2(pool_1x2(xv[["p_h","p_d","p_a"]].to_numpy(), xv[["m_early_h","m_early_d","m_early_a"]].to_numpy(), b), xv["res"].to_numpy()) for b in bs]
yv = dv[dv["m_early_over"].notna()]
llo = [ll_bin(pool_bin(yv["p_over"].to_numpy(), yv["m_early_over"].to_numpy(), b), yv["is_over"].to_numpy()) for b in bs]
POOL_1X2, POOL_OU = float(bs[int(np.argmin(ll1))]), float(bs[int(np.argmin(llo))])

tuning = {"best_params": asdict(best), "baseline_params": asdict(baseline),
          "validation_best": cache[best.key()][1], "validation_baseline": cache[baseline.key()][1],
          "pool_weight_1x2": POOL_1X2, "pool_weight_ou": POOL_OU}
with open(f"{RESULTS_DIR}/tuning.json", "w") as f:
    json.dump(tuning, f, indent=2, default=float)
print("✅ Best:", asdict(best))
print("✅ Pool weights (0 = soko peke yake ni bora):", POOL_1X2, POOL_OU)
""")

code("""# CELL H — TEST window: usahihi vs soko
d_best = attach(walk_forward(df, best, TEST_START), df)
d_base = attach(walk_forward(df, baseline, TEST_START), df)
s_best, s_base = score(d_best), score(d_base)

per_league = pd.DataFrame([dict(score(g), league=lg) for lg, g in d_best.groupby("league")]).set_index("league")
d_best.to_csv(f"{RESULTS_DIR}/test_predictions.csv", index=False)
per_league.to_csv(f"{RESULTS_DIR}/test_per_league.csv")

# Rate ya notebook ya kwanza (OOS ya BASHIRI v2.0.1, Cell 28) kwa kulinganisha
ORIGINAL = {"acc_1x2": 0.502867, "ll_1x2": 1.008448, "ll_ou": 0.685631, "ll_btts": 0.691138}

cmp = pd.DataFrame({
    "Notebook ya kwanza (OOS 2024-26)": [ORIGINAL["acc_1x2"], ORIGINAL["ll_1x2"], ORIGINAL["ll_ou"], ORIGINAL["ll_btts"]],
    "Goals-only (test)": [s_base["acc_1x2_model"], s_base["ll_1x2_model"], s_base["ll_ou_model"], s_base["ll_btts_model"]],
    "Model mpya (test)": [s_best["acc_1x2_model"], s_best["ll_1x2_model"], s_best["ll_ou_model"], s_best["ll_btts_model"]],
    "Odds za mapema": [np.nan, s_best["ll_1x2_early_mkt"], s_best["ll_ou_early_mkt"], np.nan],
    "Closing odds": [s_best["acc_1x2_close_mkt"], s_best["ll_1x2_close_mkt"], s_best["ll_ou_close_mkt"], np.nan],
}, index=["1X2 accuracy", "1X2 log loss", "O/U 2.5 log loss", "BTTS log loss"])
cmp.to_csv(f"{RESULTS_DIR}/rate_comparison.csv")
print(f"Test matches: {len(d_best):,}  (BTTS base-rate log loss: {s_best['ll_btts_baserate']:.4f})")
print("Log loss: ndogo = bora.")
display(cmp.round(4)) if "display" in globals() else print(cmp.round(4))
""")

code("""# CELL I — ROI + CLV backtest (flat stake 1 unit)
roi_tables = []
for label, b1_, bo_ in [("model_only", 1.0, 1.0), ("pooled", POOL_1X2, POOL_OU)]:
    t = bets_table(d_best, b1_, bo_)
    t.to_csv(f"{RESULTS_DIR}/bets_{label}.csv", index=False)
    r = roi_summary(t)
    r.insert(0, "strategy", label)
    roi_tables.append(r)
roi_all = pd.concat(roi_tables, ignore_index=True)
roi_all.to_csv(f"{RESULTS_DIR}/test_roi.csv", index=False)

summary = {"run_id": RUN_ID, "test_start": TEST_START, "n_test_matches": int(len(d_best)),
           "improved_model": s_best, "goals_only_baseline": s_base,
           "pool_weight_1x2": POOL_1X2, "pool_weight_ou": POOL_OU, "original_notebook_oos": ORIGINAL}
with open(f"{RESULTS_DIR}/test_summary.json", "w") as f:
    json.dump(summary, f, indent=2, default=float)

print("ROI < 0 na CLV < 0 = model haina edge dhidi ya soko.")
show = roi_all[roi_all.bets > 0][["strategy","market","edge_gt","bets","hit","avg_price","roi","roi_ci_lo","roi_ci_hi","mean_clv"]]
display(show.round(4)) if "display" in globals() else print(show.round(4).to_string())
print("\\n✅ Matokeo yote yamehifadhiwa:", RESULTS_DIR)
""")

nb = nbf.v4.new_notebook()
nb["cells"] = cells
nb["metadata"] = {"kernelspec": {"name": "python3", "display_name": "Python 3"},
                  "language_info": {"name": "python"}}
out = os.path.join(HERE, "BASHIRI_MARKET_BACKTEST.ipynb")
nbf.write(nb, out)
print("written", out)
