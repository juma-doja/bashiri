"use client";
import { motion } from "framer-motion";
import { Lock, Target, AlertCircle } from "lucide-react";
import { TopPick } from "@/lib/api/predictions";
import { shouldReduceMotion } from "@/utils/animation";
import { useCountUp } from "@/hooks/useCountUp";

export function TopPickCard({ topPick, onLockedClick }: { topPick: TopPick; onLockedClick: () => void }) {
  const estimatedProbability = topPick.probability ?? topPick.confidence ?? 0;
  const displayProbability = useCountUp(estimatedProbability, 1000, shouldReduceMotion());
  
  // Handle NO_STRONG_PICK state
  const isNoPick = topPick.status === "NO_STRONG_PICK";

  return (
    <motion.button
      type="button"
      disabled={!topPick.is_locked}
      onClick={topPick.is_locked ? onLockedClick : undefined}
      className="relative mb-4 w-full overflow-hidden rounded-3xl border-2 p-5 text-left shadow-[var(--card-shadow)]"
      style={{
        background: isNoPick ? "var(--status-danger-soft)" : "var(--brand-charcoal)",
        borderColor: isNoPick ? "var(--status-danger)" : "var(--brand-gold-text)",
        boxShadow: isNoPick ? "var(--shadow-surface)" : "0 10px 28px rgba(28, 23, 18, 0.24)",
      }}
      whileTap={{ scale: 0.98 }}
    >
      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-2">
          {isNoPick ? (
            <AlertCircle size={16} className="text-[var(--status-danger)]" />
          ) : (
            <Target size={16} style={{ color: "var(--brand-highlight)" }} />
          )}
          <span className={`text-xs font-black uppercase tracking-widest ${isNoPick ? "text-[var(--status-danger)]" : "text-[var(--brand-highlight)]"}`}>
            {isNoPick ? "Hakuna pick ya kuonyesha" : "Bashiri Pick · makadirio ya model"}
          </span>
        </div>

        {isNoPick ? (
          <>
            <p className="mb-2 text-sm text-[var(--text-1)]">
              Hakuna soko lililofikia vigezo vya model kwa mechi hii.
            </p>
            <p className="text-xs text-[var(--text-2)]">
              {topPick.reason || "Data quality haikidhi vigezo vya recommendation."}
            </p>
          </>
        ) : topPick.is_locked ? (
          <>
            <p className="mb-1 text-3xl font-black text-[var(--brand-highlight)]">{displayProbability}%</p>
            <p className="mb-2 text-sm text-[var(--surface-1)]">Makadirio ya probability ya model kwa chaguo lililofichwa.</p>
            <div className="flex items-center gap-1.5">
              <Lock size={12} className="text-[var(--surface-1)]" />
              <span className="text-xs font-bold text-[var(--brand-highlight)]">Fungua kwa PRO</span>
            </div>
          </>
        ) : (
          <>
            <p className="mb-1 text-3xl font-black text-[var(--brand-highlight)]">{displayProbability}%</p>
            <p className="mb-0.5 text-sm font-bold text-[var(--surface-1)]">{topPick.option_label}</p>
            <p className="text-xs text-[var(--surface-1)]/80">{topPick.market_label}</p>
            <p className="mt-1 text-[10px] text-[var(--surface-1)]/75">
              {topPick.has_direct_market_odds
                ? "Model estimate · odds za market hii zimetumika kama input."
                : topPick.probability_basis === "MARKET_ANCHORED_MODEL"
                  ? "Model estimate · market hii haina odds za moja kwa moja."
                  : "Model estimate · hakuna odds za soko zilizotumika."}
            </p>
          </>
        )}

        {!isNoPick && (
          <p className={`mt-3 text-[10px] ${isNoPick ? "text-[var(--text-3)]" : "text-[var(--surface-1)]/75"}`}>
            Imechaguliwa na ranking ya model; probability ni makadirio, si uhakika wa matokeo au faida.
          </p>
        )}
      </div>
    </motion.button>
  );
}
