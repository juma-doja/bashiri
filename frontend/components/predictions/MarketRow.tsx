"use client";
import { motion } from "framer-motion";
import { Lock, Check, Bookmark, TrendingUp, Target, Ticket } from "lucide-react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Market } from "@/lib/api/predictions";
import { getConfidenceColor } from "@/lib/confidence-tiers";
import { getMarketOutcomeColor } from "@/lib/market-outcome-colors";
import { useState } from "react";

interface MarketRowProps {
  market: Market;
  onLockedClick: () => void;
  matchId?: number;
  isSaved?: boolean;
  onSave?: (marketKey: string) => void;
  onUnsave?: (marketKey: string) => void;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelection?: (marketKey: string) => void;
}

export function MarketRow({ market, onLockedClick, matchId, isSaved = false, onSave, onUnsave, selectionMode = false, isSelected = false, onToggleSelection }: MarketRowProps) {
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!matchId || !onSave || !onUnsave) return;
    
    setIsSaving(true);
    try {
      if (isSaved) {
        await onUnsave(market.key);
      } else {
        await onSave(market.key);
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Get market category for subtle styling
  const isHomeMarket = market.key.startsWith("HOME_GOALS");
  const isAwayMarket = market.key.startsWith("AWAY_GOALS");
  const isFullMatch = !isHomeMarket && !isAwayMarket;
  
  const categoryBorder = isFullMatch ? "var(--border-gold)" : "var(--border-2)";

  // High confidence indicator
  const hasHighConfidence = market.confidence && market.confidence >= 70;
  const glowColor = hasHighConfidence ? "rgba(217, 184, 95, 0.18)" : "transparent";

  return (
    <motion.div
      role={market.is_locked ? "button" : undefined}
      tabIndex={market.is_locked ? 0 : undefined}
      aria-label={market.is_locked ? `Fungua soko la ${market.label} kwa PRO` : undefined}
      className="relative overflow-hidden rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] shadow-[var(--card-shadow)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--brand-orange)] focus-visible:outline-offset-2"
      style={{ borderColor: categoryBorder, boxShadow: "var(--shadow-surface)" }}
      whileTap={{ scale: 0.99 }}
      whileHover={{ scale: 1.01, boxShadow: hasHighConfidence ? `0 0 20px ${glowColor}` : "0 8px 20px rgba(32, 33, 31, 0.1)" }}
      onClick={market.is_locked ? onLockedClick : undefined}
      onKeyDown={(event) => {
        if (market.is_locked && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onLockedClick();
        }
      }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-1)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          {hasHighConfidence && !market.is_locked && (
            <Target size={14} className="shrink-0 text-[var(--brand-orange-strong)]" />
          )}
          <span className="truncate text-sm font-bold text-[var(--text-1)]">{market.label}</span>
          {!market.is_locked && (
            <span
              className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold"
              style={{ background: "var(--surface-2)", color: "var(--text-3)" }}
              title={market.has_direct_market_odds
                ? "Model estimate fitted using direct 1X2 or Over/Under 2.5 market odds"
                : "This market has no direct bookmaker odds; its percentages are model estimates"}
            >
              {market.has_direct_market_odds
                ? "Model · odds za soko"
                : market.probability_basis === "MARKET_ANCHORED_MODEL"
                  ? "Model · hakuna odds"
                  : "Model pekee"}
            </span>
          )}
        </div>
        {selectionMode ? (
          <div className="flex items-center gap-2">
            {matchId && !market.is_locked && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelection?.(market.key);
                }}
                aria-label={`${isSelected ? "Ondoa" : "Chagua"} ${market.label}`}
                className="flex min-h-10 min-w-10 items-center justify-center rounded-lg transition-all"
                style={{ 
                  background: isSelected ? "var(--brand-orange)" : "var(--surface-2)",
                  border: isSelected ? "1px solid var(--brand-orange)" : "1px solid var(--border-2)"
                }}
              >
                {isSelected ? (
                  <Bookmark size={14} fill="var(--brand-on-primary)" color="var(--brand-on-primary)" />
                ) : (
                  <Bookmark size={14} className="text-[var(--text-3)]" />
                )}
              </button>
            )}
          </div>
        ) : market.is_locked ? (
          <div className="flex items-center gap-1.5">
            <Lock size={12} className="text-[var(--text-3)]" />
            <span className="text-xs font-bold text-[var(--brand-orange-strong)]">PRO</span>
          </div>
        ) : market.ai_pick ? (
          <div className="flex items-center gap-2">
            <motion.div 
              className="flex items-center gap-1"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 10 }}
            >
              <TrendingUp size={12} className="text-[var(--brand-orange-strong)]" />
              <span className="rounded-full bg-[var(--brand-orange-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-orange-strong)]">
                Bashiri Pick
              </span>
            </motion.div>
            {matchId && (
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                aria-pressed={isSaved}
                aria-label={`${isSaved ? "Ondoa kwenye tiketi" : "Ongeza kwenye tiketi"}: ${market.label}`}
                title={isSaved ? "Iko kwenye tiketi" : "Ongeza kwenye tiketi"}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-[11px] font-black transition-all hover:scale-105 ${isSaved ? "bg-[var(--brand-blue-strong)] text-[#FFF8EC]" : "border border-[var(--border-2)] bg-[var(--surface-2)] text-[var(--text-1)]"}`}
              >
                {isSaved ? <Check size={13} /> : <Ticket size={13} />}
                <span className="hidden sm:inline">{isSaved ? "Kwenye tiketi" : "Tiketi"}</span>
              </button>
            )}
          </div>
        ) : null}
      </div>

      <div className="p-4 space-y-2">
        {market.is_locked ? (
          market.options.map((opt) => {
            const colorForOption = getMarketOutcomeColor(market.key, opt.key, opt.extra) ?? "var(--status-info)";
            const trackColor = `color-mix(in srgb, ${colorForOption} 60%, transparent)`;

            return (
              <div key={opt.key} className="flex items-center gap-3 rounded-lg px-2 py-1.5">
                <span className="w-16 truncate text-xs font-medium blur-[2px]" aria-hidden="true">
                  {opt.label}
                </span>
                <div className="flex-1">
                  <ProgressBar value={0} color={colorForOption} trackColor={trackColor} height={5} />
                </div>
                <Lock size={11} className="shrink-0 text-[var(--text-3)]" aria-hidden="true" />
              </div>
            );
          })
        ) : market.options.map((opt, index) => {
          const hasProbability = opt.prob !== null && Number.isFinite(opt.prob);
          const prob = hasProbability ? opt.prob : null;
          const colorForOption = getMarketOutcomeColor(market.key, opt.key, opt.extra) ??
            (prob === null ? "var(--status-info)" : getConfidenceColor(prob * 100));
          // Show rank for CORRECT_SCORE market
          const showRank = market.key === "CORRECT_SCORE" && opt.extra?.rank;
          const isAIPick = market.ai_pick === opt.key;
          
          return (
            <motion.div 
              key={opt.key} 
              className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition-all"
              style={{ 
                background: isAIPick ? `color-mix(in srgb, ${colorForOption} 9%, transparent)` : "transparent",
                border: isAIPick ? `1px solid color-mix(in srgb, ${colorForOption} 22%, transparent)` : "none"
              }}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05, duration: 0.2 }}
            >
              {showRank && opt.extra && (
                <motion.span
                  className="w-6 text-center text-xs font-bold text-[var(--brand-orange-strong)]"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: index * 0.05 + 0.1, type: "spring" }}
                >
                  #{opt.extra.rank}
                </motion.span>
              )}
              <span className="w-16 truncate text-xs font-medium" style={{
                color: isAIPick ? colorForOption : "var(--text-2)",
                fontWeight: isAIPick ? 600 : 400
              }}>
                {opt.label}
              </span>
              <div className="flex-1">
                <ProgressBar
                  value={prob ?? 0}
                  color={colorForOption}
                  height={5}
                  isHighConfidence={prob !== null && prob >= 0.8 && isAIPick}
                />
              </div>
              <motion.span
                className={`text-xs font-bold ${prob === null ? "w-16 sm:w-20" : "w-10"} text-right`}
                style={{ color: colorForOption }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: index * 0.05 + 0.15 }}
              >
                {prob === null ? "Data haipo" : `${Math.round(prob * 100)}%`}
              </motion.span>
              {isAIPick && (
                <motion.div
                  initial={{ scale: 0, rotate: -180 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: index * 0.05 + 0.2, type: "spring" }}
                >
                  <Check size={12} style={{ color: colorForOption }} />
                </motion.div>
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
