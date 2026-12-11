"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { getMatchDashboard, saveMarket, unsaveMarket, getSavedMarkets, Dashboard } from "@/lib/api/predictions";
import { useAuthStore } from "@/stores/auth.store";
import { MarketRow } from "@/components/predictions/MarketRow";
import { TopPickCard } from "@/components/predictions/TopPickCard";
import { ConfidenceLegend } from "@/components/predictions/ConfidenceLegend";
import { ProbabilitySourceBadge } from "@/components/predictions/ProbabilitySourceBadge";
import { SubscriptionSheet } from "@/components/predictions/SubscriptionSheet";
import { Spinner } from "@/components/ui/Spinner";
import { FootballFieldLoader } from "@/components/ui/Skeleton";
import { Bookmark, ArrowRight, ArrowLeft, Trophy, RefreshCw } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { MatchHubTabs } from "@/components/match-hub/MatchHubTabs";
import { DerbyThemeProvider } from "@/components/match-hub/DerbyThemeProvider";
import Image from "next/image";

export default function PredictDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const matchId = Number(params.matchId);
  const { requireAuth } = useRequireAuth();
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [showSub, setShowSub] = useState(false);
  const [savedMarkets, setSavedMarkets] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMarkets, setSelectedMarkets] = useState<Set<string>>(new Set());
  const [bulkSaving, setBulkSaving] = useState(false);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const isSubscriptionActive = useAuthStore((s) => s.user?.is_subscription_active ?? false);
  const prevSubscriptionActive = useRef(isSubscriptionActive);

  const loadDashboard = useCallback(async () => {
    if (!Number.isFinite(matchId) || matchId <= 0) {
      setPredictionError("Kitambulisho cha mechi si sahihi.");
      return;
    }

    try {
      setPredictionError(null);
      const data = await getMatchDashboard(matchId);
      if (!data || !data.match || !Array.isArray(data.markets) || !data.top_pick) {
        throw new Error("prediction-dashboard-unavailable");
      }
      setDashboard(data);
    } catch (error: unknown) {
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

  const loadSavedMarkets = useCallback(async () => {
    try {
      const markets = await getSavedMarkets(matchId);
      if (markets) setSavedMarkets(new Set(markets.map((market) => market.market_key)));
    } catch {
      // User might not be logged in
    }
  }, [matchId]);

  useEffect(() => {
    const loadTimeout = window.setTimeout(() => {
      void loadDashboard();
      void loadSavedMarkets();
    }, 0);

    return () => window.clearTimeout(loadTimeout);
  }, [matchId, loadDashboard, loadSavedMarkets, retryKey]);

  useEffect(() => {
    if (isSubscriptionActive && !prevSubscriptionActive.current) {
      loadDashboard();
    }
    prevSubscriptionActive.current = isSubscriptionActive;
  }, [isSubscriptionActive, loadDashboard]);

  async function handleSaveMarket(marketKey: string) {
    if (!requireAuth("Ingia ili kuhifadhi soko hili.")) return;
    setActionError(null);
    try {
      await saveMarket(matchId, marketKey);
      setSavedMarkets(prev => new Set([...prev, marketKey]));
    } catch (error) {
      console.error("Failed to save market:", error);
      setActionError(error instanceof Error ? error.message : "Imeshindikana kuhifadhi soko.");
    }
  }

  async function handleUnsaveMarket(marketKey: string) {
    setActionError(null);
    try {
      await unsaveMarket(matchId, marketKey);
      setSavedMarkets(prev => {
        const newSet = new Set(prev);
        newSet.delete(marketKey);
        return newSet;
      });
    } catch (error) {
      console.error("Failed to unsave market:", error);
      setActionError(error instanceof Error ? error.message : "Imeshindikana kuondoa soko.");
    }
  }

  function toggleMarketSelection(marketKey: string) {
    setSelectedMarkets(prev => {
      const newSet = new Set(prev);
      if (newSet.has(marketKey)) {
        newSet.delete(marketKey);
      } else {
        newSet.add(marketKey);
      }
      return newSet;
    });
  }

  async function handleBulkSave() {
    if (!requireAuth("Ingia ili kuhifadhi masoko yaliyochaguliwa.")) return;
    setActionError(null);
    setBulkSaving(true);
    try {
      for (const marketKey of selectedMarkets) {
        await saveMarket(matchId, marketKey);
      }
      setSavedMarkets(prev => new Set([...prev, ...selectedMarkets]));
      setSelectedMarkets(new Set());
      setSelectionMode(false);
    } catch (error) {
      console.error("Failed to bulk save markets:", error);
      setActionError(error instanceof Error ? error.message : "Imeshindikana kuhifadhi masoko.");
    } finally {
      setBulkSaving(false);
    }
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
              aria-label="Fungua masoko yaliyohifadhiwa"
              className="mr-4 flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-[var(--border-2)] bg-[var(--surface-1)] px-2 transition-all hover:bg-[var(--surface-2)] sm:mr-5 sm:px-3"
            >
              <Bookmark size={16} className="text-[var(--brand-orange-strong)]" />
              <span className="hidden text-xs font-bold text-[var(--brand-orange-strong)] sm:inline">Saved Markets</span>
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

        {/* Multi-selection controls */}
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => setSelectionMode(!selectionMode)}
            aria-pressed={selectionMode}
            className="min-h-11 rounded-lg border px-3 py-1.5 text-sm font-bold transition-all"
            style={{ 
              background: selectionMode ? "var(--brand-orange-soft)" : "var(--surface-1)",
              color: selectionMode ? "var(--brand-orange-strong)" : "var(--text-2)",
              borderColor: selectionMode ? "var(--brand-orange)" : "var(--border-2)"
            }}
          >
            {selectionMode ? "Cancel Selection" : "Select Markets"}
          </button>
          
          {selectionMode && selectedMarkets.size > 0 && (
            <button
              type="button"
              onClick={handleBulkSave}
              disabled={bulkSaving}
              className="flex min-h-11 items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-bold transition-all"
              style={{ 
                background: bulkSaving ? "var(--brand-orange-soft)" : "var(--brand-orange)",
                color: bulkSaving ? "var(--brand-orange-strong)" : "var(--brand-on-primary)"
              }}
            >
              {bulkSaving ? (
                <Spinner size={12} color="var(--brand-orange-strong)" />
              ) : (
                <Bookmark size={14} fill="currentColor" />
              )}
              Save {selectedMarkets.size} Market{selectedMarkets.size !== 1 ? 's' : ''}
            </button>
          )}
        </div>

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
                isSaved={savedMarkets.has(market.key)}
                onSave={handleSaveMarket}
                onUnsave={handleUnsaveMarket}
                selectionMode={selectionMode}
                isSelected={selectedMarkets.has(market.key)}
                onToggleSelection={toggleMarketSelection}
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
                isSaved={savedMarkets.has(market.key)}
                onSave={handleSaveMarket}
                onUnsave={handleUnsaveMarket}
                selectionMode={selectionMode}
                isSelected={selectedMarkets.has(market.key)}
                onToggleSelection={toggleMarketSelection}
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
                isSaved={savedMarkets.has(market.key)}
                onSave={handleSaveMarket}
                onUnsave={handleUnsaveMarket}
                selectionMode={selectionMode}
                isSelected={selectedMarkets.has(market.key)}
                onToggleSelection={toggleMarketSelection}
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