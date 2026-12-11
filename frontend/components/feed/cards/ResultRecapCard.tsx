"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function ResultRecapCard({ matchId, data }: { matchId: number | null; data: any }) {
  const router = useRouter();
  const [isExpanded, setIsExpanded] = useState(false);
  const { match, ai_predicted, ai_market, ai_confidence, was_correct, is_bashiri_pick } = data;

  const resultColor = was_correct ? "var(--status-success)" : "var(--status-danger)";
  const resultText = was_correct ? "CORRECT" : "INCORRECT";

  return (
    <div
      className="w-full rounded-2xl border transition-all duration-300"
      style={{ 
        background: "var(--surface-1)", 
        borderColor: "var(--border-1)"
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "var(--border-1)" }}>
        <div className="flex items-center gap-3">
          {is_bashiri_pick && (
            <div className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider" style={{ borderColor: "var(--border-gold)", background: "var(--brand-highlight)", color: "var(--brand-charcoal)" }}>
              <Sparkles size={10} />
              BASHIRI PICK
            </div>
          )}
          <span className="text-[10px] font-medium uppercase tracking-wider" style={{ color: "var(--text-3)" }}>
            RESULT RECAP
          </span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1 rounded-full" style={{ background: was_correct ? "var(--status-success-soft)" : "var(--status-danger-soft)" }}>
          {was_correct ? <Check size={12} style={{ color: resultColor }} /> : <X size={12} style={{ color: resultColor }} />}
          <span className="text-[10px] font-bold" style={{ color: resultColor }}>
            {resultText}
          </span>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-5">
        {/* Match Summary */}
        <div className="text-center mb-4">
          <p className="text-lg font-bold text-[var(--text-1)] mb-2">
            {match.home_team} <span style={{ color: resultColor }}>{match.home_score} - {match.away_score}</span> {match.away_team}
          </p>
          <p className="text-sm" style={{ color: "var(--text-2)" }}>
            {is_bashiri_pick ? "Bashiri Pick" : "AI"} alisema: <span className="font-medium" style={{ color: "var(--text-primary)" }}>{ai_predicted}</span> • {ai_market} • {ai_confidence}%
          </p>
        </div>

        {/* Result Summary */}
        <div className="mb-4 flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: was_correct ? "var(--status-success-soft)" : "var(--status-danger-soft)" }}>
          {was_correct ? <Check size={16} style={{ color: resultColor }} /> : <X size={16} style={{ color: resultColor }} />}
          <span className="text-sm font-medium" style={{ color: resultColor }}>
            {was_correct ? "AI Ilikuwa Sahihi" : "AI Haikufanikiwa"}
          </span>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="text-center px-4 py-3 rounded-xl" style={{ background: "var(--brand-blue-soft)", border: "1px solid var(--brand-blue-soft)" }}>
            <p className="text-2xl font-bold" style={{ color: "var(--brand-blue-strong)" }}>{ai_confidence}%</p>
            <p className="text-xs" style={{ color: "var(--text-3)" }}>Uhakika wa {is_bashiri_pick ? "Bashiri Pick" : "AI"}</p>
          </div>
          <div className="text-center px-4 py-3 rounded-xl" style={{ background: "var(--surface-1)" }}>
            <p className="text-2xl font-bold" style={{ color: was_correct ? "var(--status-success)" : "var(--status-danger)" }}>{was_correct ? "100%" : "0%"}</p>
            <p className="text-xs" style={{ color: "var(--text-3)" }}>Performance</p>
          </div>
        </div>

        {/* Expand Button */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all"
          style={{ 
            background: "var(--brand-blue-soft)",
            border: "1px solid var(--brand-blue)",
            color: "var(--brand-blue-strong)"
          }}
        >
          {isExpanded ? (
            <>
              <ChevronUp size={16} />
              Ficha Analysis
            </>
          ) : (
            <>
              <ChevronDown size={16} />
              Bonyeza kutazama
            </>
          )}
        </button>

        {/* Expandable Content */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
              className="mt-4 pt-4 border-t" style={{ borderColor: "var(--border-1)" }}
            >
              <div className="space-y-4">
                {/* Prediction */}
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider mb-2" style={{ color: "var(--text-3)" }}>
                    Prediction
                  </p>
                  <p className="text-sm text-[var(--text-2)]">• {is_bashiri_pick ? "Bashiri Pick" : "AI"} ilitabiri {ai_predicted} ({ai_market})</p>
                </div>

                {/* Actual Result */}
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider mb-2" style={{ color: "var(--text-3)" }}>
                    Matokeo Halisi
                  </p>
                  <p className="text-sm text-[var(--text-2)]">• {match.home_team} {match.home_score} - {match.away_score} {match.away_team}</p>
                </div>

                {/* What Worked */}
                {was_correct && (
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider mb-2" style={{ color: "var(--text-3)" }}>
                      Viliyofanya Kazi
                    </p>
                    <p className="text-sm text-[var(--status-success)]/80">✓ Data ya historia ilikuwa sahihi</p>
                    <p className="text-sm text-[var(--status-success)]/80">✓ Form ya timu ililingana na prediction</p>
                  </div>
                )}

                {/* What Didn't Work */}
                {!was_correct && (
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider mb-2" style={{ color: "var(--text-3)" }}>
                      Viliyoshindikana
                    </p>
                    <p className="text-sm text-[var(--status-danger)]/80">✗ Mechi ilikuwa na surprises</p>
                    <p className="text-sm text-[var(--status-danger)]/80">✗ Factors fulani hazikutarajiwa</p>
                  </div>
                )}

                {/* AI Lesson */}
                <div className="px-4 py-3 rounded-xl" style={{ background: "var(--brand-highlight)", borderLeft: "3px solid #D4AF37" }}>
                  <p className="text-[11px] font-medium uppercase tracking-wider mb-2" style={{ color: "var(--brand-gold-text)" }}>
                    AI Lesson
                  </p>
                  <p className="text-sm text-[var(--text-1)] leading-relaxed">
                    {was_correct 
                      ? "Prediction ilikuwa sahihi kulingana na data ya historia na form ya timu."
                      : "Michezo inaweza kuwa ngumu kutabiri hata na data nyingi. Hii ni sehemu ya mchezo."
                    }
                  </p>
                </div>

                {/* View Full Analysis Button */}
                {matchId && (
                  <button
                    onClick={() => router.push(`/match/${matchId}/track-record`)}
                    className="w-full py-3 rounded-xl text-sm font-medium transition-all"
                    style={{ 
                      background: "var(--brand-blue-strong)",
                      color: "#06131a"
                    }}
                  >
                    View Full Analysis
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}