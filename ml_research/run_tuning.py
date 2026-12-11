"""
Step 1: tune model hyper-parameters on the VALIDATION window only.
Test window is never touched here.
"""
import json
import os
import time
from dataclasses import asdict, replace

import numpy as np

import fd_data as F
import model as M
import evaluate as E

HERE = os.path.dirname(os.path.abspath(__file__))
VAL_START, VAL_END = "2019-07-01", "2022-07-01"
os.makedirs(os.path.join(HERE, "results"), exist_ok=True)

df = F.load_all(os.path.join(HERE, "data_raw"))
cache = {}


def objective(p):
    if p.key() in cache:
        return cache[p.key()]
    t = time.time()
    pred = M.walk_forward(df, p, VAL_START, VAL_END)
    d = E.attach(pred, df)
    s = E.score(d)
    obj = s["ll_1x2_model"] + s["ll_ou_model"]
    cache[p.key()] = (obj, s)
    print(f"{obj:.5f}  1x2={s['ll_1x2_model']:.5f} ou={s['ll_ou_model']:.5f} "
          f"({time.time()-t:.0f}s) {asdict(p)}", flush=True)
    return cache[p.key()]


grid = {
    "half_life_days": [90, 150, 240, 365, 540],
    "ridge": [1.0, 3.0, 6.0, 12.0],
    "goal_weight": [1.0, 0.7, 0.5, 0.35, 0.2],
    "newcomer_prior": [0.0, 0.1, 0.2],
    "dixon_coles": [False, True],
}

best = M.Params()
best_obj = objective(best)[0]
for sweep in range(2):
    improved = False
    for name, values in grid.items():
        for v in values:
            cand = replace(best, **{name: v})
            o = objective(cand)[0]
            if o < best_obj - 1e-6:
                best, best_obj, improved = cand, o, True
        print(f"--> after {name}: {best_obj:.5f} {asdict(best)}", flush=True)
    if not improved:
        break

# goals-only baseline (closest to current production notebook model)
baseline = replace(best, goal_weight=1.0, dixon_coles=False, newcomer_prior=0.0)
objective(baseline)

# Tune market-pooling weights on validation
pred = M.walk_forward(df, best, VAL_START, VAL_END)
d = E.attach(pred, df)
m = d[["m_early_h"]].notna().all(axis=1)
x = d[m]
Pm = x[["p_h", "p_d", "p_a"]].to_numpy()
Pe = x[["m_early_h", "m_early_d", "m_early_a"]].to_numpy()
bs = np.linspace(0, 1, 21)
ll1 = [E.ll_1x2(E.pool_1x2(Pm, Pe, b), x["res"].to_numpy()) for b in bs]
y = d[d["m_early_over"].notna()]
llo = [E.ll_bin(E.pool_bin(y["p_over"].to_numpy(), y["m_early_over"].to_numpy(), b),
                y["is_over"].to_numpy()) for b in bs]
b1, bo = float(bs[int(np.argmin(ll1))]), float(bs[int(np.argmin(llo))])
print("pool weight curve 1x2:", dict(zip(np.round(bs, 2), np.round(ll1, 5))))
print("pool weight curve ou :", dict(zip(np.round(bs, 2), np.round(llo, 5))))

out = {
    "best_params": asdict(best),
    "baseline_params": asdict(baseline),
    "validation_best": cache[best.key()][1],
    "validation_baseline": cache[baseline.key()][1],
    "pool_weight_1x2": b1,
    "pool_weight_ou": bo,
}
with open(os.path.join(HERE, "results", "tuning.json"), "w") as f:
    json.dump(out, f, indent=2, default=float)
print(json.dumps(out, indent=2, default=float))
