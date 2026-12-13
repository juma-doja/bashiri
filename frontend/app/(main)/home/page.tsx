"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { FeedContainer } from "@/components/feed/FeedContainer";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { GlassCard } from "@/components/ui/GlassCard";
import { getNotifications } from "@/lib/api/notifications";
import { getHighConfidenceCards, type Card } from "@/lib/api/feed";
import { useAuthStore } from "@/stores/auth.store";
import { Bell, Target, Search, X, TrendingUp, Brain, Trophy, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ReviewPromptModal } from "@/components/review/ReviewPromptModal";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import { commandSearch, CommandSearchResults } from "@/lib/api/command-search";
import { getReels, ReelPost } from "@/lib/api/mic";

type HomeHighConfidenceMatch = Omit<Card, "match_id" | "data"> & {
  match_id: number;
  data: {
    match: { home_team: string; away_team: string };
    prediction: { confidence: number; winner: "home" | "away" };
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHomeHighConfidenceMatch(card: Card): card is HomeHighConfidenceMatch {
  const { match, prediction } = card.data;
  return (
    typeof card.match_id === "number" &&
    isRecord(match) &&
    typeof match.home_team === "string" &&
    typeof match.away_team === "string" &&
    isRecord(prediction) &&
    typeof prediction.confidence === "number" &&
    Number.isFinite(prediction.confidence) &&
    (prediction.winner === "home" || prediction.winner === "away")
  );
}

export default function HomePage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [highConfidenceMatches, setHighConfidenceMatches] = useState<HomeHighConfidenceMatch[]>([]);
  const [highConfidenceLoading, setHighConfidenceLoading] = useState(true);
  const [highConfidenceError, setHighConfidenceError] = useState(false);
  const [highConfidenceRetryKey, setHighConfidenceRetryKey] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [reelPreview, setReelPreview] = useState<ReelPost[]>([]);
  const [reelPreviewLoading, setReelPreviewLoading] = useState(true);
  const [reelPreviewError, setReelPreviewError] = useState(false);
  const [reelPreviewRetryKey, setReelPreviewRetryKey] = useState(0);
  
  // Search state
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CommandSearchResults | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;

    getReels(4, 0)
      .then((data) => {
        if (!Array.isArray(data?.results)) {
          throw new Error("Taarifa za Bashiri Reels hazipo katika muundo unaotarajiwa.");
        }
        if (active) setReelPreview(data.results);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Failed to load social reel preview:", error);
        setReelPreview([]);
        setReelPreviewError(true);
      })
      .finally(() => {
        if (active) setReelPreviewLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reelPreviewRetryKey]);

  // Search logic
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (searchQuery.trim().length < 2) {
      setSearchLoading(false);
      setSearchError(false);
      const clearResultsTimeout = window.setTimeout(() => setSearchResults(null), 0);
      return () => window.clearTimeout(clearResultsTimeout);
    }
    let active = true;
    debounceRef.current = setTimeout(() => {
      setSearchLoading(true);
      setSearchError(false);
      commandSearch(searchQuery)
        .then((data) => { if (active) setSearchResults(data); })
        .catch((error) => {
          console.error("Home search failed:", error);
          if (active) {
            setSearchResults(null);
            setSearchError(true);
          }
        })
        .finally(() => { if (active) setSearchLoading(false); });
    }, 300);
    return () => {
      active = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery]);

  useEffect(() => {
    if (showSearch) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    } else {
      const clearSearchTimeout = window.setTimeout(() => {
        setSearchQuery("");
        setSearchResults(null);
      }, 0);
      return () => window.clearTimeout(clearSearchTimeout);
    }
  }, [showSearch]);

  const handleSearchResultClick = (type: 'match' | 'team' | 'league', id: number, code?: string) => {
    setShowSearch(false);
    if (type === 'match') {
      router.push(`/create/${id}/overview`);
    } else if (type === 'team') {
      router.push(`/team/${id}`);
    } else if (type === 'league' && code) {
      router.push(`/league/${code}`);
    }
  };

  const handleRefresh = async () => {
    // Refresh every data-backed Home section from the user's pull gesture.
    setRefreshKey(prev => prev + 1);
    setHighConfidenceRetryKey((key) => key + 1);
    setReelPreviewLoading(true);
    setReelPreviewError(false);
    setReelPreviewRetryKey((key) => key + 1);
    if (user) {
      try {
        const data = await getNotifications();
        if (Array.isArray(data)) {
          setUnreadCount(data.filter((notification) => !notification.is_read).length);
        }
      } catch (error) {
        console.error("Home notification refresh failed:", error);
      }
    }
  };

  useEffect(() => {
    if (!user) return;
    // Show review modal after 5 seconds if user hasn't seen it
    const hasSeenReviewPrompt = localStorage.getItem('hasSeenReviewPrompt');
    if (!hasSeenReviewPrompt) {
      const timer = setTimeout(() => {
        setShowReviewModal(true);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      const clearUnreadTimeout = window.setTimeout(() => setUnreadCount(0), 0);
      return () => window.clearTimeout(clearUnreadTimeout);
    }

    let active = true;

    getNotifications()
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        setUnreadCount(data.filter((notification) => !notification.is_read).length);
      })
      .catch(() => {
        if (active) setUnreadCount(0);
      });

    return () => {
      active = false;
    };
  }, [user]);

  // Load high confidence matches from real data
  useEffect(() => {
    let active = true;
    const loadHighConfidenceMatches = async () => {
      setHighConfidenceLoading(true);
      setHighConfidenceError(false);
      try {
        // This section only needs high-confidence cards. Fetching the entire feed
        // here duplicates FeedContainer's request and needlessly ranks every card.
        const data = await getHighConfidenceCards(100, 0);
        if (!Array.isArray(data.results) || !data.results.every(isHomeHighConfidenceMatch)) {
          throw new Error("High-confidence response has an invalid shape.");
        }
        if (active) setHighConfidenceMatches(data.results);
      } catch (error) {
        console.error('Failed to load high confidence matches:', error);
        if (active) {
          setHighConfidenceMatches([]);
          setHighConfidenceError(true);
        }
      } finally {
        if (active) setHighConfidenceLoading(false);
      }
    };

    void loadHighConfidenceMatches();
    return () => {
      active = false;
    };
  }, [highConfidenceRetryKey]);

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="bashiri-light-page min-h-dvh pb-safe">
        {/* Sticky Header */}
        <div className="fixed top-0 left-0 right-0 z-40 border-b border-[var(--border-2)] bg-[var(--surface-nav)] text-[var(--text-1)] shadow-[var(--shadow-surface)] backdrop-blur-xl">
          <div className="mx-auto max-w-[1400px] px-4 sm:px-5 md:px-6 lg:px-8">
            <div className="flex items-center justify-between py-2 gap-3" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}>
              <button
                type="button"
                aria-label="Open notifications"
                onClick={() => router.push("/notifications")}
                className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-transparent bg-[var(--brand-blue-strong)] text-white transition-colors hover:opacity-90"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] rounded-full flex items-center justify-center px-1 text-[9px] font-bold transition-all duration-300 hover:scale-110"
                    style={{ background: "var(--status-danger)", color: "white" }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                aria-label="Go to Tips"
                onClick={() => router.push("/tips")}
                className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-transparent bg-[var(--brand-highlight)] text-[var(--brand-charcoal)] transition-colors hover:opacity-90"
              >
                <Trophy size={18} />
              </button>
              <button
                type="button"
                aria-label="Go to AI"
                onClick={() => router.push("/ai")}
                className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-transparent bg-[var(--brand-blue-strong)] text-white transition-colors hover:opacity-90"
              >
                <Brain size={18} />
              </button>
              <div className="flex-1 flex justify-center">
                <img 
                  src="/bashiri-logo-horizontal.svg" 
                  alt="Bashiri Elite" 
                  className="h-10 w-auto object-contain"
                />
              </div>
              <button
                type="button"
                aria-label="Go to Pulse"
                onClick={() => router.push("/pulse")}
                className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-transparent bg-[#15803D] text-white transition-colors hover:opacity-90"
              >
                <Target size={18} />
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] rounded-full flex items-center justify-center px-1 text-[9px] font-bold"
                  style={{ background: "var(--status-success)", color: "white" }}>
                  LIVE
                </span>
              </button>
              
              {/* Profile Button */}
              <button
                type="button"
                aria-label="Go to profile"
                onClick={() => {
                  if (user) {
                    router.push("/profile");
                  } else {
                    setShowLoginPrompt(true);
                  }
                }}
                className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl border border-transparent bg-[var(--brand-blue-strong)] text-white transition-colors hover:opacity-90"
              >
                {user?.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt="Profile"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                    }}
                  />
                ) : null}
                {!user?.avatar_url && (
                  <div className="w-full h-full flex items-center justify-center text-sm font-bold">
                    {user?.username ? user.username.charAt(0).toUpperCase() : 'U'}
                  </div>
                )}
              </button>
            </div>
          </div>
        </div>
        
        {/* Main Content */}
        <div className="mx-auto max-w-[1400px] px-4 sm:px-5 md:px-6 lg:px-8 pt-4">
          <div className="pt-4 pb-8">
            <HeroCarousel />
          </div>

          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--brand-blue)]">
                  Bashiri Social
                </p>
                <h2 className="mt-1 text-xl font-black text-[var(--brand-blue-strong)] sm:text-2xl">Moments za jamii</h2>
              </div>
              <button
                type="button"
                onClick={() => router.push("/reels")}
                className="rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] px-3 py-1.5 text-xs font-semibold text-[var(--text-2)] transition-all hover:bg-[var(--surface-2)]"
              >
                Fungua Reels
              </button>
            </div>
            {reelPreviewLoading ? (
              <p role="status" className="rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] px-5 py-6 text-sm text-[var(--text-2)] shadow-[var(--card-shadow)]">
                Inapakia moments za jamii...
              </p>
            ) : reelPreviewError ? (
              <div className="flex min-h-36 items-center justify-between gap-4 rounded-3xl border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-5 py-6">
                <p role="alert" className="text-sm text-[var(--status-danger)]">Imeshindwa kupakia moments za jamii.</p>
                <button
                  type="button"
                  onClick={() => {
                    setReelPreviewLoading(true);
                    setReelPreviewError(false);
                    setReelPreviewRetryKey((key) => key + 1);
                  }}
                  className="min-h-11 shrink-0 rounded-xl bg-[var(--brand-blue-strong)] px-4 text-sm font-bold text-white"
                >
                  Jaribu tena
                </button>
              </div>
            ) : reelPreview.length > 0 ? (
              <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
                {reelPreview.map((post, index) => (
                <motion.button
                  key={post.id}
                  type="button"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 + index * 0.08 }}
                  whileHover={{ y: -4 }}
                  onClick={() => router.push(`/reels#reel-${post.id}`)}
                  className="group relative min-h-[180px] overflow-hidden rounded-[24px] border border-[var(--border-2)] bg-[var(--brand-blue-strong)] text-left shadow-[var(--shadow-surface)] sm:min-h-[220px]"
                >
                  {post.media_type === "VIDEO" ? (
                    <video src={post.media_url} poster={post.thumbnail_url || undefined} muted playsInline className="absolute inset-0 h-full w-full object-cover opacity-70" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={post.media_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/20 to-black/5" />
                  <div className="absolute left-3 top-3 flex items-center gap-2">
                    {post.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={post.avatar_url} alt="" className="h-7 w-7 rounded-full border border-[var(--border-1)] object-cover" />
                    ) : (
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--brand-highlight)] text-[10px] font-black text-[var(--brand-charcoal)]">{post.username.charAt(0).toUpperCase()}</span>
                    )}
                    <span className="text-[10px] font-bold text-white drop-shadow">@{post.username}</span>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
                    <p className="line-clamp-2 text-sm font-bold text-white">{post.caption || (post.media_type === "VIDEO" ? "Video ya jamii" : "Picha ya jamii")}</p>
                    <div className="mt-2 flex items-center gap-3 text-[10px] font-semibold text-white/85">
                      <span>♥ {post.likes_count}</span>
                      <span>◉ {post.comments_count}</span>
                      {post.match_details && <span className="truncate">{post.match_details.home_team} vs {post.match_details.away_team}</span>}
                    </div>
                  </div>
                </motion.button>
              ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => router.push("/reels")}
                className="flex min-h-36 w-full items-center justify-between gap-4 rounded-3xl border border-dashed border-[var(--border-gold)] bg-[var(--surface-1)] px-5 py-6 text-left transition-colors hover:bg-[var(--surface-2)]"
              >
                <span>
                  <span className="block text-base font-bold text-[var(--text-1)]">Community feed inakusubiri</span>
                  <span className="mt-1 block text-sm text-[var(--text-2)]">Shiriki screenshot, picha au video fupi kwenye Bashiri Reels.</span>
                </span>
                <ArrowRight size={19} className="shrink-0 text-[var(--brand-blue)]" />
              </button>
            )}
          </motion.section>

          {/* High Confidence Tips Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mb-8"
          >
            <GlassCard variant="brand" hover className="p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--brand-blue-strong)] text-white">
                    <Target size={25} />
                  </span>
                  <div>
                    <h2 className="text-xl font-black text-[var(--brand-blue-strong)]">High Confidence Tips</h2>
                    <p className="text-sm text-[var(--text-2)]">Mechi zenye confidence kubwa kwa sasa</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => router.push("/high-confidence")}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand-blue-strong)] px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
                >
                  View All Tips <ArrowRight size={16} />
                </button>
              </div>

              {highConfidenceLoading ? (
                <p role="status" className="rounded-2xl bg-[var(--surface-2)] px-4 py-5 text-sm text-[var(--text-2)]">Inapakia mechi zenye confidence kubwa...</p>
              ) : highConfidenceError ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-4 py-5">
                  <p role="alert" className="text-sm text-[var(--status-danger)]">Imeshindwa kupakia high-confidence tips.</p>
                  <button type="button" onClick={() => setHighConfidenceRetryKey((key) => key + 1)} className="min-h-10 rounded-xl bg-[var(--brand-blue-strong)] px-4 text-sm font-bold text-white">Jaribu tena</button>
                </div>
              ) : highConfidenceMatches.length === 0 ? (
                <p className="rounded-2xl bg-[var(--surface-2)] px-4 py-5 text-sm text-[var(--text-2)]">Hakuna high-confidence tips zinazopatikana kwa sasa.</p>
              ) : (
                <>
                  <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-[var(--surface-nav)] p-4 text-center">
                      <p className="text-2xl font-black text-[var(--brand-blue)]">{highConfidenceMatches.length}</p>
                      <p className="text-xs text-[var(--text-2)]">Matches</p>
                    </div>
                    <div className="rounded-2xl bg-[var(--surface-nav)] p-4 text-center">
                      <p className="text-2xl font-black text-[var(--brand-blue)]">
                        {Math.round(highConfidenceMatches.reduce((sum, match) => sum + match.data.prediction.confidence, 0) / highConfidenceMatches.length)}%
                      </p>
                      <p className="text-xs text-[var(--text-2)]">Average confidence</p>
                    </div>
                    <div className="col-span-2 rounded-2xl bg-[var(--surface-nav)] p-4 text-center sm:col-span-1">
                      <p className="text-2xl font-black text-[var(--status-success)]">
                        {highConfidenceMatches.filter((match) => match.data.prediction.winner === "home").length}
                      </p>
                      <p className="text-xs text-[var(--text-2)]">Home picks</p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {highConfidenceMatches.slice(0, 2).map((match) => {
                      const isHomeWin = match.data.prediction.winner === "home";
                      return (
                        <button
                          key={match.id}
                          type="button"
                          onClick={() => router.push(`/create/${match.match_id}/predict`)}
                          className="rounded-2xl border border-[var(--border-2)] bg-[var(--surface-nav)] p-4 text-left transition hover:bg-[var(--surface-2)]"
                        >
                          <span className={`mb-2 inline-flex items-center gap-2 text-xs font-bold ${isHomeWin ? "text-[var(--status-success)]" : "text-[var(--status-danger)]"}`}>
                            <Trophy size={15} /> {isHomeWin ? "HOME WIN" : "AWAY WIN"}
                          </span>
                          <span className="block text-sm font-bold text-[var(--text-1)]">{match.data.match.home_team} vs {match.data.match.away_team}</span>
                          <span className="mt-1 block text-xs text-[var(--text-2)]">{match.data.prediction.confidence}% confidence</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </GlassCard>
          </motion.div>

          {/* Live Odds Section */}
          <div className="mb-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <GlassCard variant="brand" hover className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--brand-blue-strong)] text-white">
                      <TrendingUp size={24} />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-[var(--brand-blue-strong)]">Live Odds</h2>
                      <p className="text-sm text-[var(--text-2)]">Angalia odds zinazopatikana kwa mechi kwenye ukurasa wa Live Odds.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push("/live-odds")}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand-blue-strong)] px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
                  >
                    View Live Odds <ArrowRight size={16} />
                  </button>
                </div>
              </GlassCard>
            </motion.div>
          </div>
          
          <FeedContainer externalRefreshKey={refreshKey} />
        </div>

        {/* Review Prompt Modal */}
        <ReviewPromptModal
          isOpen={showReviewModal}
          onClose={() => setShowReviewModal(false)}
          onWriteReview={(rating) => {
            setShowReviewModal(false);
            router.push(rating > 0 ? `/review?rating=${rating}` : "/review");
          }}
        />

        {/* Login Prompt Modal */}
        <AnimatePresence>
          {showLoginPrompt && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}
              onClick={() => setShowLoginPrompt(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="w-full max-w-sm rounded-2xl p-6"
                style={{ background: "var(--surface-1)", border: "1px solid var(--border-gold)", boxShadow: "var(--shadow-surface)" }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-[var(--brand-blue-strong)]">Fungua Account</h3>
                  <button
                    onClick={() => setShowLoginPrompt(false)}
                    className="text-[var(--text-2)] hover:text-[var(--text-1)] transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
                <p className="text-sm mb-6 text-[var(--text-2)]">
                  Kuona Bashiri Picks, accuracy stats, na zaidi - fungua account bure.
                </p>
                <div className="space-y-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setShowLoginPrompt(false);
                      router.push("/login");
                    }}
                    className="w-full py-3 rounded-xl font-bold text-sm transition-all"
                    style={{
                      background: "var(--brand-blue-strong)",
                      color: "white",
                    }}
                  >
                    Endelea
                  </motion.button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search Modal */}
        <AnimatePresence>
          {showSearch && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-50"
                style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(8px)" }}
                onClick={() => setShowSearch(false)}
              />
              
              {/* Modal */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                className="fixed top-[20%] left-1/2 -translate-x-1/2 z-50 w-full max-w-lg mx-6 max-w-[calc(100vw-3rem)]"
              >
                <div
                  className="rounded-2xl overflow-hidden"
                  style={{
                    background: "var(--surface-1)",
                    border: "1px solid var(--border-gold)",
                    boxShadow: "var(--shadow-surface)",
                  }}
                >
                  {/* Header */}
                  <div className="flex items-center gap-3 p-4 border-b border-[var(--border-2)]">
                    <Search size={20} className="text-[var(--brand-blue)]" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      placeholder="Search teams, leagues, matches..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="flex-1 bg-transparent outline-none text-lg"
                      style={{ color: "var(--text-1)" }}
                    />
                    <button
                      onClick={() => setShowSearch(false)}
                      className="grid place-items-center rounded-lg bg-[var(--surface-2)] p-2 transition-all hover:scale-105"
                    >
                      <X size={18} className="text-[var(--text-2)]" />
                    </button>
                  </div>

                  {/* Results */}
                  <div className="max-h-[400px] overflow-y-auto p-2">
                    {searchLoading && (
                      <div className="flex items-center justify-center py-8">
                        <div className="text-sm text-[var(--text-2)]">
                          Searching...
                        </div>
                      </div>
                    )}
                    
                    {!searchLoading && searchQuery.trim().length < 2 && (
                      <div className="flex items-center justify-center py-8 px-4">
                        <div className="text-sm text-center w-full max-w-full text-[var(--text-2)]">
                          Type at least 2 characters to search
                        </div>
                      </div>
                    )}
                    
                    {!searchLoading && searchQuery.trim().length >= 2 && !searchResults && (
                      <div className="flex items-center justify-center py-8">
                        <div className="text-sm text-[var(--text-2)]">
                          {searchError ? "Search imefeli. Jaribu tena." : "No results found"}
                        </div>
                      </div>
                    )}

                    {!searchLoading && searchResults &&
                      searchResults.teams.length === 0 && searchResults.leagues.length === 0 && searchResults.matches.length === 0 && (
                        <div className="flex items-center justify-center py-8 text-sm text-[var(--text-2)]">
                          Hakuna matokeo yaliyopatikana.
                        </div>
                      )}
                    
                    {!searchLoading && searchResults && (
                      <div className="space-y-1">
                        {/* Teams */}
                        {searchResults.teams && searchResults.teams.length > 0 && (
                          <div>
                            <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-2)]">
                              Teams
                            </div>
                            {searchResults.teams.map((team) => (
                              <button
                                key={team.id}
                                onClick={() => handleSearchResultClick('team', team.id)}
                                className="w-full flex items-center gap-3 rounded-xl border border-[var(--border-2)] bg-[var(--surface-nav)] px-3 py-3 text-left transition-colors hover:bg-[var(--surface-2)]"
                              >
                                <div className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden bg-[var(--surface-2)]">
                                  {team.crest_url ? (
                                    <img 
                                      src={team.crest_url} 
                                      alt={team.name}
                                      className="w-full h-full object-contain p-1"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                        e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                      }}
                                    />
                                  ) : null}
                                  <Target size={16} className={`text-[var(--brand-blue)] ${team.crest_url ? 'hidden' : ''}`} />
                                </div>
                                <div>
                                  <div className="font-medium text-[var(--text-1)]">{team.name}</div>
                                  <div className="text-xs text-[var(--text-2)]">{team.league?.name || ''}</div>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                        
                        {/* Leagues */}
                        {searchResults.leagues && searchResults.leagues.length > 0 && (
                          <div>
                            <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-2)]">
                              Leagues
                            </div>
                            {searchResults.leagues.map((league) => (
                              <button
                                key={league.code}
                                onClick={() => handleSearchResultClick('league', league.id, league.code)}
                                className="w-full flex items-center gap-3 rounded-xl border border-[var(--border-2)] bg-[var(--surface-nav)] px-3 py-3 text-left transition-colors hover:bg-[var(--surface-2)]"
                              >
                                <div className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden bg-[var(--surface-2)]">
                                  {league.logo_url ? (
                                    <img 
                                      src={league.logo_url} 
                                      alt={league.name}
                                      className="w-full h-full object-contain p-1"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                        e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                      }}
                                    />
                                  ) : null}
                                  <Target size={16} className={`text-[var(--brand-blue)] ${league.logo_url ? 'hidden' : ''}`} />
                                </div>
                                <div>
                                  <div className="font-medium text-[var(--text-1)]">{league.name}</div>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                        
                        {/* Matches */}
                        {searchResults.matches && searchResults.matches.length > 0 && (
                          <div>
                            <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-2)]">
                              Matches
                            </div>
                            {searchResults.matches.map((match) => (
                              <button
                                key={match.id}
                                onClick={() => handleSearchResultClick('match', match.id)}
                                className="w-full flex items-center gap-3 rounded-xl border border-[var(--border-2)] bg-[var(--surface-nav)] px-3 py-3 text-left transition-colors hover:bg-[var(--surface-2)]"
                              >
                                <div className="flex items-center gap-2">
                                  {/* Home Team Logo */}
                                  <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden bg-[var(--surface-2)]">
                                    {match.home_team.crest_url ? (
                                      <img 
                                        src={match.home_team.crest_url} 
                                        alt={match.home_team.name}
                                        className="w-full h-full object-contain p-1"
                                        onError={(e) => {
                                          e.currentTarget.style.display = 'none';
                                          e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                        }}
                                      />
                                    ) : null}
                                    <Target size={12} className={`text-[var(--brand-blue)] ${match.home_team.crest_url ? 'hidden' : ''}`} />
                                  </div>
                                  <span className="text-xs text-[var(--text-2)]">vs</span>
                                  {/* Away Team Logo */}
                                  <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden bg-[var(--surface-2)]">
                                    {match.away_team.crest_url ? (
                                      <img 
                                        src={match.away_team.crest_url} 
                                        alt={match.away_team.name}
                                        className="w-full h-full object-contain p-1"
                                        onError={(e) => {
                                          e.currentTarget.style.display = 'none';
                                          e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                        }}
                                      />
                                    ) : null}
                                    <Target size={12} className={`text-[var(--brand-blue)] ${match.away_team.crest_url ? 'hidden' : ''}`} />
                                  </div>
                                </div>
                                <div className="flex-1">
                                  <div className="font-medium text-[var(--text-1)]">{match.home_team.name} vs {match.away_team.name}</div>
                                  <div className="text-xs text-[var(--text-2)]">{match.league.name}</div>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </PullToRefresh>
  );
}
