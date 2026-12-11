"""
Build bashiri_v3.ipynb from the user's bashiri_v2 notebook.

Rules:
  * The API-key / configuration cell is NOT modified.
  * Archive structure (Bashiri_ML/01_raw_archive ... 08_documentation) is kept;
    new files are only ADDED inside existing folders.
  * Production JSON schema is unchanged (backend-compatible).
Every edit is anchored on exact text and asserted to match exactly once.
"""
import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\lastmateru\Downloads\bashiri_v2 (2).ipynb"
DST = os.path.join(HERE, "bashiri_v3.ipynb")

nb = json.load(open(SRC, encoding="utf-8"))
cells = nb["cells"]


def src(c):
    return "".join(c["source"])


def set_src(c, text):
    c["source"] = text.splitlines(keepends=True)


def find_one(pred, what):
    hits = [i for i, c in enumerate(cells) if pred(src(c))]
    assert len(hits) == 1, f"{what}: expected 1 cell, found {hits}"
    return hits[0]


def replace_once(i, old, new, what):
    s = src(cells[i])
    assert s.count(old) == 1, f"{what}: anchor found {s.count(old)} times"
    set_src(cells[i], s.replace(old, new))


def md(text):
    return {"cell_type": "markdown", "metadata": {}, "source": text.splitlines(keepends=True)}


def code(text):
    return {"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [],
            "source": text.splitlines(keepends=True)}


# --------------------------------------------------------------------------
# Guard: API key cell must stay byte-identical
# --------------------------------------------------------------------------
cfg_idx = find_one(lambda s: "API_KEY = " in s and "CELL 1 — GLOBAL CONFIGURATION" in s, "config cell")
cfg_before = src(cells[cfg_idx])

# --------------------------------------------------------------------------
# 0. Title cell: v3 notes
# --------------------------------------------------------------------------
replace_once(0, "# BASHIRI ML — CLEAN PRODUCTION / FORENSIC REPAIR + PHASE 3 OOS MARKET EVALUATION",
             "# BASHIRI ML v3 — CLEAN PRODUCTION + SHOTS-ON-TARGET TARGET + MARKET BENCHMARK", "title")
cells[0]["source"] += md("""

## v3 CHANGES (juu ya v2)
- **CELL 14B (mpya):** shots on target + odds kutoka football-data.co.uk (bure, bila key).
  Zinaunganishwa na `master_matches.csv` kwa match_id; master haibadilishwi.
  Raw CSV zinaenda `01_raw_archive/football_data_co_uk/<YYYYMMDD>/` (haziandikwi juu).
- **fit_league_model:** target ya training = `SOT_GOAL_WEIGHT·goals + (1−SOT_GOAL_WEIGHT)·c·SOT`
  (c = magoli/SOT ya ligi hiyo kwenye training rows tu). Ligi zisizo na shots (UCL, Brazil) = goals tu.
  `SOT_GOAL_WEIGHT = 0.5` ilichaguliwa kwenye validation ya 2019–2022 (kabla ya data ya notebook hii — hakuna leakage).
  Weka `SOT_GOAL_WEIGHT = 1.0` kurudi tabia ya v2 kabisa.
- **CELL 28B (mpya):** OOS dhidi ya soko — log loss/accuracy vs odds za mapema na closing, ROI + CLV,
  na ulinganisho na rate ya v2.
- Production JSON: **schema ileile** (backend haihitaji kubadilika).
- Cell ya API key haijaguswa.
""")["source"]

# --------------------------------------------------------------------------
# 1. Enrichment cell before CELL 15
# --------------------------------------------------------------------------
fit_idx = find_one(lambda s: "def fit_league_model(train_df" in s, "fit cell")
assert cells[fit_idx - 1]["cell_type"] == "markdown"

ENRICH = open(os.path.join(HERE, "v3_cells", "cell_14b_enrichment.py"), encoding="utf-8").read()
cells[fit_idx - 1:fit_idx - 1] = [md("CELL 14B — football-data.co.uk Enrichment (Shots on Target + Odds)"), code(ENRICH)]
fit_idx += 2

# --------------------------------------------------------------------------
# 2. SOT-blended target inside the canonical fit
# --------------------------------------------------------------------------
replace_once(
    fit_idx,
    '    long_df = pd.concat([home_obs, away_obs], ignore_index=True)\n',
    '    long_df = pd.concat([home_obs, away_obs], ignore_index=True)\n'
    '\n'
    '    # v3: shots-on-target blended training target (xG proxy). Uses only the\n'
    '    # training rows passed in; rows/leagues without SOT keep pure goals.\n'
    '    _sot_target_fn = globals().get("_sot_blended_goal_target")\n'
    '    if _sot_target_fn is not None:\n'
    '        long_df["goals"] = _sot_target_fn(df, long_df["goals"].to_numpy(dtype=float))\n',
    "fit SOT patch",
)

# --------------------------------------------------------------------------
# 3. Market benchmark after CELL 28
# --------------------------------------------------------------------------
c28 = find_one(lambda s: "CELL 28 — OOS PREDICTION STATISTICS" in s and "print(" in s, "cell 28")
MARKET = open(os.path.join(HERE, "v3_cells", "cell_28b_market.py"), encoding="utf-8").read()
cells[c28 + 1:c28 + 1] = [md("CELL 28B — OOS dhidi ya Soko (Odds) + ROI/CLV + Ulinganisho na v2"), code(MARKET)]

# --------------------------------------------------------------------------
# 3b. Production JSON: fields the backend loader requires (missing in v2 builder)
#     backend/predictions/ml/poisson_model.py::_validate_model_structure
# --------------------------------------------------------------------------
art = find_one(lambda s: "def build_production_artifact" in s, "artifact builder")
replace_once(
    art,
    '"explicit UNKNOWN_NEUTRAL_VENUE_POLICY at inference.",\n',
    '"explicit UNKNOWN_NEUTRAL_VENUE_POLICY at inference.",\n'
    '                    "inference_policy": UNKNOWN_NEUTRAL_VENUE_POLICY,\n',
    "neutral inference_policy",
)
replace_once(
    art,
    '"league-average team effects; prediction is marked cold_start",\n',
    '"league-average team effects; prediction is marked cold_start",\n'
    '\n                "unknown_team_policy": "league_average",\n',
    "unknown_team_policy",
)

# --------------------------------------------------------------------------
# 4. Download cell: works outside Colab too
# --------------------------------------------------------------------------
dl = find_one(lambda s: "DOWNLOAD PRODUCTION JSON TO LOCAL COMPUTER" in s, "download cell")
replace_once(dl, "from google.colab import files\n",
             "try:\n    from google.colab import files\nexcept ImportError:\n    files = None\n", "dl import")
replace_once(dl, "files.download(export_path)\n",
             "if files is not None:\n    files.download(export_path)\nelse:\n"
             "    print(\"ℹ️ Si Colab — chukua file moja kwa moja kwenye path hapo juu.\")\n", "dl call")

# --------------------------------------------------------------------------
# 5. Example prediction: resolve team names instead of silent cold start
# --------------------------------------------------------------------------
ex = find_one(lambda s: 'HOME_TEAM_TO_PREDICT = "Napoli"' in s, "example cell")
RESOLVER = open(os.path.join(HERE, "v3_cells", "team_resolver.py"), encoding="utf-8").read()
replace_once(ex, "import json\nimport numpy as np\n", "import json\nimport numpy as np\n\n" + RESOLVER + "\n", "resolver")
replace_once(
    ex,
    "        home_team=HOME_TEAM_TO_PREDICT,\n        away_team=AWAY_TEAM_TO_PREDICT,\n",
    "        home_team=resolve_team_name(HOME_TEAM_TO_PREDICT, COMPETITION_TO_PREDICT),\n"
    "        away_team=resolve_team_name(AWAY_TEAM_TO_PREDICT, COMPETITION_TO_PREDICT),\n",
    "example call",
)

# --------------------------------------------------------------------------
# Finalize: clear stale v2 outputs, verify config cell untouched
# --------------------------------------------------------------------------
for c in cells:
    if c["cell_type"] == "code":
        c["outputs"] = []
        c["execution_count"] = None

cfg_after_idx = find_one(lambda s: "API_KEY = " in s and "CELL 1 — GLOBAL CONFIGURATION" in s, "config cell after")
assert src(cells[cfg_after_idx]) == cfg_before, "Config/API-key cell changed!"

json.dump(nb, open(DST, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("written", DST, "cells:", len(cells))
