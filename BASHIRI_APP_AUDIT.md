# Bashiri application audit

Updated: 2026-12-13

This is an ongoing audit log. The odds pipeline review and model/product recommendations are in [BASHIRI_ODDS_PIPELINE_AUDIT.md](BASHIRI_ODDS_PIPELINE_AUDIT.md).

## Confirmed issues fixed

### AI Pick generation and settlement

- AI Pick settlement now handles both `PENDING` and `LIVE` picks when a match is finished. The Docker database had 411 pending picks attached to finished matches; all 411 were settled and reconciled against final scores with no remaining status/result mismatches. See the odds audit for the full counts and verification details.
- `STANDARD` and `PREMIUM` generation now use separate overlap locks. Premium only accepts `ELITE` picks and no longer creates public feed cards. The 56 historical Premium picks included 35 `STRONG` picks; those records were retained and not rewritten.
- The daily 13:00 `Generate Daily AI Picks` schedule is now declared in `setup_celery_schedules.py` and was reconciled in Docker. This makes the existing Premium generation pass reproducible from source.
- No Premium API or UI consumer was found in the inspected feed path. Premium picks are stored in `AIPick`, but the user-facing gated presentation still needs a product/API audit before this can be considered a complete Premium feature.

### Tip settlement and tipster counters

- `verify_tips_task` now locks each pending tip and applies the tip status, performance counters, streak/form, gamification updates, and user summary in one transaction. WebSocket broadcasts run after commit, so a channel failure cannot leave the tip partly settled. The task also has a Redis overlap guard.
- Settlement no longer increments `TipPerformance.total_tips`; creation already increments that lifetime submission count. Tipster-score sample size now uses settled wins + losses, excluding pending and void tips.
- Recent form is rebuilt from the most recent 10 settled, non-void tips, ordered by match kickoff. Current and best streaks are recalculated in kickoff order instead of depending on Celery processing order. DNB pushes/voids do not affect those denominators or streaks.
- All-time leaderboard eligibility and its sample-size score now use settled wins + losses, not lifetime submissions that may still be pending or void. Market and league denominators also use resolved outcomes only.
- Staff deletion now decrements the tip author's `User.tip_count` under a row lock, rather than the staff account's count.
- Docker DB currently has one tipster performance row and 7 retained settled tips (5 correct, 2 incorrect), while `total_tips` is 12. Tips can be deleted, and there is no audit trail for deleted tips, so this historical total cannot be safely rebuilt from current rows; no data repair was applied.
- Worker code was reloaded after confirming no active/reserved tasks. It registered `tips.tasks.verify_tips_task`, returned `pong`, and Django system check and Python compilation passed.

### Match navigation and prediction loading

- Runtime inspection of `/matches` showed fixtures loading. Opening Atlético de Madrid vs Valencia CF rendered the match Overview, and its Predict tab rendered all expected prediction sections without browser console errors.
- The prediction page now aborts an in-flight request when the match ID changes, clears the previous match's dashboard while the new one loads, and avoids surfacing errors from intentionally aborted requests. The API request still has a 30-second timeout.
- Verification run: `pnpm exec tsc --noEmit` passed; Docker `manage.py check` passed; Python compilation for the changed task/schedule files passed; `git diff --check` passed (only line-ending notices were printed).

## Still in progress

- Continue auditing backend settlement, fixture synchronization, and frontend match routes for confirmed logic errors. Do not treat one successful browser session as proof that every route or network failure path works.
- Review the Premium subscription contract and add a gated consumer only after its intended user flow is clear. Current generator changes prevent unsupported Premium rows from leaking through public cards.
- Historical odds-anchored recommendation performance still requires a chronological backtest; see the odds audit.

### Tip creation and fixture outcome handling

- Tip creation is guarded by a database unique constraint on user + match + market + selection, closing the race where simultaneous requests could pass serializer validation and create duplicates. Creation and lifetime counters run atomically; a uniqueness collision returns a friendly validation error. Existing Docker rows had no duplicate tips when inspected. Migration `tips.0009` is applied.
- Fixture sync now recognizes `EXTRA_TIME`, `PENALTY_SHOOTOUT`, and `AWARDED`. Unknown provider statuses are rejected and logged instead of silently resetting fixtures to `SCHEDULED`.
- Match rows now retain regulation-time scores separately from provider full-time scores. Settlement, team form, Elo history, analysis and AI track record use regulation score when available; scoreboards and recap display retain full-time score. Migrations `predictions.0019` and `0020` are applied. Official provider status/score semantics: [status lookup](https://docs.football-data.org/general/v4/lookup_tables.html), [overtime score fields](https://docs.football-data.org/general/v4/overtime.html).
- Cancelled fixtures now void pending UserTips, AIPicks, Bashiri snapshots and High Confidence snapshots; stale High Confidence cards are removed. Postponed fixtures remain pending for rescheduling.
- `py_compile`, Django `manage.py check`, migration drift check, and `git diff --check` passed after these changes. Celery worker ping succeeded; a `sync_recently_finished_matches` task was active during inspection, so worker restart was deferred until it finishes.

### Tip API privacy and filtering

- Tip detail previously returned a shared cached response before checking PRIVATE/FOLLOWERS visibility. It also cached the request-specific `user_vote`, which could expose another account's vote. Visibility checks now happen first; authenticated requests bypass shared detail cache, and only anonymous requests to PUBLIC tips use it.
- The public tips list previously accepted a `status` query parameter but always queried PENDING. It now validates the requested status and filters by it. `following` filtering now requires authentication and skips the shared list cache to avoid mixing different users' follow lists.
- Python compilation and Django system checks passed; no database migration was needed.
- Follow-up match-page inspection found `getTipsByMatch(matchId)` sent `?match=...`, but `TipListView` ignored that parameter and returned unfiltered public tips. The endpoint now validates and applies the match ID. List-cache keys now include match, status, limit and offset so filtered/paginated responses cannot share the first page's cache entry.
- No active public tips were present in the local DB for a populated live endpoint check. Code compilation and Django system check passed.
- `page_size` is now parsed and bounded to 1–100 and is used as the actual LimitOffsetPagination default; explicit `limit` is capped at 100. This prevents a misleading/ignored page-size parameter and unbounded list responses.
- Tip PUT now invalidates its cached detail response so an edit is reflected immediately rather than waiting for the five-minute cache expiry.

## Track Record integrity correction (2026-12-13)

The daily `generate_ai_track_record_snapshot` previously reran the current production model over all finished database matches, then called that all-history accuracy. The model artifact's training data runs through 2026-12-09, so this retrospective calculation leaks training outcomes into the published score. It also counted every possible market's highest-probability outcome, not just picks the app actually showed.

The task now reports only settled `BashiriPickSnapshot` records captured on or before kickoff, grouped by the exact saved market/selection and league. The rolling weekly trend and low-confidence successful calls use the same eligible snapshot set. A match view opened after kickoff no longer creates a new record that could masquerade as a pre-match pick. Existing late-created snapshots are retained, but are excluded from the published denominator.

Docker evidence before rebuild: 211 snapshots were settled (`WON`/`LOST`), of which 47 were created after kickoff. Rebuilt current snapshot: 164 eligible settled pre-kickoff picks, 5 market keys, 8 leagues; the sum of market sample sizes is exactly 164. Current values include 135 WON / 29 LOST (82.3% overall across this market mix), which must not be compared directly to a uniform-market or betting ROI benchmark. Bashiri Pick's independent test-set model/market benchmark remains in `BASHIRI_ODDS_PIPELINE_AUDIT.md`.

Django checks and Python compilation passed; frontend `pnpm exec tsc --noEmit` passed. The new snapshot was generated and persisted in Docker. Celery worker was responsive, but `sync_recently_finished_matches` was active during the latest inspection, so worker restart is deferred until that task exits.

### Track Record presentation and analytics route

- The Track Record page called `/predictions/ai-analytics/`, but there is no such URL in `predictions/urls.py`; its recent-pick section therefore always failed and was silently hidden. It now calls the implemented `/predictions/bashiri-pick-analytics/` endpoint, follows the selected league, and uses the endpoint's actual 30-day summary/market schema. Removed Standard/Premium toggles because this snapshot endpoint has no feed dimension; they previously changed nothing useful.
- Bashiri analytics now excludes snapshots created after kickoff, supports league name/code/poisson key, and keeps VOID/push out of the win/loss accuracy denominator while counting terminal voids in settled totals. Streak order is deterministic by kickoff and match ID.
- The UI labels the statistic as hit-rate and states it is not betting ROI. Frontend TypeScript check, Python compilation, Django system check and migration drift check passed.

### Public prediction analytics guardrails

- Both public Bashiri Pick and High Confidence analytics previously accepted malformed confidence filters (which could raise 500s), unknown range values, arbitrary custom date spans, future dates, and reversed dates. A maliciously long custom range also drove one or more DB queries for every day. Inputs are now validated, ranges are capped to 366 calendar days, and each endpoint uses scoped throttling (240 requests/hour per anonymous identity).
- Both analytics now exclude snapshots created after kickoff, accept league name/code/poisson key, and aggregate daily trend in one DB query instead of issuing several queries per day. Confidence bands have contiguous boundaries, so values such as 79.95 are not dropped.
- High Confidence streak reporting previously returned the maximum run in its time window as `current_streak`; it now computes current and best streak separately in kickoff order. VOID is included in terminal totals and excluded from win/loss accuracy.
- Python compilation, Django system checks, migration drift check and frontend TypeScript check passed. No test suite was run.

### Recommendation ranking follow-up

- `get_market_evaluation()` now reads the model artifact through cached `load_models()` instead of reopening/parsing the 411 KB JSON for every market option. A match recommendation considers many options, so that repeated disk I/O was unnecessary.
- Removed small confidence boosts/penalties derived from aggregate hit rate versus mean probability and absolute Brier score. Those aggregate metrics were not comparable across markets with different outcome base rates, and the artifact explicitly has calibration disabled.
- Fixed duplicated weighting in recommendation ranking: the confidence/evidence score already included probability and data quality, but the old final score multiplied by probability and data quality again. The final rank now uses that score once.
- This is still a “highest model-estimated probability with evidence adjustments” choice, not a validated value bet. Without verified odds for the selected market and out-of-sample calibration, a displayed probability is not proof of reliability or profit. The UI labels the figure as a model estimate; the separate ELITE/STRONG tier thresholds still need validation before those labels can be treated as calibrated grades.

### Floating controls

- WhatsApp and review floating buttons share a draggable container on the main app layout. Users can drag the pair anywhere within the viewport; the position is clamped to the visible screen and saved locally, restored on reload, and adjusted when the viewport resizes. Keyboard arrows move it, Shift+arrows move farther, and Home resets it. The floating group is hidden in focused AI, match-room, and full-screen Mic views.

### Legacy home route

- The earlier browser log showed `GET /dashboard 404`. Current frontend routes included `/admin/dashboard` and `/home`, but no member-facing `/dashboard` route. Added a Next.js redirect from `/dashboard` to `/home`, keeping the admin dashboard distinct at `/admin/dashboard`.
- Runtime verification: the running Next.js server served `/dashboard` with its `NEXT_REDIRECT;replace;/home;307` payload; `/home` returned 200. Frontend TypeScript check passed.

### Live/finished match status stability (2026-12-13)

- Runtime reproduction of the `/matches?tab=live` issue found Lazio–Roma first stored as `LIVE` with a 1–1 score, then overwritten by a provider poll to `SCHEDULED` with both scores cleared. Atlético–Valencia remained `LIVE`, which made the live tab appear to alternate between one match and the other. Provider responses may be stale or incomplete; polling must not move a match backward from LIVE to SCHEDULED or erase an observed score when the new payload omits scores.
- Added shared status-transition validation to fixture sync, quick live sync, and recently-finished sync. Finished matches cannot return to scheduled/live states; a stale response cannot downgrade a live match; postponed/rescheduled and cancellation transitions remain supported. Score pairs are preserved when an update supplies no complete pair. Sync updates lock and re-read the current DB row before applying state.
- The live endpoint now reads the small active list directly rather than serving a 60-second cached snapshot. Live match odds cards now say “Mechi LIVE · bei za kabla ya kickoff” to distinguish match status from the pre-match-only odds source.
- Finished-results data audit in Docker: 11,908 rows marked FINISHED, zero missing either full-time score, zero future-kickoff finished rows. The finished list now validates pagination (`limit` 1–100; nonnegative integer `offset`) and responds 400 for invalid values rather than raising 500.
- The fixtures-by-date endpoint now returns only future `SCHEDULED` matches (it previously included already-live/finished fixtures when the selected date matched); its cache key was versioned and pagination is bounded. Runtime check for 2026-12-13 returned scheduled future fixtures only; invalid pagination returned 400.
- Match list and prediction creation cards now share one expanded-odds selection, so expanding a different card closes the previous one. Standalone odds cards remain independently controllable.
- Backend reconnect overlay contrast was corrected: heading, message, retry status, and icon now use light cream colors against the dark overlay.
- Data-quality backlog: 74 past-kickoff matches remain stored as `SCHEDULED` (39 Eredivisie, 32 Primeira Liga, 2 Ligue 1, 1 Bundesliga). Kickoff time alone cannot distinguish a completed match from a postponement, so no statuses were fabricated. These require authoritative provider status/results reconciliation.

### Match Overview H2H runtime regression (2026-12-13)

- `/api/predictions/matches/4741/overview/` returned 500 because `head_to_head()` serialized `home_score`/`away_score` without assigning either variable in its match loop.
- Fixed the loop to read each finished match's 90-minute outcome score (with model-property fallback to stored scores), compute its result, and omit rows missing either score.
- Verified the same Docker endpoint now returns HTTP 200 and the overview JSON; Python compilation, Django system check, and `git diff --check` passed.

## Home feed, debates and Home services (2026-12-13)

- Reproduced the debate result delay: vote POST returned only the saved vote, while `DebateCard` expected `tallies` in the response and fell back to the old card data. Poll totals in `Card.data` were also denormalized and updated by read/modify/write, allowing concurrent votes to overwrite a count. Vote POST now locks the card, inserts one vote per account, derives the tallies from `PollVote`, reconciles the denormalized totals, and returns the fresh tallies/count/user vote. Poll and debate cards apply those results immediately.
- The Home feed and debate list were explicitly fetched with `skipAuth`, so logged-in users could not receive `user_vote`; a refresh therefore forgot their selection until the server rejected another vote. Feed GET now sends optional auth, and serialization adds vote totals and the requesting user's choice with grouped queries. A read-only runtime check with a temporary access token for an existing voter confirmed their saved choice appeared in `/api/feed/` (HTTP 200) with current tallies.
- Feed smart refresh previously prepended new cards but never replaced existing card data. It now merges updates into existing cards, and request versioning prevents stale overlapping refreshes from overwriting a newer Home refresh. Pull-to-refresh now reloads the feed, high-confidence cards, reels preview and notification count.
- Debate close handling used different meanings for `is_closed` (admin result resolved) and `voting_closed` (deadline passed). Open/closed debate listings and Pulse counts now respect either flag; the expiry task no longer reprocesses already expired debates each minute. The debate UI reports either kind of closure and handles debates missing a deadline without rendering `NaN`.
- Home search now ignores stale results when the query changes and presents a retry message after an API failure instead of remaining stuck on “Searching”. Pull refresh logs notification errors without interrupting feed refresh. The review prompt now waits for a signed-in user, and carries a selected star rating into the review page.
- The prediction guide modal now uses the Bashiri cream/charcoal/gold palette with stronger card separation, icon contrast and a high-contrast gold action button.
- Database snapshot during audit: 135 active cards in the recent 3-day feed window, 3 active debates (1 open to voting, 2 voting closed), 15 active poll cards and 9 stored votes. No active debates were missing `closes_at`. The feed pagination cap is 200 and currently exceeds the observed 3-day feed count by 65 cards.
- Runtime checks returned HTTP 200 for Hero slides, Home feed, open debates, high-confidence cards, reel preview, command search and Pulse summary. TypeScript, Python compilation, Django system check and `git diff --check` passed. No test suite was run.

### Profile readability and TipCard hydration follow-up (2026-12-13)

- Public profile cover text previously used dark theme text colors over a photo, making “Profaili / Performance analytics & tips” difficult to read. The label now sits in a dark translucent cream/gold bordered panel with light text.
- Public profile accuracy, tip-count, streak, level, XP, badges and performance-stat cards used near-black gradients with dark theme text or low-contrast unfilled surfaces. They now use clear cream/gold, green, red, violet and blue tints with matching dark text and distinct borders.
- TipCard rendered a `div` score badge inside a `p`, producing React's invalid nesting warning and hydration error on profile tips. The username row is now a `div`, so its badge markup is valid.
- Prediction guide modal and review prompt/rating carry-over were also updated during this Home/Profile audit. Frontend TypeScript and `git diff --check` passed. Celery worker returned `pong` after a safe restart while idle.
