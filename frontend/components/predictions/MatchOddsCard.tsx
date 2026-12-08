"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TrendingUp, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { getMatchOdds, type OddsBookmaker } from "@/lib/api/predictions";
import { shouldReduceMotion } from "@/utils/animation";

interface MatchOddsCardProps {
  matchId: number;
  homeTeam: string;
  awayTeam: string;
  compact?: boolean;
}

export function MatchOddsCard({
  matchId,
  homeTeam,
  awayTeam,
  compact = false,
}: MatchOddsCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [odds, setOdds] = useState<OddsBookmaker[]>([]);
  const [error, setError] = useState<string | null>(null);

  const toggleExpand = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (expanded && !error) {
      setExpanded(false);
      return;
    }

    if (loading) return;
    setExpanded(true);
    setLoading(true);
    setError(null);
    try {
      const data = await getMatchOdds(matchId);
      setOdds(data.odds || []);
    } catch (error) {
      console.error("Failed to fetch odds:", error);
      setError(error instanceof Error ? error.message : "Imeshindikana kupakia odds.");
    } finally {
      setLoading(false);
    }
  };

  // Group odds by market type
  const oddsByMarket = odds.reduce((acc, odd) => {
    if (!acc[odd.market_type]) {
      acc[odd.market_type] = [];
    }
    acc[odd.market_type].push(odd);
    return acc;
  }, {} as Record<string, OddsBookmaker[]>);

  const animationDuration = shouldReduceMotion() ? 0 : 0.3;
  const colors = {
    surface: "var(--surface-2)",
    raised: "var(--surface-1)",
    border: "var(--border-1)",
    primary: "var(--text-1)",
    secondary: "var(--text-2)",
    muted: "var(--text-3)",
    accent: "var(--brand-orange-strong)",
    value: "var(--text-1)",
    danger: "var(--status-danger)",
  };

  return (
    <motion.div
      role="region"
      aria-label={`${homeTeam} dhidi ya ${awayTeam} odds`}
      data-compact={compact}
      className={`matches-odds-card overflow-hidden rounded-2xl ${compact ? "matches-odds-card--compact" : ""}`}
      style={{ background: colors.surface, border: `1px solid ${colors.border}` }}
    >
      <button
        type="button"
        onClick={(e) => toggleExpand(e)}
        aria-expanded={expanded}
        aria-controls={`odds-${matchId}`}
        className="w-full flex items-center justify-between px-4 py-3 transition-colors hover:bg-[var(--surface-3)]"
      >
        <div className="flex items-center gap-2">
        <TrendingUp size={16} style={{ color: colors.accent }} />
        <span className="text-sm font-bold" style={{ color: colors.primary }}>Live Odds</span>
          {!expanded && odds.length > 0 && (
          <span className="text-xs" style={{ color: colors.muted }}>
              {Object.keys(oddsByMarket).length} markets
            </span>
          )}
        </div>
        <motion.div
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ duration: animationDuration }}
        >
          {expanded ? (
            <ChevronUp size={16} style={{ color: colors.muted }} />
          ) : (
            <ChevronDown size={16} style={{ color: colors.muted }} />
          )}
        </motion.div>
      </button>

      {/* Content with smooth animation */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            id={`odds-${matchId}`}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: animationDuration }}
            className="px-4 pb-4"
          >
            {loading ? (
              <div className="text-center py-4 text-xs" style={{ color: colors.muted }}>
                Loading odds...
              </div>
            ) : error ? (
              <div className="flex flex-col items-center gap-2 py-4 text-center">
                <p className="text-xs" style={{ color: colors.danger }}>{error}</p>
                <button
                  type="button"
                  onClick={(event) => toggleExpand(event)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-[var(--brand-on-primary)]"
                  style={{ background: "var(--brand-orange)" }}
                >
                  <RefreshCw size={14} /> Jaribu tena
                </button>
              </div>
            ) : odds.length === 0 ? (
              <div className="text-center py-4 text-xs" style={{ color: colors.muted }}>
                No odds available
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="space-y-3"
              >
                {/* 1X2 Market */}
                {oddsByMarket["1X2"] && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="space-y-2"
                  >
                    <div className="text-xs font-bold" style={{ color: colors.secondary }}>
                      1X2 (Home/Draw/Away)
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {oddsByMarket["1X2"].slice(0, 3).map((odd, idx) => (
                        <motion.div
                          key={odd.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.15 + idx * 0.05 }}
                          className="text-center p-2 rounded-lg"
                          style={{ background: colors.raised }}
                        >
                          <div className="text-[10px] mb-1" style={{ color: colors.muted }}>{odd.bookmaker_name}</div>
                          <div className="text-sm font-bold" style={{ color: colors.value }}>
                            {odd.home_win_odds || odd.draw_odds || odd.away_win_odds || "N/A"}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Over/Under 2.5 Market */}
                {oddsByMarket["OVER_UNDER_2_5"] && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="space-y-2"
                  >
                    <div className="text-xs font-bold" style={{ color: colors.secondary }}>
                      Over/Under 2.5 Goals
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {oddsByMarket["OVER_UNDER_2_5"].slice(0, 2).map((odd, idx) => (
                        <motion.div
                          key={odd.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.25 + idx * 0.05 }}
                          className="text-center p-2 rounded-lg"
                          style={{ background: colors.raised }}
                        >
                          <div className="text-[10px] mb-1" style={{ color: colors.muted }}>{odd.bookmaker_name}</div>
                          <div className="text-sm font-bold" style={{ color: colors.value }}>
                            {odd.over_odds || odd.under_odds || "N/A"}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* BTTS Market */}
                {oddsByMarket["BTTS"] && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="space-y-2"
                  >
                    <div className="text-xs font-bold" style={{ color: colors.secondary }}>
                      Both Teams to Score
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {oddsByMarket["BTTS"].slice(0, 2).map((odd, idx) => (
                        <motion.div
                          key={odd.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.35 + idx * 0.05 }}
                          className="text-center p-2 rounded-lg"
                          style={{ background: colors.raised }}
                        >
                          <div className="text-[10px] mb-1" style={{ color: colors.muted }}>{odd.bookmaker_name}</div>
                          <div className="text-sm font-bold" style={{ color: colors.value }}>
                            {odd.btts_yes_odds || odd.btts_no_odds || "N/A"}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Bookmakers */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.4 }}
                  className="pt-2 border-t"
                  style={{ borderColor: colors.border }}
                >
                  <div className="text-[10px]" style={{ color: colors.muted }}>
                    Available from: {Array.from(new Set(odds.map(o => o.bookmaker_name))).join(", ")}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}