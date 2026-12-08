"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Clock, Grid, Maximize2, Mic, X } from "lucide-react";
import { BashiriButton } from "@/components/ui/Button";
import { MatchHubTabs } from "@/components/match-hub/MatchHubTabs";
import { DerbyThemeProvider } from "@/components/match-hub/DerbyThemeProvider";
import { MicReactionFullView } from "@/components/mic/MicReactionFullView";
import { MicReactionPlayer } from "@/components/mic/MicReactionPlayer";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { canPost, getMicReactions, getMoodSummary, type MicReaction } from "@/lib/api/mic";

type TeamFilter = "ALL" | "HOME" | "AWAY";
type LayoutMode = "grid" | "full";

const EMPTY_FEED_MESSAGES: Record<TeamFilter, string> = {
  ALL: "Hakuna video za reactions za mechi hii bado.",
  HOME: "Hakuna video za mashabiki wa timu ya nyumbani bado.",
  AWAY: "Hakuna video za mashabiki wa timu ya ugenini bado.",
};

const MOOD_LABELS: Record<string, { emoji: string; label: string; color: string }> = {
  FUNNY: { emoji: "😂", label: "Furaha", color: "var(--status-warning)" },
  FIRE: { emoji: "🔥", label: "Moto", color: "var(--status-danger)" },
  ANGRY: { emoji: "😡", label: "Hasira", color: "var(--status-danger)" },
  RESPECT: { emoji: "👏", label: "Heshima", color: "var(--status-success)" },
  SHOCK: { emoji: "🤯", label: "Mshangao", color: "var(--status-info)" },
  PAIN: { emoji: "💔", label: "Maumivu", color: "var(--status-danger)" },
};

export default function BashiriMicPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const matchId = Number(params.matchId);
  const { requireAuth } = useRequireAuth();
  const layoutMode: LayoutMode = searchParams.get("mode") === "full" ? "full" : "grid";

  const [reactions, setReactions] = useState<MicReaction[]>([]);
  const [teamFilter, setTeamFilter] = useState<TeamFilter>("ALL");
  const [moodSummary, setMoodSummary] = useState<{ total: number; breakdown: Record<string, number> } | null>(null);
  const [canPostNow, setCanPostNow] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [showWaitModal, setShowWaitModal] = useState(false);
  const [visibleReactionId, setVisibleReactionId] = useState<number | null>(null);
  const fullFeedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      getMicReactions(matchId, teamFilter === "ALL" ? undefined : teamFilter),
      getMoodSummary(matchId),
      canPost(matchId),
    ])
      .then(([reactionsData, moodData, postData]) => {
        if (!Array.isArray(reactionsData) || typeof moodData?.total !== "number" || typeof postData?.can_post !== "boolean") {
          throw new Error("Taarifa za Bashiri Mic hazipo katika muundo unaotarajiwa.");
        }
        if (!active) return;
        setReactions(reactionsData);
        setMoodSummary(moodData);
        setCanPostNow(postData.can_post);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : "Imeshindwa kupakia Bashiri Mic.");
        console.error("Failed to load Mic reactions:", error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [matchId, retryKey, teamFilter]);

  const handleInView = useCallback((id: number) => {
    setVisibleReactionId(id);
  }, []);

  useEffect(() => {
    const root = fullFeedRef.current;
    if (layoutMode !== "full" || !root || reactions.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const reactionId = Number((entry.target as HTMLElement).dataset.reactionId);
          if (Number.isSafeInteger(reactionId) && reactionId > 0) handleInView(reactionId);
        }
      },
      { root, threshold: 0.6 },
    );

    root.querySelectorAll("[data-reaction-id]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [handleInView, layoutMode, reactions]);

  function updateLayoutMode(mode: LayoutMode) {
    const query = mode === "full" ? "?mode=full" : "";
    router.replace(`/match/${matchId}/mic${query}`, { scroll: false });
  }

  function handlePostClick() {
    if (!requireAuth("Post video yako — kuwa nyota wa Bashiri Mic!")) return;
    if (!canPostNow) {
      setShowWaitModal(true);
      return;
    }
    const sideQuery = teamFilter === "HOME" || teamFilter === "AWAY" ? `?team_side=${teamFilter}` : "";
    router.push(`/match/${matchId}/mic/record${sideQuery}`);
  }

  function handleTeamFilterChange(filter: TeamFilter) {
    if (filter === teamFilter) return;
    setLoading(true);
    setLoadError(null);
    setTeamFilter(filter);
  }

  if (loading) {
    return (
      <main className="create-flow-page min-h-dvh px-4 pt-safe pt-6 sm:px-5">
        <div className="mx-auto mt-10 max-w-3xl rounded-3xl border border-[var(--border-2)] bg-[var(--surface-1)] p-6 text-center shadow-[var(--shadow-surface)]">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[var(--brand-blue-soft)] border-t-[var(--brand-blue)]" />
          <p role="status" className="mt-4 text-sm font-semibold text-[var(--text-1)]">Inapakia Bashiri Mic...</p>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="create-flow-page flex min-h-dvh items-center justify-center px-4 pt-safe sm:px-5">
        <div className="w-full max-w-lg rounded-2xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] p-5 text-center">
          <p role="alert" className="text-sm text-[var(--status-danger)]">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRetryKey((value) => value + 1);
            }}
            className="mt-4 min-h-11 rounded-xl bg-[var(--brand-blue)] px-4 py-2 text-sm font-bold text-white"
          >
            Jaribu tena
          </button>
        </div>
      </main>
    );
  }

  return (
    <DerbyThemeProvider matchId={matchId}>
      <main className={layoutMode === "full" ? "relative flex h-dvh flex-col overflow-hidden bg-[var(--surface-0)]" : "create-flow-page min-h-dvh"}>
        {layoutMode === "grid" ? (
          <>
            <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pt-safe pt-6 pb-4 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => router.back()}
                  aria-label="Rudi nyuma"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)]"
                >
                  <ArrowLeft size={20} />
                </button>
                <h1 className="flex items-center gap-2 text-lg font-black text-[var(--brand-charcoal)] sm:text-xl">
                  <Mic size={20} className="text-[var(--brand-blue)]" />
                  Bashiri Mic
                </h1>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateLayoutMode("full")}
                  aria-label="Fungua mwonekano wa video nzima"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--brand-blue)] transition-colors hover:bg-[var(--surface-2)]"
                >
                  <Maximize2 size={19} />
                </button>
                <BashiriButton size="md" onClick={handlePostClick}>🎤 Post</BashiriButton>
              </div>
            </header>

            <div className="mx-auto w-full max-w-6xl">
              <MatchHubTabs matchId={matchId} active="mic" />
            </div>

            {moodSummary && moodSummary.total > 0 && (
              <section aria-label="Hisia za mechi" className="mx-auto mb-4 w-full max-w-6xl px-4 sm:px-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="text-xs font-black uppercase tracking-widest text-[var(--text-2)]">Hisia za mechi</h2>
                  <span className="text-xs font-semibold text-[var(--text-3)]">{moodSummary.total} reactions</span>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {Object.entries(moodSummary.breakdown).map(([mood, percentage]) => {
                    const config = MOOD_LABELS[mood];
                    if (!config || !Number.isFinite(percentage) || percentage <= 0) return null;
                    const boundedPercentage = Math.min(100, Math.max(0, percentage));
                    return (
                      <div
                        key={mood}
                        className="rounded-2xl border p-3 text-center"
                        style={{
                          background: `color-mix(in srgb, ${config.color} 8%, var(--surface-1))`,
                          borderColor: `color-mix(in srgb, ${config.color} 25%, var(--surface-1))`,
                        }}
                      >
                        <p className="text-lg" aria-hidden="true">{config.emoji}</p>
                        <p className="text-[10px] font-semibold text-[var(--text-2)]">{config.label}</p>
                        <p className="mt-1 text-xs font-black" style={{ color: config.color }}>{Math.round(percentage)}%</p>
                        <div
                          role="progressbar"
                          aria-label={`${config.label}: ${Math.round(percentage)}%`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(boundedPercentage)}
                          className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]"
                        >
                          <div className="h-full rounded-full" style={{ width: `${boundedPercentage}%`, background: config.color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <div className="mx-auto mb-4 flex w-full max-w-6xl flex-wrap gap-2 px-4 sm:px-5">
              {(["ALL", "HOME", "AWAY"] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => handleTeamFilterChange(filter)}
                  aria-pressed={teamFilter === filter}
                  className="min-h-11 rounded-full border px-4 py-2 text-xs font-bold transition-colors"
                  style={{
                    background: teamFilter === filter ? "var(--brand-blue-strong)" : "var(--surface-1)",
                    borderColor: teamFilter === filter ? "var(--brand-blue-strong)" : "var(--border-2)",
                    color: teamFilter === filter ? "white" : "var(--text-2)",
                  }}
                >
                  {filter === "ALL" ? "Wote" : filter === "HOME" ? "Home fans" : "Away fans"}
                </button>
              ))}
            </div>

            <section aria-label="Video za Bashiri Mic" className="mx-auto w-full max-w-6xl px-4 pb-8 md:px-6 lg:px-8">
              {reactions.length === 0 ? (
                <div className="rounded-3xl border border-[var(--border-2)] bg-[var(--surface-1)] px-4 py-10 text-center shadow-[var(--shadow-surface)]">
                  <p className="text-sm font-semibold text-[var(--text-2)]">{EMPTY_FEED_MESSAGES[teamFilter]}</p>
                  {canPostNow && (
                    <p className="mt-1 text-xs text-[var(--text-3)]">
                      {teamFilter === "HOME"
                        ? "Kuwa wa kwanza wa upande wa nyumbani kushiriki video."
                        : teamFilter === "AWAY"
                          ? "Kuwa wa kwanza wa upande wa ugenini kushiriki video."
                          : "Kuwa wa kwanza kushiriki video yako."}
                    </p>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                  {reactions.map((reaction) => <MicReactionPlayer key={reaction.id} reaction={reaction} />)}
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            <div className="absolute inset-x-4 top-4 z-30 flex items-center justify-between">
              <button
                type="button"
                onClick={() => updateLayoutMode("grid")}
                aria-label="Rudi kwenye gridi"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--brand-blue)] shadow-[var(--shadow-surface)]"
              >
                <Grid size={20} />
              </button>
              <BashiriButton size="md" onClick={handlePostClick}>🎤 Post</BashiriButton>
            </div>
            <div
              ref={fullFeedRef}
              className="mic-full-feed snap-y-mandatory min-h-0 flex-1 overflow-y-auto"
              style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
            >
              {reactions.length === 0 ? (
                <div className="flex h-full items-center justify-center px-4">
                  <p role="status" className="rounded-3xl border border-[var(--border-2)] bg-[var(--surface-1)] px-5 py-4 text-center text-sm text-[var(--text-2)]">
                    {EMPTY_FEED_MESSAGES[teamFilter]}
                  </p>
                </div>
              ) : (
                reactions.map((reaction) => (
                  <MicReactionFullView
                    key={reaction.id}
                    reaction={reaction}
                    isInView={visibleReactionId === reaction.id}
                    onInView={handleInView}
                  />
                ))
              )}
            </div>
          </>
        )}

        <AnimatePresence>
          {showWaitModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-5 backdrop-blur-sm"
              onClick={() => setShowWaitModal(false)}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="mic-wait-title"
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-md rounded-3xl border border-[var(--border-2)] bg-[var(--surface-1)] p-6 shadow-[var(--shadow-surface)]"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="mb-6 flex items-center justify-between gap-3">
                  <h2 id="mic-wait-title" className="text-xl font-black text-[var(--text-1)]">Subiri Kidogo</h2>
                  <button
                    type="button"
                    onClick={() => setShowWaitModal(false)}
                    aria-label="Funga ujumbe"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text-2)]"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="mb-6 flex flex-col items-center text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--status-warning-soft)] text-[var(--status-warning)]">
                    <Clock size={30} />
                  </div>
                  <h3 className="mb-2 text-lg font-bold text-[var(--text-1)]">Mechi bado haijaisha</h3>
                  <p className="text-sm leading-6 text-[var(--text-2)]">
                    Subiri mechi iishe kabla ya kupost video yako. Tutakuarifu mara mechi itakapomalizika.
                  </p>
                </div>
                <BashiriButton size="lg" fullWidth onClick={() => setShowWaitModal(false)}>
                  Sawa, nimesikia
                </BashiriButton>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </DerbyThemeProvider>
  );
}
