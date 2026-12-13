"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { getMatchDashboard, Dashboard, type Market } from "@/lib/api/predictions";
import { useTicketStore } from "@/stores/ticket.store";
import { useAuthStore } from "@/stores/auth.store";
import { MarketRow } from "@/components/predictions/MarketRow";
import { TopPickCard } from "@/components/predictions/TopPickCard";
import { ConfidenceLegend } from "@/components/predictions/ConfidenceLegend";
import { ProbabilitySourceBadge } from "@/components/predictions/ProbabilitySourceBadge";
import { SubscriptionSheet } from "@/components/predictions/SubscriptionSheet";
import { FootballFieldLoader } from "@/components/ui/Skeleton";
import { Ticket, ArrowRight, ArrowLeft, Trophy, RefreshCw } from "lucide-react";
import { MatchHubTabs } from "@/components/match-hub/MatchHubTabs";
import { DerbyThemeProvider } from "@/components/match-hub/DerbyThemeProvider";
import Image from "next/image";

export default function PredictDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const matchId = Number(params.matchId);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [showSub, setShowSub] = useState(false);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const isSubscriptionActive = useAuthStore((s) => s.user?.is_subscription_active ?? false);
  const prevSubscriptionActive = useRef(isSubscriptionActive);

  const loadDashboard = useCallback(async (signal?: AbortSignal) => {
    if (!Number.isFinite(matchId) || matchId <= 0) {
      setPredictionError("Kitambulisho cha mechi si sahihi.");
      return;
    }

    try {
      setPredictionError(null);
      const data = await getMatchDashboard(matchId, signal);
      if (signal?.aborted) return;
      if (!data || !data.match || !Array.isArray(data.markets) || !data.top_pick) {
        throw new Error("prediction-dashboard-unavailable");
      }
      setDashboard(data);
    } catch (error: unknown) {
      if (signal?.aborted) return;
      console.error("Failed to load dashboard:", error);
      const message = error instanceof Error ? error.message : "";
      if (message.toLowerCase().includes("insufficient data")) {
        setPredictionError("AI Prediction bado haipatikani kwa mechi hii — timu haina data ya kutosha.");
      } else if (message === "backend-unreachable") {
        setPredictionError("Huduma ya prediction haipatikani kwa sasa. Hakikisha backend inapatikana, kisha ujaribu tena.");
      } else {
        setPredictionError("Imeshindwa kupakia prediction kwa sasa. Jaribu tena.");
      }
    }
  }, [matchId]);

  const ticketPicks = useTicketStore((state) => state.picks);
  const addToTicket = useTicketStore((state) => state.add);
  const removeFromTicket = useTicketStore((state) => state.remove);
  const ticketCount = ticketPicks.length;

  useEffect(() => {
    const controller = new AbortController();
    setDashboard(null);
    setPredictionError(null);
    const loadTimeout = window.setTimeout(() => {
      void loadDashboard(controller.signal);
    }, 0);

    return () => {
      window.clearTimeout(loadTimeout);
      controller.abort();
    };
  }, [matchId, loadDashboard, retryKey]);

  useEffect(() => {
    if (isSubscriptionActive && !prevSubscriptionActive.current) {
      loadDashboard();
    }
    prevSubscriptionActive.current = isSubscriptionActive;
  }, [isSubscriptionActive, loadDashboard]);

  /** Add a market to the Bashiri ticket using Bashiri's pick (or its strongest option). */
  function handleSaveMarket(marketKey: string) {
    setActionError(null);
    const market = dashboard?.markets.find((m: Market) => m.key === marketKey);
    if (!market || !dashboard) return;
    const priced = market.options.filter((o) => typeof o.prob === "number");
    const option = priced.find((o) => o.key === market.ai_pick) ?? [...priced].sort((a, b) => (b.prob ?? 0) - (a.prob ?? 0))[0];
    if (!option || option.prob === null) {
      setActionError("Soko hili halina asilimia bado — fungua PRO au chagua soko lingine.");
      return;
    }
    addToTicket(
      {
        matchId,
        matchLabel: `${dashboard.match.home_team.name} vs ${dashboard.match.away_team.name}`,
        marketLabel: market.label,
        pickLabel: option.label,
        prob: option.prob,
        odds: null,
        source: "bashiri",
        kickoff: dashboard.match.kickoff_at ?? null,
      },
      market.key,
    );
  }

  function handleUnsaveMarket(marketKey: string) {
    removeFromTicket(`${matchId}:${marketKey}`);
  }

  if (predictionError) {
    return (
      <div className="create-flow-page px-4 pt-safe pb-8 sm:px-5" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
        <div className="flex items-center gap-3 mb-6">
          <button type="button" onClick={() => router.back()} aria-label="Rudi nyuma" className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)]">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-black text-[var(--brand-blue-strong)]">Prediction</h1>
        </div>
        
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--border-gold)] bg-[var(--surface-1)] p-6 text-center shadow-[var(--shadow-surface)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--brand-orange-soft)]">
            <Trophy size={32} className="text-[var(--brand-orange-strong)]" />
          </div>
          <h2 className="mb-3 text-lg font-bold text-[var(--brand-blue-strong)]">
            AI Prediction Haipatikani
          </h2>
          <p className="mb-6 text-sm text-[var(--text-2)]">
            {predictionError}
          </p>
          <button
            type="button"
            onClick={() => setRetryKey((value) => value + 1)}
            className="mb-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-gold)] bg-[var(--brand-orange-soft)] py-3 font-bold text-[var(--brand-orange-strong)] transition-all"
          >
            <RefreshCw size={16} /> Jaribu tena
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            className="min-h-11 w-full rounded-xl bg-[var(--brand-orange)] py-3 font-bold text-[var(--brand-on-primary)] transition-all"
          >
            Rudi Nyuma
          </button>
        </div>
      </div>
    );
  }

  if (!dashboard) return <div className="create-flow-page px-4 pt-safe pt-6"><FootballFieldLoader /></div>;
  const isFinished = dashboard.match.status === "FINISHED";

  // Categorize markets by team/full match
  const homeMarkets = dashboard.markets.filter(m => m.key.startsWith("HOME_GOALS"));
  const awayMarkets = dashboard.markets.filter(m => m.key.startsWith("AWAY_GOALS"));
  const fullMatchMarkets = dashboard.markets.filter(m => 
    !m.key.startsWith("HOME_GOALS") && !m.key.startsWith("AWAY_GOALS")
  );

  return (
    <DerbyThemeProvider matchId={matchId}>
      <div className="create-flow-page min-h-dvh">
        <div className="pb-4 pt-safe" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex min-w-0 flex-1 items-center gap-3 px-4 sm:px-5">
              <button type="button" onClick={() => router.back()} aria-label="Rudi nyuma" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)]">
                <ArrowLeft size={20} />
              </button>
              <h1 className="min-w-0 truncate text-xl font-black text-[var(--brand-blue-strong)]">
                {dashboard.match.home_team.name} vs {dashboard.match.away_team.name}
              </h1>
            </div>
            <button type="button" onClick={() => router.push('/saved-markets')}
              aria-label="Fungua tiketi yako"
              className="mr-4 flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-[var(--border-2)] bg-[var(--surface-1)] px-2 transition-all hover:bg-[var(--surface-2)] sm:mr-5 sm:px-3"
            >
              <Ticket size={16} className="text-[var(--brand-orange-strong)]" />
              <span className="text-xs font-bold text-[var(--brand-orange-strong)]">Tiketi{ticketCount ? ` · ${ticketCount}` : ""}</span>
              <ArrowRight size={14} className="text-[var(--text-3)]" />
            </button>
          </div>
        </div>

      <MatchHubTabs matchId={matchId} active="predict" isFinished={isFinished} />

      <div className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-5">
        {actionError && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] px-4 py-3">
            <p className="text-xs text-[var(--status-danger)]">{actionError}</p>
            <button type="button" onClick={() => setActionError(null)} aria-label="Funga ujumbe wa kosa" className="flex h-10 w-10 items-center justify-center text-[var(--status-danger)]">&times;</button>
          </div>
        )}
        <TopPickCard topPick={dashboard.top_pick} onLockedClick={() => setShowSub(true)} />
        <ProbabilitySourceBadge source={dashboard.probability_source} />


        {/* HOME TEAM SECTION */}
        <div className="mb-8">
          <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-[var(--border-2)] pb-3">
            <h2 className="text-xl sm:text-2xl font-black text-[var(--brand-blue-strong)]">HOME</h2>
            <Image
              src={dashboard.match.home_team.crest_url} 
              alt={dashboard.match.home_team.name}
              width={32}
              height={32}
              className="w-8 h-8 object-contain"
            />
            <span className="min-w-0 truncate text-base font-bold text-[var(--text-2)] sm:text-lg">
              {dashboard.match.home_team.name}
            </span>
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {homeMarkets.map((market) => (
              <MarketRow 
                key={market.key}
                market={market} 
                onLockedClick={() => setShowSub(true)}
                matchId={matchId}
                isSaved={ticketPicks.some((p) => p.id === `${matchId}:${market.key}`)}
                onSave={handleSaveMarket}
                onUnsave={handleUnsaveMarket}
              />
            ))}
          </div>
        </div>

        {/* AWAY TEAM SECTION */}
        <div className="mb-8">
          <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-[var(--border-2)] pb-3">
            <h2 className="text-xl sm:text-2xl font-black text-[var(--brand-blue-strong)]">AWAY TEAM</h2>
            <Image
              src={dashboard.match.away_team.crest_url} 
              alt={dashboard.match.away_team.name}
              width={32}
              height={32}
              className="w-8 h-8 object-contain"
            />
            <span className="min-w-0 truncate text-base font-bold text-[var(--text-2)] sm:text-lg">
              {dashboard.match.away_team.name}
            </span>
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {awayMarkets.map((market) => (
              <MarketRow 
                key={market.key}
                market={market} 
                onLockedClick={() => setShowSub(true)}
                matchId={matchId}
                isSaved={ticketPicks.some((p) => p.id === `${matchId}:${market.key}`)}
                onSave={handleSaveMarket}
                onUnsave={handleUnsaveMarket}
              />
            ))}
          </div>
        </div>

        {/* FULL MATCH SECTION */}
        <div className="mb-8">
          <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-[var(--border-2)] pb-3">
            <h2 className="text-xl sm:text-2xl font-black text-[var(--brand-blue-strong)]">FULL MATCH</h2>
            <span className="text-sm font-bold text-[var(--text-3)]">
              Overall Markets
            </span>
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fullMatchMarkets.map((market) => (
              <MarketRow 
                key={market.key}
                market={market} 
                onLockedClick={() => setShowSub(true)}
                matchId={matchId}
                isSaved={ticketPicks.some((p) => p.id === `${matchId}:${market.key}`)}
                onSave={handleSaveMarket}
                onUnsave={handleUnsaveMarket}
              />
            ))}
          </div>
        </div>

        <div className="mt-5">
          <ConfidenceLegend />
        </div>

        <p className="mt-5 text-center text-xs text-[var(--text-3)]">
          Makadirio haya yanakusaidia kuelewa mwenendo wa mechi. Tumia taarifa hizi kwa burudani na uamuzi wako binafsi.
        </p>
      </div>

      <SubscriptionSheet isOpen={showSub} onClose={() => setShowSub(false)} />
      </div>
    </DerbyThemeProvider>
  );
}
