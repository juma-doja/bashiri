"use client";
import { motion } from "framer-motion";
import { Lock, Check, Info } from "lucide-react";
import { PremiumProgressBar } from "./ui/PremiumProgressBar";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ConfidenceBadge, getConfidenceMicrocopy } from "./ui/ConfidenceBadge";
import { getMarketIcon } from "./ui/MarketIcons";
import { PremiumCard } from "@/components/ui/GlassCard";
import { Market } from "@/lib/api/predictions";
import { getMarketOutcomeColor } from "@/lib/market-outcome-colors";

interface PremiumMarketCardProps {
  market: Market;
  variant?: "primary" | "supporting";
  onLockedClick?: () => void;
}

export function PremiumMarketCard({ market, variant = "primary", onLockedClick }: PremiumMarketCardProps) {
  const icon = getMarketIcon(market.key);
  const aiPickOption = market.options.find(opt => opt.key === market.ai_pick);
  const confidence = market.confidence || (aiPickOption?.prob ? aiPickOption.prob * 100 : 0);
  
  const isPrimary = variant === "primary";
  const cardPadding = isPrimary ? "p-4" : "p-3";
  const titleSize = isPrimary ? "text-sm" : "text-xs";
  const optionTextSize = isPrimary ? "text-xs" : "text-[11px]";
  const barHeight = isPrimary ? 5 : 3;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileTap={{ scale: market.is_locked ? 1 : 0.99 }}
      onClick={market.is_locked ? onLockedClick : undefined}
      transition={{ duration: 0.3 }}
      className="w-full"
    >
      <PremiumCard 
        variant="default" 
        hover={!market.is_locked}
        className={cardPadding}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">{icon}</span>
            <span className={`${titleSize} font-bold text-[var(--text-1)]`}>{market.label}</span>
          </div>
          
          <div className="flex items-center gap-2">
            {market.is_locked ? (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--surface-1)] border border-[var(--border-1)]">
                <Lock size={12} className="text-[var(--text-3)]" />
                <span className="text-[10px] font-bold text-[var(--warning)]">PRO</span>
              </div>
            ) : market.ai_pick ? (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--brand-accent)]/25 border border-[var(--brand-accent)]/40">
                <Check size={12} className="text-[var(--brand-gold-text)]" />
                <span className="text-[10px] font-bold text-[var(--brand-gold-text)]">BASHIRI PICK</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Options */}
        <div className="space-y-2">
          {market.options.map((opt) => {
            const isAIPick = market.ai_pick === opt.key;
            const optConfidence = (opt.prob || 0) * 100;
            const outcomeColor = getMarketOutcomeColor(market.key, opt.key, opt.extra) ?? "var(--status-info)";
            const lockedTrackColor = `color-mix(in srgb, ${outcomeColor} 60%, transparent)`;
            
            return (
              <div key={opt.key} className="space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    {isAIPick && !market.is_locked && (
                      <Check size={12} className="text-[var(--brand-gold-text)] flex-shrink-0" />
                    )}
                    <span 
                      className={`${optionTextSize} font-medium truncate`}
                      style={{ 
                        color: market.is_locked ? "var(--text-3)" : "var(--text-2)"
                      }}
                    >
                      {opt.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                    {!market.is_locked && (
                      <>
                        <span 
                          className={`${optionTextSize} font-bold`}
                          style={{ color: isAIPick ? "var(--brand-accent)" : "var(--text-3)" }}
                        >
                          {Math.round(optConfidence)}%
                        </span>
                      </>
                    )}
                  </div>
                </div>
                
                {!market.is_locked ? (
                  <PremiumProgressBar 
                    value={opt.prob || 0} 
                    height={barHeight}
                    showGlow={isAIPick}
                  />
                ) : (
                  <ProgressBar
                    value={0}
                    color={outcomeColor}
                    trackColor={lockedTrackColor}
                    height={barHeight}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Confidence Badge for Primary Markets */}
        {isPrimary && !market.is_locked && market.confidence && (
          <div className="mt-3 pt-3 border-t border-[var(--border-1)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Info size={12} className="text-[var(--text-3)]" />
                <span className="text-[10px] text-[var(--text-3)]">{getConfidenceMicrocopy(confidence)}</span>
              </div>
              <ConfidenceBadge confidence={confidence} size="sm" />
            </div>
          </div>
        )}
      </PremiumCard>
    </motion.div>
  );
}
