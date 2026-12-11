"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getMatchAnalysis, type MatchAnalysis } from "@/lib/api/predictions";
import { useAuthStore } from "@/stores/auth.store";
import { AnalysisMarketRow } from "@/components/predictions/AnalysisMarketRow";
import { SubscriptionSheet } from "@/components/predictions/SubscriptionSheet";
import { MatchHubTabs } from "@/components/match-hub/MatchHubTabs";
import { DerbyThemeProvider } from "@/components/match-hub/DerbyThemeProvider";
import { FootballFieldLoader } from "@/components/ui/Skeleton";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";

export default function MatchTrackRecordPage() {
  const params = useParams();
  const router = useRouter();
  const matchId = Number(params.matchId);
  const [analysis, setAnalysis] = useState<MatchAnalysis | null>(null);
  const [showSub, setShowSub] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const isSubscriptionActive = useAuthStore((s) => s.user?.is_subscription_active ?? false);
  const prevSubscriptionActive = useRef(isSubscriptionActive);

  useEffect(() => {
    let cancelled = false;
    const loadTimeout = window.setTimeout(() => {
      if (!Number.isFinite(matchId) || matchId <= 0) {
        setError("Kitambulisho cha mechi si sahihi.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      getMatchAnalysis(matchId)
        .then((response) => {
          if (!cancelled) setAnalysis(response);
        })
        .catch((loadError) => {
          if (!cancelled) {
            setError(loadError instanceof Error ? loadError.message : "Uchambuzi haupatikani bado.");
          }
          console.error("Failed to load match track record:", loadError);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimeout);
    };
  }, [matchId, retryKey]);

  useEffect(() => {
    if (isSubscriptionActive && !prevSubscriptionActive.current) {
      let cancelled = false;
      const refreshTimeout = window.setTimeout(() => {
        setRefreshError(null);
        getMatchAnalysis(matchId)
          .then((response) => {
            if (!cancelled) setAnalysis(response);
          })
          .catch((refreshFailure) => {
            if (!cancelled) setRefreshError("Imeshindwa kusasisha masoko ya PRO. Jaribu tena.");
            console.error("Failed to refresh match track record after subscription:", refreshFailure);
          });
      }, 0);
      prevSubscriptionActive.current = isSubscriptionActive;

      return () => {
        cancelled = true;
        window.clearTimeout(refreshTimeout);
      };
    }
    prevSubscriptionActive.current = isSubscriptionActive;
  }, [isSubscriptionActive, matchId]);

  if (loading) {
    return (
      <div className="create-flow-page mx-auto max-w-5xl px-4 pt-safe pt-6 sm:px-5">
        <FootballFieldLoader />
      </div>
    );
  }

  if (error) {
    return (
      <div className="create-flow-page mx-auto max-w-5xl px-4 pt-safe pt-6 text-center sm:px-5">
        <div className="rounded-2xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] p-5">
          <p role="alert" className="text-sm text-[var(--status-danger)]">{error}</p>
          <button
            type="button"
            onClick={() => setRetryKey((value) => value + 1)}
            className="mt-4 min-h-11 rounded-xl bg-[var(--brand-blue)] px-4 py-2 text-sm font-bold text-white"
          >
            Jaribu tena
          </button>
        </div>
      </div>
    );
  }

  if (!analysis) return null;

  const { ai_scorecard, ai_recommendation, actual_score, expected_goals, match } = analysis;
  const scoreColor = ai_scorecard.correct >= 6
    ? "var(--status-success)"
    : ai_scorecard.correct >= 3
      ? "var(--status-warning)"
      : "var(--status-danger)";
  const recommendationTone = ai_recommendation.status === "NO_STRONG_PICK"
    ? "info"
    : ai_recommendation.was_correct === true
      ? "success"
      : "danger";
  const recommendationColor = `var(--status-${recommendationTone})`;
  const recommendationSurface = `var(--status-${recommendationTone}-soft)`;
  const recommendationWasCorrect = ai_recommendation.was_correct === true;
  const actualOutcomeTone = actual_score.home === actual_score.away
    ? "info"
    : actual_score.home > actual_score.away
      ? "success"
      : "danger";
  const actualOutcomeColor = `var(--status-${actualOutcomeTone})`;
  const homeMarkets = analysis.markets.filter((market) => market.key.startsWith("HOME_GOALS"));
  const awayMarkets = analysis.markets.filter((market) => market.key.startsWith("AWAY_GOALS"));
  const fullMatchMarkets = analysis.markets.filter(
    (market) => !market.key.startsWith("HOME_GOALS") && !market.key.startsWith("AWAY_GOALS"),
  );
  const marketSections = [
    { title: "Home", teamName: match.home_team.name, crestUrl: match.home_team.crest_url, markets: homeMarkets },
    { title: "Away", teamName: match.away_team.name, crestUrl: match.away_team.crest_url, markets: awayMarkets },
    { title: "Full Match", teamName: "Overall Markets", crestUrl: null, markets: fullMatchMarkets },
  ];

  return (
    <DerbyThemeProvider matchId={matchId}>
      <div className="create-flow-page">
        <div className="mx-auto max-w-3xl px-4 pt-safe pt-6 sm:px-5">
          <div className="mb-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Rudi nyuma"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]"
            >
              <ArrowLeft size={20} />
            </button>
          </div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--border-2)] bg-[var(--brand-blue-soft)] px-3 py-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-2)]">{match.league.name}</span>
          </div>
          <h1 className="mb-3 text-xl font-black leading-tight text-[var(--brand-charcoal)] sm:text-2xl">
            {match.home_team.name} <span className="rounded-lg bg-[var(--brand-highlight)] px-2 py-1">{actual_score.home} - {actual_score.away}</span> {match.away_team.name}
          </h1>
        </div>

        <div className="mx-auto max-w-3xl">
          <MatchHubTabs matchId={matchId} active="predict" isFinished />
        </div>

        <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-5">
          {refreshError && (
            <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] p-3">
              <p className="text-sm text-[var(--status-danger)]">{refreshError}</p>
              <button
                type="button"
                onClick={() => setRetryKey((value) => value + 1)}
                className="min-h-11 rounded-xl bg-[var(--brand-blue)] px-4 py-2 text-xs font-bold text-white"
              >
                Jaribu tena
              </button>
            </div>
          )}

          <div
            className="mb-5 rounded-3xl border p-4 sm:p-5"
            style={{
              background: `color-mix(in srgb, ${recommendationColor} 10%, var(--surface-1))`,
              borderColor: `color-mix(in srgb, ${recommendationColor} 30%, var(--surface-1))`,
            }}
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-3)]">Bashiri Pick</p>
              <span
                className="rounded-full px-2 py-1 text-[10px] font-black uppercase tracking-widest"
                style={{ background: recommendationSurface, color: recommendationColor }}
              >
                {ai_recommendation.status === "NO_STRONG_PICK" ? "No Pick" : recommendationWasCorrect ? "Sahihi" : "Sio sahihi"}
              </span>
            </div>

            {ai_recommendation.status === "NO_STRONG_PICK" ? (
              <p className="text-sm text-[var(--text-2)]">{ai_recommendation.reason}</p>
            ) : (
              <>
                <p className="mb-1 text-2xl font-black text-[var(--text-1)]">{ai_recommendation.option_label}</p>
                <p className="mb-2 text-xs text-[var(--text-2)]">{ai_recommendation.market_label}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-2)]">
                  <span>Uhakika: {ai_recommendation.confidence}%</span>
                  <span>{ai_recommendation.tier || "STRONG"}</span>
                </div>
              </>
            )}
          </div>

          <div
            className="mb-5 rounded-3xl border p-6 text-center"
            style={{
              background: `color-mix(in srgb, ${scoreColor} 10%, var(--surface-1))`,
              borderColor: `color-mix(in srgb, ${scoreColor} 30%, var(--surface-1))`,
            }}
          >
            <p className="mb-2 text-xs font-black uppercase tracking-widest" style={{ color: scoreColor }}>Bashiri Track Record</p>
            <p className="text-4xl font-black" style={{ color: scoreColor }}>{ai_scorecard.correct}/{ai_scorecard.total}</p>
            <p className="mt-1 text-xs text-[var(--text-2)]">Masoko AI Iliyopata Sahihi</p>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 text-center shadow-[var(--card-shadow)]">
              <p className="text-[10px] text-[var(--text-3)]">AI Ilitegemea</p>
              <p className="text-lg font-black text-[var(--text-1)]">{expected_goals.home_xg} - {expected_goals.away_xg}</p>
            </div>
            <div className="rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 text-center shadow-[var(--card-shadow)]">
              <p className="text-[10px] text-[var(--text-3)]">Halisi</p>
              <p className="text-lg font-black" style={{ color: actualOutcomeColor }}>{actual_score.home} - {actual_score.away}</p>
            </div>
          </div>

          {marketSections.map((section) => section.markets.length > 0 && (
            <section key={section.title} className="mb-6">
              <div className="mb-3 flex flex-wrap items-center gap-3 border-b border-[var(--border-2)] pb-2">
                <h2 className="text-lg font-black text-[var(--brand-blue-strong)] sm:text-xl">{section.title}</h2>
                {section.crestUrl && (
                  <Image src={section.crestUrl} alt="" width={24} height={24} unoptimized className="h-6 w-6 object-contain" />
                )}
                <span className="text-sm font-semibold text-[var(--text-2)]">{section.teamName}</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {section.markets.map((market) => (
                  <AnalysisMarketRow key={market.key} market={market} onLockedClick={() => setShowSub(true)} />
                ))}
              </div>
            </section>
          ))}

          <p className="mt-5 text-center text-xs text-[var(--text-3)]">
            Uchambuzi huu unakusaidia kuelewa mwenendo wa mechi. Tumia taarifa hizi kwa burudani na uamuzi wako binafsi.
          </p>
        </div>
      </div>

      <SubscriptionSheet isOpen={showSub} onClose={() => setShowSub(false)} />
    </DerbyThemeProvider>
  );
}
