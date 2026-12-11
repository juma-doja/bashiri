"use client";
import { motion } from "framer-motion";
import { Lock, Sparkles, AlertCircle } from "lucide-react";
import { getConfidenceTier } from "@/lib/confidence-tiers";
import { TopPick } from "@/lib/api/predictions";
import { shouldReduceMotion } from "@/utils/animation";
import { useCountUp } from "@/hooks/useCountUp";

export function TopPickCard({ topPick, onLockedClick }: { topPick: TopPick; onLockedClick: () => void }) {
  const tier = getConfidenceTier(topPick.confidence);
  const isHighConfidence = topPick.confidence >= 80;
  const displayConfidence = useCountUp(topPick.confidence, 1000, shouldReduceMotion());
  
  // Handle NO_STRONG_PICK state
  const isNoPick = topPick.status === "NO_STRONG_PICK";

  return (
    <motion.button
      onClick={topPick.is_locked ? onLockedClick : undefined}
      className={`relative mb-4 w-full overflow-hidden rounded-3xl border-2 p-5 text-left shadow-[var(--card-shadow)] ${isHighConfidence && !shouldReduceMotion() && !isNoPick ? 'high-confidence-glow' : ''}`}
      style={{
        background: isNoPick ? "var(--status-danger-soft)" : "var(--surface-cream)",
        borderColor: isNoPick ? "var(--status-danger)" : "var(--card-edge)",
        boxShadow: "var(--shadow-surface)",
      }}
      whileTap={{ scale: 0.98 }}
    >
      {/* Glow background layer for high confidence */}
      {isHighConfidence && !shouldReduceMotion() && !isNoPick && (
        <div
          className="absolute inset-0"
          style={{
            background: "radial-gradient(circle at center, color-mix(in srgb, var(--brand-highlight) 22%, transparent) 0%, transparent 70%)",
            animation: 'glow 2s ease-in-out infinite',
          }}
        />
      )}

      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-2">
          {isNoPick ? (
            <AlertCircle size={16} className="text-[var(--status-danger)]" />
          ) : (
            <Sparkles size={16} style={{ color: tier.color }} />
          )}
          <span className={`text-xs font-black uppercase tracking-widest ${isNoPick ? "text-[var(--status-danger)]" : "text-[var(--brand-orange-strong)]"}`}>
            {isNoPick ? "Hakuna Bashiri Pick Iliyothibitishwa" : "Bashiri Pick"}
          </span>
          {isHighConfidence && !topPick.is_locked && !isNoPick && (
            <span className="rounded-full bg-[var(--brand-highlight)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-charcoal)]">
              ⚡ HIGH
            </span>
          )}
        </div>

        {isNoPick ? (
          <>
            <p className="mb-2 text-sm text-[var(--text-1)]">
              Hakuna soko lenye uhakika wa kutosha kwa mechi hii.
            </p>
            <p className="text-xs text-[var(--text-2)]">
              {topPick.reason || "Data quality haikidhi vigezo vya recommendation."}
            </p>
          </>
        ) : topPick.is_locked ? (
          <>
            <p className="mb-1 text-3xl font-black text-[var(--brand-orange-strong)]">{displayConfidence}%</p>
            <p className="mb-2 text-sm text-[var(--text-1)]">AI ina uhakika mkubwa kwenye soko fulani — fungua uone ni lipi!</p>
            <div className="flex items-center gap-1.5">
              <Lock size={12} className="text-[var(--text-3)]" />
              <span className="text-xs font-bold text-[var(--brand-orange-strong)]">Fungua kwa PRO</span>
            </div>
          </>
        ) : (
          <>
            <p className="mb-1 text-3xl font-black text-[var(--brand-orange-strong)]">{displayConfidence}%</p>
            <p className="mb-0.5 text-sm font-bold text-[var(--text-1)]">{topPick.option_label}</p>
            <p className="text-xs text-[var(--text-2)]">{topPick.market_label}</p>
          </>
        )}

        {!isNoPick && (
          <p className="mt-3 text-[10px] text-[var(--text-3)]">
            {tier.emoji} {tier.label} — kati ya masoko yote 9 ya mechi hii
          </p>
        )}
      </div>
    </motion.button>
  );
}
