# Bashiri App Cleanup Roadmap

## Direction

- One shared visual system across the whole app; no theme toggle.
- Brand blue replaces orange for primary actions and accents. Use a cool, muted sea-glass page background so warm sea-sand and cream cards stand apart; retain gold highlights, charcoal text, and semantic result colors: win green, draw blue, loss red.
- Use white text and icons on strong blue backgrounds. Keep charcoal text on cream and gold surfaces.
- Use warm gold/yellow selectively as a secondary accent, not as a replacement for primary blue: the selected Home navigation control uses a vivid gold circle with a navy icon/outline; a selected navigation item such as Analytics may use a dark charcoal surface with a bright gold icon and label. Compact contextual badges such as `REGULAR_SEASON` use a solid navy background with white text, matching the bottom-nav navy. Keep large surfaces light: the bottom-nav panel is the pale ivory `--surface-nav` (`#FBF7EB`), while `--surface-cream` (`#F0E1BF`) is noticeably deeper and should not be used as a broad page background.
- Preserve existing app behavior while removing visual inconsistencies, broken interactions, placeholder output, and responsive regressions.
- Palette source of truth: page `--surface-0` sea-glass (`#E8F0F2`), card `--surface-1` ivory (`#F3E9D2`), nav ivory `--surface-nav` (`#FBF7EB`), navy action `--brand-blue-strong` (`#24358F`) with white foreground, and selective gold `--brand-highlight` (`#FFD400`) with charcoal foreground. Keep semantic result/status colors and third-party brand colors intact.

## Execution rule

Do not move to the next phase until the current phase builds cleanly and its changed routes and controls pass the listed checks. Keep existing user work and unrelated backend changes untouched.

## Phases

### 0. Shared theme and contrast — COMPLETE

- Finish the shared blue, cream, gold, semantic, and foreground tokens.
- Audit shared navigation, buttons, cards, selectors, tabs, badges, loaders, dialogs, toasts, and floating controls.
- Check every strong-blue surface for white foreground contrast; retain dark foreground on yellow/gold surfaces.
- Verify selected bottom-navigation treatments against the supplied yellow/navy Home circle and dark/gold Analytics reference; use solid navy/white for compact `REGULAR_SEASON` context badges and keep broad surfaces as light as the bottom-nav ivory.
- **Gate:** lint/build pass; 360px and desktop smoke checks show readable controls and no horizontal overflow.

### 1. Match discovery and prediction creation — COMPLETE

- Routes: `/matches`, `/create`.
- Components: `BottomNav`, `DatePicker`, `BrandSelect`, `MatchOddsCard`, `GlassCard`, search/filter controls, match cards, empty/error/loading states.
- Preserve date and league selection, search, tabs, pagination/refresh, odds expansion, and navigation to a match.
- **Gate:** test selectors and tabs with mouse and keyboard; check 360, 390, 768, 1024, and 1440px.

### 2. Match hub and prediction flow — COMPLETE

- Routes: `/create/[matchId]`, `/create/[matchId]/overview`, `/create/[matchId]/predict`, `/match/[matchId]/overview`, `/match/[matchId]/track-record`, `/match/[matchId]/room`, `/match/[matchId]/mic`, `/match/[matchId]/mic/record`.
- Components: `MatchHubTabs`, form sequences, market rows, top pick, confidence legend, subscription sheet, saved-market controls.
- Preserve W/D/L meaning, market selection/save actions, premium gates, range selectors, room/mic navigation, and finished-match behavior.
- **Gate:** test all tabs, ranges, selectors, save/auth states, dialogs, and responsive layouts.

### 3. Home, feed, and media — IN PROGRESS

- Routes: `/home`, `/reels`, `/music`, `/mic`, `/contact`.
- Components: feed cards, video upload/trimmer/player, music controls, contact and floating action buttons.
- Audit loading, upload, playback, sharing, empty/error states, touch targets, and overlays that can cover content.
- **Gate:** verify navigation and primary media controls on mobile and desktop; remove visible dead controls and placeholder content.

### 4. Analytics and match data — NOT STARTED

- Routes: `/ai`, `/bashiri-pick-analytics`, `/high-confidence`, `/high-confidence-analytics`, `/history`, `/track-record`, `/weekly-summary`, `/evening-recap`, `/live-odds`, `/public-saved-markets`, `/saved-markets`.
- Components: charts, confidence indicators, prediction summaries, odds and saved-market cards.
- Preserve data semantics and authentication behavior; distinguish unavailable data from genuine zero/empty results.
- **Gate:** test filters, charts, tabs, save/unsave, loading/error/empty states, and narrow-screen overflow.

### 5. Leagues, teams, tips, and community — NOT STARTED

- Routes: `/leagues`, `/league/[leagueCode]`, `/team/[teamId]`, `/tips`, `/tips/[id]`, `/tips/create/[matchId]`, `/tips/leaderboard`, `/tips/tip-stars`, `/debates`, `/derby`, `/pulse`, `/review`, `/notifications`.
- Components: league/team cards, tip forms and cards, debates, badges, polls, notifications, and community actions.
- Preserve auth gates, submission flows, pagination, status colors, and existing data behavior.
- **Gate:** test forms, selectors, tabs, dialogs, and responsive layouts.

### 6. Account, settings, subscriptions, and system states — NOT STARTED

- Routes: `/login`, `/forgot-password`, `/onboarding`, `/profile`, `/profile/[username]`, `/profile/payment-history`, `/settings/*`, `/subscribe`, `/gamification`, `/error`, and not-found/offline states.
- Components: auth forms, settings controls, subscription sheets, profile actions, backend-status and recovery states.
- Check validation, keyboard access, readable contrast, retry flows, and responsive dialogs.
- **Gate:** test the full user-facing action path for each changed form or control.

### 7. Admin and final app-wide regression — NOT STARTED

- Routes: all `/admin/*` pages, including detail routes.
- Check shared shell consistency without changing admin permissions or workflows.
- Run a route-by-route responsive and interaction pass, then the production build and relevant test suites.
- **Gate:** no new lint/type/build failures, no unintended horizontal overflow, and no known placeholder or nonfunctional UI left in the audited scope.

## Current checkpoint

- Phase 0 is complete: shared blue/sea-glass/sea-sand/cream/gold tokens, semantic result colors, white-on-blue contrast, and the selected yellow bottom-navigation treatment passed the build and current-route browser checks.
- Phase 1 is complete: `/matches` and `/create` selectors, date and league filters, tabs, search, odds expansion, match navigation, and responsive layouts passed mouse/keyboard checks from 360px through 1440px. Search failures now surface instead of leaving a spinner, and Create match cards are keyboard accessible.
- Phase 2 is complete: match-hub and prediction routes passed the documented interaction and responsive checks, including market selection, premium gates, saved-market controls, and Mic Home/Away preselection. `/create/[matchId]/predict` maps locked 1X2, Double Chance, and Correct Score bars to green/blue/red without placeholder or probability text. Browser mocks verified the color mapping, keyboard opening of the PRO dialog, and no horizontal overflow at 360–1440px. Targeted ESLint, TypeScript, Mic API tests, and 61 prediction tests passed. The production build passed in an isolated Next.js dist directory without replacing the active port-3000 dev build.
- The prediction dashboard now distinguishes insufficient model data from service failures and exits the loader on an empty response. Browser mocks verified the generic failure state, retry recovery, and null-response handling. Saved-market save/unsave state was tested against mocked endpoints; no real saved-market records were changed.
- Match league and `REGULAR_SEASON` badges on both overview routes now use a solid navy background with white text, while the BottomNav panel uses the lighter `--surface-nav` ivory. The legacy `/create/[matchId]` route now validates IDs, handles unavailable overview data with a retry state, and uses typed API data. Browser mocks verified retry recovery, form/H2H range requests, navy badge colors, and no horizontal overflow at 360px.
- `/match/[matchId]/overview` now uses the shared sea-glass/cream theme and match-hub navigation, with a responsive tab grid and W/D/L-tinted form/history cards. The hard-coded Derby Poll was replaced with match-linked feed polls and honest loading/error/empty states; historical facts are calculated only from available head-to-head data.
- `/match/[matchId]/track-record` now uses the shared light theme, semantic recommendation/score colors, and responsive grouped market cards. Finished match 4723 passed browser checks at 360–1440px with no horizontal overflow; locked PRO markets still open the subscription dialog without exposing probabilities. Non-finished match 14776 correctly shows the backend's unavailable state.
- `/match/[matchId]/room` now uses the shared light theme, handles loading and API errors with retry, shows closed-room history without opening a socket, and limits live sockets to active rooms. The emoji control is functional, guest “Ingia kujiunga” links to `/login?tab=register` while saving the room as the return destination, and the immersive chat hides overlapping global controls. Watch Party passed browser checks at 360–1440px without horizontal overflow.
- `/match/[matchId]/mic` now uses the shared sea-glass and cream theme for the gallery, mood summary, filters, voting cards, and wait/error states. Full-screen mode is URL-driven, hides global controls, and retains video playback, reporting, and voting controls. The empty state and retry path were checked against the live backend; a browser-only mock verified populated cards, mood metrics, voting updates, and full-screen layout. Responsive checks at 360–1440px showed no horizontal overflow. Live match 12712 now has three reaction cards; card rendering is verified, but successful playback of the uploaded Cloudinary videos has not been confirmed.
- The Mic recording flow requires an explicit Home fans, Away fans, or Neutral choice and submits that selection; filter-specific empty states distinguish genuinely empty Home/Away results. Creating a reaction invalidates the relevant list and mood caches. Two recent posts on live match 12712 were stored as Neutral; after the user confirmed their intended sides, their tags were corrected to Home (id 10) and Away (id 11). API and browser checks then confirmed Wote=3, Home=1, Away=1, Neutral=1. Mocked upload tests confirmed that explicit Home/Away choices are sent correctly. Browser checks now confirm that Home/Away filter routes preselect the matching side after client navigation, users can change it, and Wote still requires an explicit choice.
- The light-mode page background is now cool sea-glass, distinct from the warm sea-sand/cream cards; shared loading labels use a high-contrast cream surface and charcoal text.
- Browser smoke checks also observed a server-provided Create hero image URL returning 404; the failed image is currently omitted rather than shown as a placeholder. Revisit this asset source during the media/assets audit.
- Phase 3 is now in progress: begin the `/home`, `/reels`, `/music`, `/mic`, and `/contact` media/feed audit. Keep Phase 4 and later phases in order.
- Phase 3 audit found that `globals.css` still provides the original dark palette while the new palette lives in `bashiri-theme.css`; changing the global tokens now would make unrevised white-on-dark content unreadable. Migrate each route and its shared cards to the existing tokens first, then consider removing legacy globals only after the remaining roadmap routes are covered. The new `.bashiri-light-page` scope opts reviewed pages into the palette without altering other routes.
- Initial Phase 3 color pass moved `/contact` and `/mic` from black/white surfaces to sea-glass/ivory/navy; WhatsApp and Instagram brand colors remain intact. `/reels` and `/music` now use the same light page and card surfaces, with navy/white reserved for the music hero and Reels media player, and gold kept as the secondary highlight. Browser and responsive checks are still pending.
- `/home`'s social reel preview now distinguishes loading, genuine empty results, and API failures with retry. The Docker API currently returns a genuine empty list for the preview. The Home screenshot also exposed hard-coded Live Odds symbols (`LIVE`, `$`, `%`) and stale dark styling that need replacing with honest data/empty states and the shared palette.
- `/home` and `/create` consume live hero slides; two Cloudinary image URLs returned 404 (automatic TOP_PICK and custom DID_YOU_KNOW) while the PRO slide loaded. The asset source still needs correction; do not replace these with fabricated images.
- All four bundled MP3s exist in `frontend/public/music`, and the local dev server returned HTTP 200 for each track. Earlier `ERR_ABORTED` messages occurred during navigation and do not establish missing files or failed playback.
- `/home` still needs the main palette migration and honest High Confidence / Live Odds data states. Its reel preview already distinguishes loading, genuine empty results, and API failures with retry.
