"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { getMatchOverview, type MatchFormEntry, type MatchOverview } from "@/lib/api/predictions";
import { BashiriButton } from "@/components/ui/Button";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { PremiumCard } from "@/components/ui/GlassCard";
import { motion } from "framer-motion";
import { FormResultBadge, FormSequence } from "@/components/predictions/FormSequence";
import { ArrowLeft, RefreshCw } from "lucide-react";

export default function MatchIdPage() {
  const router = useRouter();
  const params = useParams();
  const matchId = Number(params.matchId);
  const [data, setData] = useState<MatchOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const requestTimer = window.setTimeout(() => {
      setData(null);
      setLoading(true);
      setError(null);

      if (!Number.isSafeInteger(matchId) || matchId <= 0) {
        setError("Kitambulisho cha mechi si sahihi.");
        setLoading(false);
        return;
      }

      getMatchOverview(matchId)
        .then((overview) => {
          if (!overview?.match) throw new Error("match-overview-unavailable");
          if (!cancelled) setData(overview);
        })
        .catch((requestError) => {
          if (!cancelled) setError("Mechi hii haipatikani. Jaribu tena au rudi nyuma.");
          console.error("Create match overview error:", requestError);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(requestTimer);
    };
  }, [matchId, retryKey]);

  if (loading) return <div className="create-flow-page px-4 pt-safe pt-6"><CardSkeleton /></div>;

  if (error) {
    return (
      <div className="create-flow-page min-h-dvh px-4 pt-safe pt-6">
        <div className="mx-auto max-w-3xl">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Rudi nyuma"
            className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] p-6 text-center">
            <p role="alert" className="text-sm text-[var(--status-danger)]">{error}</p>
            <BashiriButton
              className="mt-4 inline-flex items-center gap-2"
              onClick={() => setRetryKey((value) => value + 1)}
            >
              <RefreshCw size={16} /> Jaribu tena
            </BashiriButton>
          </div>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { match, home_form, away_form, head_to_head } = data;

  return (
    <div className="create-flow-page mx-auto max-w-3xl px-4 pt-safe pt-6 pb-6 sm:px-5">
      <span className="mb-2 inline-flex rounded-full border border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--brand-on-primary)]">
        {match.league.name}
      </span>
      <h1 className="mb-5 text-xl font-black text-[var(--brand-blue-strong)]">{match.home_team.name} vs {match.away_team.name}</h1>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <PremiumCard variant="brand" hover className="mb-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">Form Guide</p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="mb-1 text-xs text-[var(--text-1)]">{match.home_team.name}</p>
              <FormSequence sequence={home_form.sequence || ""} className="mb-2 text-lg font-black tracking-widest" />
              {home_form.matches && home_form.matches.length > 0 && (
                <div className="space-y-1">
                  {home_form.matches.map((m: MatchFormEntry, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <FormResultBadge result={m.result} />
                      <span className="flex-1 truncate text-[var(--text-2)]">{m.opponent}</span>
                      <span className="font-semibold text-[var(--text-1)]">{m.team_goals}-{m.opponent_goals}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <p className="mb-1 text-xs text-[var(--text-1)]">{match.away_team.name}</p>
              <FormSequence sequence={away_form.sequence || ""} className="mb-2 text-lg font-black tracking-widest" />
              {away_form.matches && away_form.matches.length > 0 && (
                <div className="space-y-1">
                  {away_form.matches.map((m: MatchFormEntry, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <FormResultBadge result={m.result} />
                      <span className="flex-1 truncate text-[var(--text-2)]">{m.opponent}</span>
                      <span className="font-semibold text-[var(--text-1)]">{m.team_goals}-{m.opponent_goals}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </PremiumCard>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <PremiumCard variant="brand" hover className="mb-6">
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">Head to Head</p>
          {head_to_head.length === 0 ? (
            <p className="text-xs text-[var(--text-3)]">Hakuna historia ya mechi kati ya timu hizi.</p>
          ) : (
            <div className="space-y-2">
              {head_to_head.map((h: MatchOverview["head_to_head"][number], i: number) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-3)]">{h.date}</span>
                  <span className="font-bold text-[var(--text-1)]">{h.home_team} {h.home_score}-{h.away_score} {h.away_team}</span>
                </div>
              ))}
            </div>
          )}
        </PremiumCard>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <BashiriButton className="w-full" size="lg" onClick={() => router.push(`/create/${matchId}/predict`)}>
          Ona Predictions →
        </BashiriButton>
      </motion.div>
    </div>
  );
}
