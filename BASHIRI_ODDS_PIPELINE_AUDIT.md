# Bashiri odds pipeline audit

**Audit date:** 13 December 2026 (Africa/Dar_es_Salaam)  
**Scope:** Docker `web` service, odds import, matching, persistence, API, frontend display, and prediction integration.  
**Method:** Source review plus read-only queries against the running Docker database and a read-only fetch/compare of the configured fixtures CSV. No odds, fixtures, or model data were changed for this audit.

## Executive summary

The odds pipeline is connected end to end and uses real pre-match prices from football-data.co.uk. It imports a narrow set of markets and can anchor the prediction engine to de-vigged market probabilities. When suitable odds are missing, stale, incomplete, or rejected by the fit check, prediction falls back to the production Poisson model.

The `34 unmatched` entries in the supplied Docker output are not 34 broken team aliases. They refer to fixtures dated 11–12 December that had already finished in the database when that sync ran. The importer deliberately excludes `FINISHED`, `LIVE`, and `CANCELLED` matches, so it cannot attach those rows again. Read-only comparison confirmed examples such as Hamburg–Schalke, Fulham–Brentford, and Paris SG–Paris FC exist in the DB with `FINISHED` status.

There are, however, material data-quality issues to address before treating the odds timestamp or prediction source as fully trustworthy:

1. The importer can match a scheduled fixture after kickoff if the upstream match status has not changed yet. In the current Docker DB, **18 of 60** stored 1X2 rows had `last_updated` later than kickoff, and one past-kickoff fixture still had `SCHEDULED` status.
2. Every existing row is counted as `updated` even when its prices did not change. Saving it also refreshes `last_updated`, so an unchanged or late file can make old prices look fresh.
3. The CSV parser silently falls back from average prices to Bet365 prices while every imported row is labelled `Market Average`.
4. Import coverage is narrow. Current Docker data had usable odds for **24 of 1,371** future scheduled fixtures in the six supported leagues (about **1.75%**). These odds should be an optional anchor, not assumed present for most matches.

## Flow, from source to prediction

```text
Docker web startup / Celery Beat
  -> GET football-data.co.uk/fixtures.csv
  -> parse supported division codes and price columns
  -> find a same-league, near-date fixture
  -> map/compare source team names to DB team names
  -> store/update OddsBookmaker rows; record changed prior values in OddsUpdate
  -> GET /api/predictions/.../odds/ for display
  -> predict_match() requests fresh complete odds
  -> remove bookmaker margin (de-vig)
  -> fit market-implied home/away xG
  -> derive prediction markets from fitted xG, or fall back to Poisson
  -> recommendation engine chooses Bashiri Pick
  -> pre-kickoff snapshot is updated; after kickoff it is frozen
```

The startup hook is in `backend/entrypoint.sh`: migrations and Celery schedule setup run first, then `python manage.py sync_free_odds`, then static files are collected. The scheduled task is configured in `backend/setup_celery_schedules.py` and also calls the same sync function.

## What the supplied sync output means

`Rows: 60 | matched: 26 (new 0, updated 26) | unmatched: 34` means:

- **60 rows:** parsed CSV rows with a valid date, both teams, a supported league, and complete 1X2 prices.
- **26 matched:** this run found a corresponding eligible DB fixture.
- **new 0:** no new 1X2 database row was created for those 26.
- **updated 26:** all 26 already had rows. This does **not** prove that 26 prices changed. Current code treats “row already existed” as updated, even when its values are identical.
- **unmatched 34:** in this run there was no eligible fixture returned by the matcher. The supplied examples are Dec 11–12 fixtures now marked `FINISHED`; the sync excludes finished matches. They are historical rows in the CSV, not predictions that should be added to finished fixtures.

The sync currently hides the reason for each unmatched row. It only prints league/date/home/away, so future cases such as a missing fixture, stale source fixture, team alias miss, or ambiguous match look identical in the log.

## Feed and importer structure

| Stage | Current implementation | Effect |
|---|---|---|
| Source | `https://www.football-data.co.uk/fixtures.csv` | One free CSV source; publisher updates it periodically. |
| Leagues | `E0` EPL, `E1` Championship, `D1` Bundesliga, `F1` Ligue 1, `I1` Serie A, `SP1` LaLiga | Other leagues are ignored. |
| 1X2 fields | `AvgH/AvgD/AvgA`, falling back individually to `B365H/B365D/B365A` | Home, draw, away decimal prices. All three are required. |
| Goals fields | `Avg>2.5/Avg<2.5`, falling back to `B365>2.5/B365<2.5` | Optional Over/Under 2.5 pair; stored only when both exist. |
| Date matching | same league and kickoff in a window from one day before CSV date through two days after its start | Allows timezone/date-boundary variation, but uses a broad window. |
| Team matching | verified `FDCOUK_TEAM_NAMES` map first; fuzzy word similarity otherwise | Candidate must pass minimum team score and ambiguity margin. |
| Eligible statuses | anything except `FINISHED`, `LIVE`, `CANCELLED` | Includes `POSTPONED` and a past kickoff still marked `SCHEDULED`; kickoff time itself is not checked. |
| Persistence | `OddsBookmaker` current rows; `OddsUpdate` history when values change | One current row per match/provider/market is intended, but no DB uniqueness constraint enforces this. |

Matching lives in `backend/predictions/free_odds_service.py`; source team aliases are in `backend/predictions/free_odds_team_names.py`. The importer does not store raw CSV rows or a distinct source fixture ID, which limits later diagnosis.

## Market structure: what is actually imported

The source currently creates these two market records per matched fixture when the columns are present:

| Market | Stored selection prices | Required by prediction? | Imported now? |
|---|---|---:|---:|
| 1X2 | Home win, draw, away win | Yes, complete triplet | Yes |
| Over/Under 2.5 | Over 2.5, under 2.5 | Optional additional fit target | Yes, only if both prices exist |
| BTTS | Yes / no | No | No |
| Double chance | 1X, 12, X2 | No | No |
| Asian handicap / team goals / corners / cards / correct score | varies | No | No |

The model and serializer contain fields/choices for BTTS and double chance, and the UI can display them if rows exist. This sync does not populate those markets. The database contained **120 provider rows: 60 1X2 and 60 Over/Under 2.5**, with no duplicates in the current query. The UI should not imply those other markets are live feed data.

The provider label is `Market Average (football-data.co.uk)`. But `_price()` tries the average column and then silently falls back to Bet365. When an average is missing, the row can therefore be a Bet365 price mislabeled as market average. It can also mix average and Bet365 fields within the same 1X2 triplet.

## How odds enter a prediction

1. Callers use `predict_match()` in `backend/predictions/match_prediction.py`.
2. It asks `get_market_probabilities()` for a complete, non-live 1X2 row from this provider. A complete, fresh Over/Under 2.5 row is used if available.
3. Decimal prices are converted to implied probability with `1 / odds`; dividing by the sum removes the bookmaker overround (“de-vig”). The result is fair home/draw/away probabilities and, optionally, fair Over 2.5 probability.
4. `predict_fixture()` first calculates its normal production model xG. It then fits home/away xG to the market probabilities, using Over 2.5 as an extra constraint where available. A 1X2 fit RMSE of at most `0.03` is accepted; a failed/inconsistent fit is rejected.
5. If accepted, downstream market probabilities are derived from the fitted xG and the response says `probability_source.type = "market"`, with provider and update time. If no odds are usable or the fit is rejected, it uses `type = "model"` and the Poisson model output.
6. `build_prediction_dashboard()` converts these probabilities into the app’s prediction markets. The recommendation engine selects the Bashiri Pick. For scheduled matches, the selected pick snapshot follows changes before kickoff and is frozen at/after kickoff.

This is a coherent **market-anchored forecast** design. It does not mean that the app independently predicts every market from odds supplied for that market. Only 1X2 plus optionally one total-goals line is supplied; remaining markets are inferred from the fitted goal model. Market agreement is not proof of predictive accuracy. Validate with out-of-sample Brier/log loss, calibration, and historical closing-line comparisons.

The nominal “10 days old” guard is in `get_market_probabilities()`. Today it compares against the database `last_updated` field. Because that field auto-refreshes on every save, including identical prices, it is a **time since this app saved the row**, not a reliable age of the upstream market quote.

## Docker database snapshot

Read-only results from the running `web` container during this audit:

- 60 distinct matches with odds; 120 rows total: 60 `1X2`, 60 `OVER_UNDER_2_5`.
- Those 60 matches were 35 finished and 25 marked scheduled at query time.
- 24 future fixtures in the six supported leagues had usable complete fresh odds; 1,371 future scheduled fixtures existed across those leagues (about 1.75% coverage).
- 18 stored 1X2 rows had `last_updated` later than the match kickoff. This is a confirmed timestamp/data-integrity warning, not evidence that each particular price was necessarily an in-play quote.
- One match had kickoff in the past but status still `SCHEDULED`.
- Current database check found no duplicate `(match, provider, market_type)` rows, though the schema does not enforce that invariant.

Coverage is a point-in-time count. The denominator is upcoming scheduled matches in all six supported leagues; it is not a provider coverage promise.

## Hardening changes applied

Following the audit, the odds path was hardened in code:

- Only confidently matched `SCHEDULED` fixtures strictly after the current time can receive prices. Finished/live/postponed rows and late scheduled rows receive explicit unmatched reasons.
- Sync now reports `created`, genuinely `changed`, and `unchanged` counts separately. Identical prices no longer refresh `last_updated` or create history entries.
- A quote timestamp later than kickoff, or older than the configured 10-day window, is rejected for model anchoring. An Over/Under quote is only used when it is fresh and comes from the same source kind as the selected 1X2 row.
- Average prices and Bet365 fallback are parsed as complete, separate markets; the importer never forms an outcome triplet by mixing their columns. The API and UI disclose which source kind is shown. Existing rows are marked `UNKNOWN` because their original CSV columns cannot be reconstructed.
- Odds history now retains source kind and all market prices. A uniqueness migration deduplicates any repeated current rows while moving their prior values/history to the retained record.
- Odds listing endpoints hide stale and post-kickoff rows. The odds UI no longer presents pre-match prices as live, and the prediction badge calls market prices estimates rather than “true” or verified outcomes.

Migration `predictions.0018_odds_source_and_uniqueness` has been applied to the connected Docker database. The changes are in the shared workspace; Celery processes should be restarted before the next scheduled sync so they load the new code. No app tests were run in this pass.

## Findings and actions

### P0 — Never import odds at or after kickoff

The candidate query filters status but does not require `kickoff_at > now`. A delayed status update leaves a window for post-kickoff prices to overwrite pre-match prices. The current audit found 18 1X2 rows timestamped after kickoff.

**Change:** Restrict imports to `status="SCHEDULED"` and `kickoff_at > timezone.now()`; reject CSV rows whose fixture date/time cannot be confidently linked to a future match. Do not overwrite/freshen odds after kickoff. Add an explicit late-sync test.

### P0 — Make freshness reflect actual price/source age

`_save()` refreshes `last_updated` even when all values are unchanged. Consequently a repeated stale CSV can renew the 10-day clock. `OddsUpdate` is only written when values change, so current rows and history describe different events.

**Change:** Keep `last_updated` unchanged for identical prices; add a distinct `last_checked_at`/`source_observed_at` and source version/hash. Use source publication time when reliably available, otherwise use a conservative freshness policy and expose that this is retrieval time rather than quote time. Never claim odds were recently priced merely because the sync ran.

### P1 — Correct sync summary and unmatched diagnostics

`updated` currently means “row existed”, not “price changed”. Unmatched output has no cause.

**Change:** Report `created`, `changed`, `unchanged`, `unmatched_finished_or_started`, `unmatched_no_fixture`, `unmatched_team_alias`, `unmatched_ambiguous`, and `league_missing` counts. Log candidate IDs/names and best scores in diagnostic mode, without auto-attaching low-confidence matches.

### P1 — Preserve bookmaker provenance

Average-price fields silently fall back to Bet365, but every row is named `Market Average`.

**Change:** Either require the average fields and skip rows without them, or persist the effective source per market/selection (`Market Average` vs `Bet365`). Do not mix providers in one implied probability triplet unless the UI and prediction metadata disclose it.

### P1 — Enforce storage identity and make history useful

The schema has indexes but no uniqueness constraint for match/provider/market. The match odds history API returns only a limited set of fields and omits the full Over/Under/BTTS values and source provenance.

**Change:** Add a unique constraint on `(match, bookmaker_name, market_type)` after checking/cleaning existing duplicates. Record initial/imported values and meaningful changes with source and timestamp. Return consistent per-market history, including Over/Under values and whether the observed change was pre-kickoff.

### P2 — Clarify live vs pre-match odds in the product

This feed and importer are explicitly pre-match (`is_live=False`). The live endpoint filters for `match.status=LIVE` and `is_live=True`, which this importer never creates. `/live-odds` can display upcoming market rows, but this source does not provide in-play odds.

**Change:** Label the page “Pre-match odds” or connect a genuine in-play provider before advertising live prices. Given this single aggregate source, “best odds across bookmakers” is not accurate; it is an average/fallback price rather than a bookmaker comparison.

### P2 — Measure whether market anchoring is better

The code accepts/rejects a numeric fit but does not by itself validate real-world forecast quality. Coverage is low compared with all future fixtures.

**Change:** Log prediction source and odds age with snapshots; evaluate model-only vs market-anchored predictions on the same historical fixtures using Brier score/log loss, calibration and closing-line value, split by league and market. Keep Poisson fallback visible when no odds exist. Consider a calibrated blend only after a clean backtest.

## Suggested implementation order

1. Add the kickoff/status import guard and fix timestamp refresh semantics.
2. Correct `created/changed/unchanged` counters and unmatched reason categories.
3. Fix market-average vs Bet365 source attribution.
4. Add DB uniqueness and richer auditable odds history.
5. Clarify product labels and run a historical market-vs-model evaluation before changing recommendation logic.

## Work applied (2026-12-13)

- Added source kind (`MARKET_AVERAGE`, `BET365`, or legacy `UNKNOWN`) to current odds and history. CSV parsing now keeps each 1X2 and totals market internally consistent.
- Matching now requires a scheduled fixture with a future kickoff and emits a reason for every unmatched row. Repeated identical imports do not rewrite the observation timestamp or create fake history; the summary separates created, changed, and unchanged rows.
- Source selection for the prediction anchor now chooses the freshest eligible identified source (average or Bet365), using average only as a timestamp tie-breaker. Legacy `UNKNOWN` rows remain a lower-priority fallback when no identified source is fresh.
- Prediction and odds endpoints now reject stale and post-kickoff prices. The UI calls these pre-match market estimates and identifies the feed source.
- Added the source-aware uniqueness constraint and migration `0018`. Applied it to the Docker database; migration is present, 120 legacy odds rows remain labelled `UNKNOWN`, and no duplicate keys were present.
- Celery audit found two schedules inconsistent with their task cost and documentation: the full historical AI track-record rebuild ran every 3 minutes, and standings requests ran every 5 minutes while rate-limiting each league. Changed these to daily schedules (04:00 and 04:15 Dar es Salaam time), and added Redis-backed overlap guards to those tasks and the recent-finished-match sync.
- Market coverage audit: the importer stores direct market prices only for **1X2** and **Over/Under 2.5**. BTTS, double chance, draw-no-bet, other goal lines, team-goal totals, and Correct Score are model estimates, not directly imported bookmaker odds. On the Docker DB query, the provider had 24 market-average rows for each direct market plus 60 legacy `UNKNOWN` rows for each; no Bet365 rows were present at query time. Dashboard markets now identify model estimates and mark whether a direct market input exists.
- Correct Score stays visible as a ranked score-probability distribution, but the highest-probability score is no longer automatically badged as a Bashiri Pick. It has no direct odds in the current feed and low exact-score probabilities should not be presented as a strong recommendation.
- Fixed the AI recommendation prefill on the create-tip page: it compared a market key to a market label, so the recommendation could fail to populate. It now matches the backend's `market_key` and `option_key`.
- Fixed DNB track-record accounting: draws settle as `PUSH`, so the accuracy denominator now excludes them, matching the production JSON's DNB evaluation sample instead of counting pushes as losses.

## Still needs historical measurement

The CSV provides retrieval/update timing, not a reliable timestamp for when each bookmaker quote was captured. Freshness is therefore a conservative age window, not proof of quote time. Legacy rows have unknown provenance and are intentionally not guessed. The market-anchored model still needs a chronological backtest against the model-only baseline (Brier score, log loss, calibration, coverage, league/market breakdown) before betting recommendations can be called accurate. No test suite or backtest was run during this repair pass.

## Market keep/demote recommendation from the production JSON

The artifact is `PRODUCTION`, trained on 9,952 rows. Its market evaluation is three-fold walk-forward OOS on 5,611 matches, `canonical_poisson_oos`, with calibration disabled. The JSON does not contain bookmaker returns, profit, ROI, or a staking backtest. The following Brier-skill figures are derived here against the constant base-rate forecast for each outcome; they indicate probability improvement, not profitability.

| Market group | JSON evidence | Direct odds in current feed | Recommendation |
|---|---:|---|---|
| 1X2 home / draw / away | n=5,611 each; Brier skill +9.2% / +0.8% / +8.5% | Yes | Keep as a core market; draw is materially weaker than home/away. |
| Double Chance 1X / X2 / 12 | Brier skill +8.5% / +9.2% / +0.8% | No | Keep as secondary model estimates; 12 adds little evidence. |
| Draw No Bet | n=4,202; Brier skill +13.7% | No | Keep as a secondary model market; highest relative probability skill, but no odds or ROI evidence. |
| Over/Under 2.5 | n=5,611; Brier skill +1.3% | Yes | Keep because it is directly priced and useful as an xG anchor; current historical model gain over base rate is small. |
| Over/Under 1.5 | n=5,611; Brier skill +0.9% | No | Keep optional; do not promote as a proven edge. |
| BTTS | n=5,611; Brier skill −0.2% | No | Demote from automatic “Bashiri Pick” consideration pending a better backtest/model. |
| Home/away team-goal lines | n=5,611; Brier skill ranges +3.2% to +6.5% | No | Keep as optional model markets, clearly labelled as estimates. |
| Correct Score | n=5,611; top-1 12.3%, top-3 32.2%, top-5 48.1%; multiclass log loss 2.94 | No | Keep only as ranked possible scores, not as a default single pick or a money-making claim. |

Product recommendation: keep the full market set available, but make 1X2 and O/U 2.5 the clearly sourced market-input core; show DNB/DC/team totals as model estimates; demote BTTS; keep Correct Score informational. Do not remove a market's stored data or model contract on the strength of these metrics. Prove any claimed betting edge with a separate time-ordered backtest using the actual price available when the pick was made, settled profit/ROI, bookmaker margin, pick coverage, and a fixed staking policy.

## Atlético de Madrid vs Valencia CF card audit

Docker fixture #4741 is scheduled for 2026-12-13 13:00 UTC. At the audit query, the current pre-match rows were 1X2 `1.31 / 5.23 / 8.92` and O/U 2.5 `1.64 / 2.17`, source `MARKET_AVERAGE`, retrieved at 08:23 UTC. De-vigged 1X2 inputs were home 71.56%, draw 17.93%, away 10.51%; O/U 2.5 over input was 56.96%.

Without market input, the production model predicted 1X at 84.5% (home 63.0%, draw 21.5%, away 15.5%). With the fresh odds, its xG fit changed from 1.9127/0.8234 to 2.2343/0.7311 and predicted 1X at 89.3% (home 71.6%, draw 17.7%, away 10.7%). The fit RMSE was 0.001698. The 89.3% is a model probability close to the no-vig 1X probability implied by the 1X2 market; the feed has no direct Double Chance price for 1X, so the card cannot calculate value or expected return for that selection.

The JSON's model-only OOS calibration bucket for Double Chance 1X at 80–90% contains 771 matches (mean prediction 84.0%, actual rate 86.4%). This is useful supporting evidence, but the specific market-anchored predictions have not been separately backtested. The current auto-pick score is probability-weighted, has no odds/EV input, and the engine returns `STRONG` whenever any candidate exists; it therefore identifies a model-ranked candidate, not a proven value bet. The prior ranking double-counted probability and data quality; the latest fix ranks on the probability-weighted evidence score once, removes arbitrary aggregate hit-rate/Brier adjustments, and reads evaluation data through the cached artifact. This corrects the duplicate weighting but does not establish an optimal cross-market selection rule or value bet. The card calls it a model estimate, removes the `HIGH` and “Uhakika Mkubwa Sana” claim, and states that probability is not certainty or profit.

The Bashiri Pick card uses the theme's espresso background (`--brand-charcoal`) with gold highlights and cream supporting text, following the user's revised color direction. Unlocked cards are disabled buttons because they have no click action; locked cards remain actionable.

## AI Pick settlement audit (2026-12-13)

`update_ai_pick_status()` originally settled only rows already marked `LIVE`. That relied on observing a transient live status during polling. The Docker database had 411 picks still `PENDING` for matches already marked `FINISHED`, all with final scores. The task now settles both `PENDING` and `LIVE` finished picks, locks each row and rechecks status before applying a result, and has a Redis overlap guard.

The repair settled those 411 picks: 341 `WON`, 70 `LOST`, and no `VOID`. A read-only reconciliation of all 555 terminal AI picks against their final scores found zero status mismatches and zero mismatches between `result` and `status`. There were 24 pending picks remaining, all for matches not yet finished at the query. Celery worker was restarted after confirming no active or reserved tasks; it has since begun processing scheduled work.

An exact-price value pick needs (1) an independently calibrated probability, (2) the real odds for the exact selection at pick time, and (3) a positive expected value after margin and uncertainty. Do not use market-anchored probabilities as evidence of an edge against the same market prices that produced them. For this fixture, the market-anchored 1X probability (89.3%) is effectively the market consensus (about 89.5% fair probability from 1X2); no 1X bookmaker price exists in this feed, so ROI for this particular pick cannot be calculated.

## AI Pick feed audit (2026-12-13)

The Docker database had 56 Premium picks (21 `ELITE`, 35 `STRONG`) and both the 3-minute Standard task and a daily 13:00 task enabled. The generator previously used one overlap lock for both feed types, so the daily task could be skipped while the frequent Standard pass held the lock. It also skipped Premium generation whenever any public `AI_PICK` card existed for the match, and generated public cards for Premium picks when it did run. The task now locks per feed, validates the feed name, only emits public cards for Standard, and only saves Premium selections already ranked `ELITE`. The daily task is now declared in `setup_celery_schedules.py`, so a fresh/reconciled schedule retains the existing 13:00 pass.

Existing historical Premium `STRONG` rows are retained for audit/settlement; this code change does not rewrite past outcomes. No dedicated Premium UI/API consumer was found in the feed path inspected, so Premium rows remain in the pick table and are not newly exposed as feed cards.

The prediction-source response also now carries `source_kind` through the Poisson fit; previously the provider provenance was dropped before reaching the dashboard and could be labelled unknown despite known market-average input. A later Docker DB query found 24 identified average rows and 60 legacy unknown rows per direct market, with 48 match-market keys holding both kinds. The identified average rows were newer than the unknown rows in this snapshot; the source ordering fix prevents a future stale average row from beating a fresher Bet365 quote.

## Files inspected

- `backend/entrypoint.sh`
- `backend/setup_celery_schedules.py`
- `backend/predictions/free_odds_service.py`
- `backend/predictions/free_odds_team_names.py`
- `backend/predictions/models.py`
- `backend/predictions/serializers.py`
- `backend/predictions/views.py`
- `backend/predictions/match_prediction.py`
- `backend/predictions/ml/poisson_model.py`
- `backend/predictions/services.py`
- `backend/predictions/tasks.py`
- `frontend/app/(main)/live-odds/page.tsx`
- `frontend/components/predictions/MatchOddsCard.tsx`

