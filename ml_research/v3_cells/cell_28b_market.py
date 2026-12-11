# ============================================================================
# CELL 28B — OOS vs MARKET (ODDS) + VALUE-BET ROI/CLV + v2 COMPARISON
# BASHIRI ML v3 — research/monitoring only; never changes probabilities.
#
#   early odds  = market-average price published before kickoff (what a user can bet)
#   close odds  = closing price (Pinnacle where available) = sharp benchmark
#   CLV         = early_price × closing_fair_prob − 1  (>0 means you beat the close)
# ============================================================================

print("\n" + "=" * 80)
print("BASHIRI ML v3 — CELL 28B: OOS vs MARKET")
print("=" * 80)

if "FDCOUK_ENRICHMENT" not in globals():
    raise RuntimeError("Run CELL 14B first (FDCOUK_ENRICHMENT missing).")

_EPS = 1e-12
V2_REFERENCE_OOS = {  # BASHIRI v2.0.1 Cell 28 (previous run)
    "1x2_accuracy": 0.502867, "1x2_log_loss": 1.008448,
    "btts_log_loss": 0.691138, "over_2_5_log_loss": 0.685631,
}

_mk = oos_df.copy()
_mk["match_id"] = _mk["match_id"].astype(int)
_mk = _mk.join(FDCOUK_ENRICHMENT.drop(columns=["competition"]), on="match_id", how="left")
_res = np.select([_mk["home_goals"] > _mk["away_goals"], _mk["home_goals"] == _mk["away_goals"]], [0, 1], 2)
_is_over = ((_mk["home_goals"] + _mk["away_goals"]) >= 3).astype(int).to_numpy()
_is_btts = ((_mk["home_goals"] > 0) & (_mk["away_goals"] > 0)).astype(int).to_numpy()
_P_model = _mk[["p_1x2_home", "p_1x2_draw", "p_1x2_away"]].to_numpy(float) / 100.0
_p_over = _mk["p_over_2_5"].to_numpy(float) / 100.0
_p_btts = _mk["p_btts_yes"].to_numpy(float) / 100.0


def _devig(odds):
    inv = 1.0 / odds
    return inv / inv.sum(axis=1, keepdims=True)


def _ll_multi(P, y):
    return float(-np.mean(np.log(np.clip(P[np.arange(len(y)), y], _EPS, 1.0))))


def _ll_bin(p, y):
    p = np.clip(p, _EPS, 1 - _EPS)
    return float(-np.mean(y * np.log(p) + (1 - y) * np.log(1 - p)))


# ---------------------------------------------------------------------------
# 1. v3 vs v2 (all OOS rows)
# ---------------------------------------------------------------------------
v3_oos = {
    "1x2_accuracy": float(np.mean(_P_model.argmax(1) == _res)),
    "1x2_log_loss": _ll_multi(_P_model, _res),
    "btts_log_loss": _ll_bin(_p_btts, _is_btts),
    "over_2_5_log_loss": _ll_bin(_p_over, _is_over),
}
_cmp = pd.DataFrame({"v2 (previous)": V2_REFERENCE_OOS, "v3 (this run)": v3_oos})
_cmp["better"] = np.where(
    _cmp.index == "1x2_accuracy",
    _cmp["v3 (this run)"] > _cmp["v2 (previous)"],
    _cmp["v3 (this run)"] < _cmp["v2 (previous)"],
)
print(f"\n1️⃣ v3 vs v2 — OOS rows: {len(_mk):,}  (log loss: ndogo = bora)")
print(_cmp.round(6).to_string())

# ---------------------------------------------------------------------------
# 2. Model vs market (rows with both early and closing 1X2 odds)
# ---------------------------------------------------------------------------
_c1 = np.array(
    _mk[["odds_early_h", "odds_early_d", "odds_early_a",
         "odds_close_h", "odds_close_d", "odds_close_a"]].notna().all(axis=1),
    dtype=bool,
)
_P_early = np.full_like(_P_model, np.nan)
_P_close = np.full_like(_P_model, np.nan)
_P_early[_c1] = _devig(_mk.loc[_c1, ["odds_early_h", "odds_early_d", "odds_early_a"]].to_numpy(float))
_P_close[_c1] = _devig(_mk.loc[_c1, ["odds_close_h", "odds_close_d", "odds_close_a"]].to_numpy(float))

_c2 = np.array(_mk[["odds_early_over_2_5", "odds_early_under_2_5",
           "odds_close_over_2_5", "odds_close_under_2_5"]].notna().all(axis=1), dtype=bool)
_p_early_over = np.full(len(_mk), np.nan)
_p_close_over = np.full(len(_mk), np.nan)
_p_early_over[_c2] = _devig(_mk.loc[_c2, ["odds_early_over_2_5", "odds_early_under_2_5"]].to_numpy(float))[:, 0]
_p_close_over[_c2] = _devig(_mk.loc[_c2, ["odds_close_over_2_5", "odds_close_under_2_5"]].to_numpy(float))[:, 0]

market_benchmark = {"rows_with_1x2_odds": int(_c1.sum()), "rows_with_ou_odds": int(_c2.sum())}
if _c1.sum():
    market_benchmark.update({
        "1x2_log_loss_model": _ll_multi(_P_model[_c1], _res[_c1]),
        "1x2_log_loss_early_market": _ll_multi(_P_early[_c1], _res[_c1]),
        "1x2_log_loss_closing_market": _ll_multi(_P_close[_c1], _res[_c1]),
        "1x2_accuracy_model": float(np.mean(_P_model[_c1].argmax(1) == _res[_c1])),
        "1x2_accuracy_closing_market": float(np.mean(_P_close[_c1].argmax(1) == _res[_c1])),
    })
if _c2.sum():
    market_benchmark.update({
        "ou_2_5_log_loss_model": _ll_bin(_p_over[_c2], _is_over[_c2]),
        "ou_2_5_log_loss_early_market": _ll_bin(_p_early_over[_c2], _is_over[_c2]),
        "ou_2_5_log_loss_closing_market": _ll_bin(_p_close_over[_c2], _is_over[_c2]),
    })
print("\n2️⃣ Model vs soko (log loss ndogo = bora):")
for _k, _v in market_benchmark.items():
    print(f"   {_k:34s} {_v:.6f}" if isinstance(_v, float) else f"   {_k:34s} {_v:,}")

# per competition
_rows = []
for _comp in sorted(_mk["competition"].unique()):
    _sel = (_mk["competition"] == _comp).to_numpy() & _c1
    if _sel.sum() < 30:
        continue
    _rows.append({
        "competition": _comp, "n": int(_sel.sum()),
        "model": _ll_multi(_P_model[_sel], _res[_sel]),
        "early_mkt": _ll_multi(_P_early[_sel], _res[_sel]),
        "closing_mkt": _ll_multi(_P_close[_sel], _res[_sel]),
    })
if _rows:
    print("\n   1X2 log loss per competition:")
    print(pd.DataFrame(_rows).round(4).to_string(index=False))

# ---------------------------------------------------------------------------
# 3. Value-bet backtest: bet when model_prob × early_price − 1 > edge
# ---------------------------------------------------------------------------
_bets = []
for _j, _sel_name in enumerate(["Home", "Draw", "Away"]):
    _price = _mk[["odds_early_h", "odds_early_d", "odds_early_a"]].to_numpy(float)[:, _j]
    _bets.append(pd.DataFrame({
        "match_id": _mk["match_id"], "competition": _mk["competition"], "market": "1X2",
        "selection": _sel_name, "p_model": _P_model[:, _j], "price": _price,
        "close_fair": _P_close[:, _j], "win": (_res == _j).astype(int), "ok": _c1,
    }))
for _sel_name, _pm, _col, _cf, _win in [
    ("Over 2.5", _p_over, "odds_early_over_2_5", _p_close_over, _is_over),
    ("Under 2.5", 1 - _p_over, "odds_early_under_2_5", 1 - _p_close_over, 1 - _is_over),
]:
    _bets.append(pd.DataFrame({
        "match_id": _mk["match_id"], "competition": _mk["competition"], "market": "OU2.5",
        "selection": _sel_name, "p_model": _pm, "price": _mk[_col].to_numpy(float),
        "close_fair": _cf, "win": _win, "ok": _c2,
    }))
bets_df = pd.concat(_bets, ignore_index=True)
bets_df = bets_df[bets_df["ok"]].drop(columns=["ok"])
bets_df["edge"] = bets_df["p_model"] * bets_df["price"] - 1.0
bets_df["profit"] = np.where(bets_df["win"] == 1, bets_df["price"] - 1.0, -1.0)
bets_df["clv"] = bets_df["price"] * bets_df["close_fair"] - 1.0

_rng = np.random.default_rng(20261211)
_roi_rows = []
for _mkt in ["1X2", "OU2.5", "ALL"]:
    _base = bets_df if _mkt == "ALL" else bets_df[bets_df["market"] == _mkt]
    for _th in (0.0, 0.02, 0.05, 0.08, 0.12):
        _b = _base[(_base["edge"] > _th) & (_base["price"] <= 6.0)]
        _b = _b.sort_values("edge", ascending=False).drop_duplicates(["match_id", "market"])
        if _b.empty:
            _roi_rows.append({"market": _mkt, "edge_gt": _th, "bets": 0})
            continue
        _pr = _b["profit"].to_numpy()
        _boot = _rng.choice(_pr, size=(2000, len(_pr)), replace=True).mean(axis=1)
        _roi_rows.append({
            "market": _mkt, "edge_gt": _th, "bets": len(_b), "hit_rate": _b["win"].mean(),
            "avg_price": _b["price"].mean(), "roi": _pr.mean(),
            "roi_ci95_low": np.percentile(_boot, 2.5), "roi_ci95_high": np.percentile(_boot, 97.5),
            "mean_clv": _b["clv"].mean(),
        })
value_bet_backtest = pd.DataFrame(_roi_rows)
print("\n3️⃣ Value-bet backtest (flat stake 1 unit, bei = odds za mapema):")
print(value_bet_backtest.round(4).to_string(index=False))

_main = value_bet_backtest[(value_bet_backtest["market"] == "ALL") & (value_bet_backtest["edge_gt"] == 0.05)]
if len(_main) and _main["bets"].iloc[0] > 0:
    _hi, _clv = float(_main["roi_ci95_high"].iloc[0]), float(_main["mean_clv"].iloc[0])
    if _hi < 0 and _clv < 0:
        verdict = "HAKUNA EDGE: ROI na CLV ni hasi — usibet pesa kwa model hii peke yake."
    elif _clv > 0 and float(_main["roi_ci95_low"].iloc[0]) > 0:
        verdict = "EDGE INAWEZEKANA: ROI na CLV chanya — thibitisha kwa paper trading kwanza."
    else:
        verdict = "HAIJATHIBITIKA: matokeo hayana uhakika wa kitakwimu."
else:
    verdict = "Hakuna bets za kutosha kupima."
print("\n🧾 Hitimisho:", verdict)

_mb_path = f"{archive_base}/06_evaluation/v3_market_benchmark.json"
with open(_mb_path + ".part", "w", encoding="utf-8") as _fh:
    json.dump({
        "v2_reference_oos": V2_REFERENCE_OOS, "v3_oos": v3_oos,
        "market_benchmark": market_benchmark,
        "value_bet_backtest": value_bet_backtest.to_dict(orient="records"),
        "verdict": verdict, "sot_goal_weight": SOT_GOAL_WEIGHT,
    }, _fh, indent=2, default=float, allow_nan=True)
os.replace(_mb_path + ".part", _mb_path)
bets_df.to_csv(f"{archive_base}/06_evaluation/v3_value_bets_oos.csv", index=False)
print(f"\n💾 Saved: {_mb_path}")
print("🔒 No probability values were modified.")
print("=" * 80)
print("🔥 CELL 28B PASSED")
print("=" * 80)
