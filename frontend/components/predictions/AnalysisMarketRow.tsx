"use client";
import { motion } from "framer-motion";
import { Lock, Check, Target, TrendingUp, TrendingDown } from "lucide-react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { MarketAnalysis } from "@/lib/api/predictions";
import { getConfidenceColor } from "@/lib/confidence-tiers";
import { getMarketOutcomeColor } from "@/lib/market-outcome-colors";

export function AnalysisMarketRow({ market, onLockedClick }: { market: MarketAnalysis; onLockedClick: () => void }) {
  const isHomeMarket = market.key.startsWith("HOME_GOALS");
  const isAwayMarket = market.key.startsWith("AWAY_GOALS");
  const categoryColor = isHomeMarket
    ? "var(--brand-blue)"
    : isAwayMarket
      ? "var(--brand-highlight)"
      : "var(--border-gold)";
  const resultColor = market.ai_was_correct ? "var(--status-success)" : "var(--status-danger)";
  const borderColor = market.is_locked ? categoryColor : resultColor;
  const resultGlow = `color-mix(in srgb, ${resultColor} 18%, transparent)`;

  return (
    <motion.div
      role={market.is_locked ? "button" : undefined}
      tabIndex={market.is_locked ? 0 : undefined}
      aria-label={market.is_locked ? `Fungua uchambuzi wa ${market.label} kwa PRO` : undefined}
      className="create-match-card relative overflow-hidden rounded-2xl border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--brand-blue)] focus-visible:outline-offset-2"
      style={{
        background: `color-mix(in srgb, ${market.is_locked ? categoryColor : resultColor} 10%, var(--surface-1))`,
        borderColor: `color-mix(in srgb, ${borderColor} 30%, var(--surface-1))`,
        boxShadow: "var(--shadow-surface)",
      }}
      whileTap={{ scale: 0.99 }}
      whileHover={{ scale: 1.02, boxShadow: !market.is_locked ? `0 0 20px ${resultGlow}` : "var(--shadow-surface)" }}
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
      <div className="flex items-center justify-between border-b border-[var(--border-2)] px-4 py-3">
        <div className="flex items-center gap-2">
          {!market.is_locked && (
            <Target size={14} style={{ color: resultColor }} />
          )}
          <span className="text-sm font-bold text-[var(--text-1)]">{market.label}</span>
        </div>
        {market.is_locked ? (
          <div className="flex items-center gap-1.5">
            <Lock size={12} className="text-[var(--text-3)]" />
            <span className="text-xs font-bold text-[var(--status-warning)]">PRO</span>
          </div>
        ) : market.ai_was_correct ? (
          <motion.div 
            className="flex items-center gap-1"
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 10 }}
          >
            <TrendingUp size={12} className="text-[var(--status-success)]" />
            <span className="rounded-full bg-[var(--status-success-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--status-success)]">
              AI Sahihi
            </span>
          </motion.div>
        ) : (
          <motion.div 
            className="flex items-center gap-1"
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 10 }}
          >
            <TrendingDown size={12} className="text-[var(--status-danger)]" />
            <span className="rounded-full bg-[var(--status-danger-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--status-danger)]">
              AI Ilikosea
            </span>
          </motion.div>
        )}
      </div>

      <div className="p-4 space-y-2">
        {market.is_locked ? (
          market.options.map((opt) => {
            const colorForOption = getMarketOutcomeColor(market.key, opt.key, opt.extra) ?? "var(--status-info)";
            const trackColor = `color-mix(in srgb, ${colorForOption} 60%, transparent)`;

            return (
              <div key={opt.key} className="flex items-center gap-3 rounded-lg px-2 py-1.5">
                <span className="w-20 truncate text-xs font-medium blur-[2px] text-[var(--text-2)]" aria-hidden="true">
                  {opt.label}
                </span>
                <div className="flex-1">
                  <ProgressBar value={0} color={colorForOption} trackColor={trackColor} height={5} />
                </div>
                <Lock size={11}                 className="text-[var(--text-3)]" aria-hidden="true" />
              </div>
            );
          })
        ) : market.options.map((opt, index) => {
          const hasProbability = opt.prob !== null && Number.isFinite(opt.prob);
          const prob = hasProbability ? opt.prob : null;
          const colorForOption = getMarketOutcomeColor(market.key, opt.key, opt.extra) ??
            (prob === null ? "var(--status-info)" : getConfidenceColor(prob * 100));
          const showRank = market.key === "CORRECT_SCORE" && opt.extra?.rank;
          const isActualOutcome = opt.was_actual_outcome;

          return (
            <motion.div 
              key={opt.key} 
              className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition-all"
              style={{ 
                background: isActualOutcome ? `color-mix(in srgb, ${colorForOption} 12%, transparent)` : "transparent",
                border: isActualOutcome ? `1px solid color-mix(in srgb, ${colorForOption} 25%, transparent)` : "none"
              }}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05, duration: 0.2 }}
            >
              {showRank && opt.extra && (
                <motion.span
                  className="w-6 text-center text-xs font-bold text-[var(--brand-blue-strong)]"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: index * 0.05 + 0.1, type: "spring" }}
                >
                  #{opt.extra.rank}
                </motion.span>
              )}
              <span
                className="text-xs w-20 truncate font-medium flex items-center gap-1"
                style={{
                  color: isActualOutcome ? colorForOption : "var(--text-2)",
                  fontWeight: isActualOutcome ? 600 : 400
                }}
              >
                {isActualOutcome && <Check size={10} style={{ color: colorForOption }} />} {opt.label}
              </span>
              <div className="flex-1">
                <ProgressBar
                  value={prob ?? 0}
                  color={colorForOption}
                  height={5}
                  isHighConfidence={isActualOutcome || false}
                />
              </div>
              <motion.span
                className={`text-xs font-bold ${prob === null ? "w-20" : "w-10"} text-right`}
                style={{ color: colorForOption }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: index * 0.05 + 0.15 }}
              >
                {prob === null ? "Data haipo" : `${Math.round(prob * 100)}%`}
              </motion.span>
              {isActualOutcome && (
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
