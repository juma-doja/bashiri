"use client";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/ui/GlassCard";
import { Brain, Sparkles, Target, AlertCircle, Check, X, Minus, Clock, TrendingUp, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";

interface AIPickMatch {
  id?: number;
  home_team?: string;
  away_team?: string;
  home_team_crest_url?: string;
  away_team_crest_url?: string;
  kickoff_at?: string;
  league?: string;
  is_big_match?: boolean;
}

interface AIPick {
  status?: string;
  tier?: string;
  probability_percent?: number | string | null;
  actual_home_score?: number | null;
  actual_away_score?: number | null;
  option_key?: string | null;
  selection?: string | null;
  selection_label?: string | null;
  market_label?: string | null;
  pick_id?: string;
}

interface AIPickData {
  match?: AIPickMatch;
  ai_pick?: AIPick | null;
}

function normalizeProbability(value: number | string | null | undefined): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(Math.max(0, Math.min(parsed <= 1 ? parsed * 100 : parsed, 100)) * 10) / 10;
}

export function AIPickCard({ data }: { data: AIPickData }) {
  const router = useRouter();
  const { match, ai_pick } = data;
  if (!match) return null;

  const handleCardClick = () => {
    if (match.id) {
      router.push(`/create/${match.id}/predict`);
    }
  };

  // Handle case where ai_pick might be null (NO_STRONG_PICK)
  if (!ai_pick) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={handleCardClick}
      >
        <GlassCard hover texture>
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider" style={{ borderColor: "var(--status-danger)", background: "var(--status-danger-soft)", color: "#ff6464" }}>
                <AlertCircle size={12} />
                NO PICK
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden bg-[var(--surface-1)] flex-shrink-0">
                    {match.home_team_crest_url ? (
                      <img
                        src={match.home_team_crest_url}
                        alt={match.home_team}
                        className="w-full h-full object-contain p-1"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          e.currentTarget.nextElementSibling?.classList.remove('hidden');
                        }}
                      />
                    ) : (
                      <Target size={16} className="text-[var(--brand-gold-text)]" />
                    )}
                  </div>
                  <span className="text-sm font-bold text-[var(--text-1)] truncate">{match.home_team}</span>
                </div>

                <div className="px-2 py-1 rounded-lg bg-[var(--surface-1)] flex-shrink-0">
                  <span className="text-xs font-bold text-[var(--text-3)]">VS</span>
                </div>

                <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
                  <span className="text-sm font-bold text-[var(--text-1)] truncate text-right">{match.away_team}</span>
                  <div className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden bg-[var(--surface-1)] flex-shrink-0">
                    {match.away_team_crest_url ? (
                      <img
                        src={match.away_team_crest_url}
                        alt={match.away_team}
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <Target size={16} className="text-[var(--brand-gold-text)]" />
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-sm text-[var(--text-1)]">Hakuna soko lenye uhakika wa kutosha kwa mechi hii.</p>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <div className="flex items-center gap-3 text-xs" style={{ color: "var(--text-secondary)" }}>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" style={{ color: "var(--text-secondary)" }} />
                  <span>{match.kickoff_at ? new Date(match.kickoff_at).toLocaleString("sw-TZ", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "N/A"}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs" style={{ color: "var(--brand-gold-text)" }}>
                <TrendingUp size={12} />
                <span>Angalia Masoko</span>
              </div>
            </div>
          </div>
        </GlassCard>
      </motion.div>
    );
  }

  const selectionLabel: Record<string, string> = {
    "Home": match.home_team || "Home",
    "Draw": "Sare",
    "Away": match.away_team || "Away",
    "Yes": "Ndiyo (BTTS)",
    "No": "Hapana (BTTS)",
    "1X": "1X (Home au Draw)",
    "X2": "X2 (Away au Draw)",
    "12": "12 (Home au Away)",
    "Over": "Over",
    "Under": "Under",
  };

  const statusConfig: Record<string, { label: string; color: string; icon: LucideIcon }> = {
    "PENDING": { label: "PENDING", color: "var(--text-3)", icon: Clock },
    "LIVE": { label: "LIVE", color: "var(--status-danger-soft)", icon: Target },
    "WON": { label: "WON", color: "var(--status-success-soft)", icon: Check },
    "LOST": { label: "LOST", color: "var(--status-danger-soft)", icon: X },
    "PUSH": { label: "PUSH", color: "var(--status-warning-soft)", icon: Minus },
    "VOID": { label: "VOID", color: "rgba(156, 163, 175, 0.2)", icon: Minus },
    "CANCELLED": { label: "CANCELLED", color: "rgba(156, 163, 175, 0.2)", icon: X },
  };

  const status = ai_pick.status || "PENDING";
  const statusInfo = statusConfig[status] || statusConfig["PENDING"];
  const StatusIcon = statusInfo.icon;

  const isElite = ai_pick.tier === "ELITE";
  const isStrong = ai_pick.tier === "STRONG";
  const isMinimum = ai_pick.tier === "MINIMUM";

  const isSettled = ["WON", "LOST", "PUSH", "VOID"].includes(status);
  const probability = normalizeProbability(ai_pick.probability_percent);
  const selection = ai_pick.selection || ai_pick.option_key;

  const tierLabel = isElite ? "Elite" : isStrong ? "Strong" : isMinimum ? "Std" : "Low";

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={handleCardClick}
    >
      <GlassCard hover texture>
        <div className="p-5">
          {/* Top Header - Bashiri Pick Style */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-medium uppercase tracking-wider" style={{ borderColor: "var(--border-gold)", background: "var(--brand-highlight)", color: "var(--brand-charcoal)" }}>
                {isElite ? (
                  <motion.div
                    animate={{ rotate: [0, 5, -5, 0] }}
                    transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                  >
                    <Sparkles size={8} />
                  </motion.div>
                ) : (
                  <Brain size={8} />
                )}
                BASHIRI PICK
              </div>
              <span className="text-[10px] font-medium" style={{ color: "var(--brand-gold-text)" }}>
                {tierLabel}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold" style={{ color: "var(--brand-primary)" }}>
                {probability}%
              </span>
              {isSettled && (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg" style={{ background: status === "WON" ? "var(--status-success-soft)" : status === "LOST" ? "var(--status-danger-soft)" : "var(--status-warning-soft)" }}>
                  <StatusIcon size={12} style={{ color: status === "WON" ? "var(--status-success)" : status === "LOST" ? "var(--status-danger)" : "var(--status-warning)" }} />
                  <span className="text-[10px] font-bold" style={{ color: status === "WON" ? "var(--status-success)" : status === "LOST" ? "var(--status-danger)" : "var(--status-warning)" }}>
                    {status}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Match Result Section */}
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden bg-[var(--surface-1)] flex-shrink-0">
                {match.home_team_crest_url ? (
                  <img
                    src={match.home_team_crest_url}
                    alt={match.home_team}
                    className="w-full h-full object-contain p-1"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                    }}
                  />
                ) : (
                  <Target size={18} className="text-[var(--brand-gold-text)]" />
                )}
              </div>
              <span className="text-sm font-bold text-[var(--text-1)] truncate">{match.home_team}</span>
            </div>

            <div className="text-center">
              {isSettled ? (
                <div className="text-xl font-bold" style={{ color: status === "WON" ? "var(--status-success)" : status === "LOST" ? "var(--status-danger)" : "var(--status-warning)" }}>
                  {ai_pick.actual_home_score}-{ai_pick.actual_away_score}
                </div>
              ) : (
                <span className="text-xs font-bold text-[var(--text-3)]">VS</span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
              <span className="text-sm font-bold text-[var(--text-1)] truncate text-right">{match.away_team}</span>
              <div className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden bg-[var(--surface-1)] flex-shrink-0">
                {match.away_team_crest_url ? (
                  <img
                    src={match.away_team_crest_url}
                    alt={match.away_team}
                    className="w-full h-full object-contain p-1"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                    }}
                  />
                ) : (
                  <Target size={18} className="text-[var(--brand-gold-text)]" />
                )}
              </div>
            </div>
          </div>

          {/* Prediction Section - Main Focal Point (Bashiri Pick Style) */}
          <div className="mb-4">
            <p className="text-2xl font-bold mb-1" style={{ color: "var(--text-primary)" }}>
              {ai_pick.selection_label || (selection ? selectionLabel[selection] : null) || selection || "Hakuna pick"}
            </p>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {ai_pick.market_label}
            </p>
          </div>

          {/* Bashiri Pick Footer */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
              <Clock size={12} style={{ opacity: 0.6 }} />
              <span>
                {match.kickoff_at ? new Date(match.kickoff_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "N/A"}
              </span>
            </div>
            {!isSettled && (
              <div className="flex items-center gap-1.5 text-xs" style={{ color: "var(--brand-gold-text)" }}>
                <TrendingUp size={12} />
                <span>AI Ina Uhakika Mzuri</span>
              </div>
            )}
          </div>
        </div>
      </GlassCard>
    </motion.div>
  );
}
