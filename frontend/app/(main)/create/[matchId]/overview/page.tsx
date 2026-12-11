"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { getMatchOverview, getTeamDetail, type MatchFormEntry, type MatchOverview, type TeamStanding } from "@/lib/api/predictions";
import { BookButton } from "@/components/ui/BookButton";
import { FootballFieldLoader } from "@/components/ui/Skeleton";
import { PremiumCard } from "@/components/ui/GlassCard";
import { BrandSelect } from "@/components/ui/BrandSelect";
import { motion } from "framer-motion";
import { MatchHubTabs } from "@/components/match-hub/MatchHubTabs";
import { DerbyThemeProvider } from "@/components/match-hub/DerbyThemeProvider";
import { FormResultBadge, FormSequence, getFormResultCardStyle } from "@/components/predictions/FormSequence";
import { TrendingUp, Calendar, Trophy, Flag, ArrowLeft, BookOpen, RefreshCw } from "lucide-react";
import Image from "next/image";

export default function MatchOverviewPage() {
  const router = useRouter();
  const params = useParams();
  const matchId = Number(params.matchId);
  const [data, setData] = useState<MatchOverview | null>(null);
  const [formRange, setFormRange] = useState(5);
  const [h2hRange, setH2hRange] = useState(5);
  const [homeStandings, setHomeStandings] = useState<TeamStanding | null>(null);
  const [awayStandings, setAwayStandings] = useState<TeamStanding | null>(null);
  const [standingsLoading, setStandingsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!Number.isFinite(matchId) || matchId <= 0) {
      const invalidIdTimer = window.setTimeout(() => {
        setError("Kitambulisho cha mechi si sahihi.");
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(invalidIdTimer);
    }

    let cancelled = false;
    const loadTimeout = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      getMatchOverview(matchId, formRange, h2hRange)
        .then((overview) => {
          if (!cancelled) setData(overview);
        })
        .catch((err) => {
          if (!cancelled) setError("Mechi hii haipatikani. Jaribu tena au rudi nyuma.");
          console.error("Match overview error:", err);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimeout);
    };
  }, [matchId, formRange, h2hRange, retryKey]);

  useEffect(() => {
    if (!data?.match) return;

    let cancelled = false;
    const standingsTimeout = window.setTimeout(() => {
      setHomeStandings(null);
      setAwayStandings(null);
      setStandingsLoading(true);

      Promise.allSettled([
        getTeamDetail(data.match.home_team.id),
        getTeamDetail(data.match.away_team.id),
      ]).then(([homeResult, awayResult]) => {
        if (cancelled) return;
        setHomeStandings(homeResult.status === "fulfilled" ? homeResult.value.standings : null);
        setAwayStandings(awayResult.status === "fulfilled" ? awayResult.value.standings : null);
        setStandingsLoading(false);
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(standingsTimeout);
    };
  }, [data?.match]);

  if (loading) return <div className="create-flow-page px-4 pt-safe pt-6"><FootballFieldLoader /></div>;
  if (error) return (
    <div className="create-flow-page min-h-dvh px-4 pt-safe pt-6">
      <div className="flex items-center gap-3 mb-4">
        <button 
          onClick={() => router.back()} 
          aria-label="Rudi nyuma"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]"
        >
          <ArrowLeft size={20} />
        </button>
      </div>
      <div className="rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] p-6 text-center">
        <p className="text-[var(--status-danger)] text-sm">{error}</p>
            <button
              type="button"
              onClick={() => setRetryKey((value) => value + 1)}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-[var(--brand-on-primary)]"
              style={{ background: "var(--brand-orange)" }}
            >
              <RefreshCw size={16} /> Jaribu tena
            </button>
      </div>
    </div>
  );

  if (!data) return null;

  const { match, home_form, away_form, head_to_head } = data;
  const isFinished = match.status === "FINISHED";
  const rangeOptions = [5, 10, 15, 20].map((range) => ({ value: String(range), label: String(range) }));

  return (
    <DerbyThemeProvider matchId={matchId}>
      <div className="create-flow-page">
        {/* Header */}
        <div className="max-w-2xl mx-auto px-4 sm:px-5 pt-safe pt-10 pb-6" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
          <div className="flex items-center gap-3 mb-4">
            <button 
              onClick={() => router.back()} 
              aria-label="Rudi nyuma"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]"
            >
              <ArrowLeft size={20} />
            </button>
          </div>
          
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <div className="flex items-center gap-2 rounded-full border border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] px-3 py-1.5 text-[var(--brand-on-primary)]">
              <Flag size={14} />
              <p className="text-xs font-semibold tracking-wider uppercase">
                {match.league.name}
              </p>
            </div>
            {match.stage_display && (
              <span className="rounded-full border border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--brand-on-primary)]">
                {match.stage_display}{match.group_name ? ` • ${match.group_name}` : ""}
              </span>
            )}
          </div>
          
          <h1 className="text-2xl sm:text-3xl font-black text-[var(--brand-charcoal)] mb-3 leading-tight tracking-tight">
            {match.home_team.name} <span className="text-[var(--text-3)]">vs</span> {match.away_team.name}
          </h1>
          
          <div className="flex items-center gap-4 sm:gap-6 text-xs text-[var(--text-2)] flex-wrap">
            <div className="flex items-center gap-2 rounded-lg border border-[var(--border-2)] bg-[var(--surface-1)] px-3 py-1.5">
              <Calendar size={14} className="text-[var(--brand-orange-strong)]" />
              <span className="font-medium">{new Date(match.kickoff_at).toLocaleDateString("sw-TZ", { day: "numeric", month: "short", year: "numeric" })}</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-[var(--border-2)] bg-[var(--surface-1)] px-3 py-1.5">
              <TrendingUp size={14} className="text-[var(--text-3)]" />
              <span className="font-medium">{new Date(match.kickoff_at).toLocaleTimeString("sw-TZ", { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
          </div>
        </div>

        <MatchHubTabs matchId={matchId} active="overview" isFinished={isFinished} />

        {/* Content */}
        <div className="max-w-2xl mx-auto px-4 sm:px-5 pb-6">
          {/* Form Guide */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.1, duration: 0.5 }}
            whileHover={{ scale: 1.01 }}
          >
            <PremiumCard variant="brand" hover className="mb-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Trophy size={16} className="text-[var(--brand-orange-strong)]" />
                  <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">Form Guide</p>
                </div>
                <BrandSelect
                  label="Idadi ya mechi za kuonyesha kwenye form"
                  value={String(formRange)}
                  options={rangeOptions}
                  onChange={(value) => setFormRange(Number(value))}
                  compact
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                {/* Home Team Form */}
                <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--brand-orange-soft)] p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-3 h-3 rounded-full bg-[var(--brand-orange)]" />
                    <p className="text-sm font-bold text-[var(--text-1)]">{match.home_team.name}</p>
                  </div>
                  <div className="flex items-center gap-3 mb-4">
                    <FormSequence sequence={home_form.sequence || ""} className="text-xl sm:text-2xl font-black tracking-widest break-all leading-tight" />
                    <div className="text-right shrink-0">
                      <p className="text-xs text-[var(--text-3)]">Avg Goals</p>
                      <p className="text-sm font-bold text-[var(--text-1)]">{home_form.avg_goals_scored.toFixed(1)}</p>
                    </div>
                  </div>
                  {home_form.matches && home_form.matches.length > 0 ? (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                      {home_form.matches.map((m: MatchFormEntry, i: number) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 rounded-lg border p-3 text-xs transition-shadow hover:shadow-sm"
                          style={getFormResultCardStyle(m.result)}
                        >
                          <FormResultBadge result={m.result} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              {m.opponent_crest && (
                                <Image src={m.opponent_crest} alt="" width={20} height={20} className="w-5 h-5 object-contain" />
                              )}
                              <span className="truncate font-medium text-[var(--text-2)]">{m.opponent}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] font-medium text-[var(--text-3)]">
                                {new Date(m.date).toLocaleDateString("sw-TZ", { day: "numeric", month: "short", year: "numeric" })}
                              </span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                m.is_home ? 'bg-[var(--brand-orange-soft)] text-[var(--brand-orange-strong)]' : 'bg-[var(--surface-3)] text-[var(--text-2)]'
                              }`}>
                                {m.is_home ? "HOME" : "AWAY"}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-bold text-[var(--text-1)]">{m.team_goals}-{m.opponent_goals}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-4 text-center text-xs text-[var(--text-3)]">
                      Hakuna data ya form
                    </div>
                  )}
                </div>

                {/* Away Team Form */}
                <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--surface-2)] p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-3 h-3 rounded-full bg-[var(--brand-highlight)]" />
                    <p className="text-sm font-bold text-[var(--text-1)]">{match.away_team.name}</p>
                  </div>
                  <div className="flex items-center gap-3 mb-4">
                    <FormSequence sequence={away_form.sequence || ""} className="text-xl sm:text-2xl font-black tracking-widest break-all leading-tight" />
                    <div className="text-right shrink-0">
                      <p className="text-xs text-[var(--text-3)]">Avg Goals</p>
                      <p className="text-sm font-bold text-[var(--text-1)]">{away_form.avg_goals_scored.toFixed(1)}</p>
                    </div>
                  </div>
                  {away_form.matches && away_form.matches.length > 0 ? (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                      {away_form.matches.map((m: MatchFormEntry, i: number) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 rounded-lg border p-3 text-xs transition-shadow hover:shadow-sm"
                          style={getFormResultCardStyle(m.result)}
                        >
                          <FormResultBadge result={m.result} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              {m.opponent_crest && (
                                <Image src={m.opponent_crest} alt="" width={20} height={20} className="w-5 h-5 object-contain" />
                              )}
                              <span className="truncate font-medium text-[var(--text-2)]">{m.opponent}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] font-medium text-[var(--text-3)]">
                                {new Date(m.date).toLocaleDateString("sw-TZ", { day: "numeric", month: "short", year: "numeric" })}
                              </span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                m.is_home ? 'bg-[var(--brand-orange-soft)] text-[var(--brand-orange-strong)]' : 'bg-[var(--surface-3)] text-[var(--text-2)]'
                              }`}>
                                {m.is_home ? "HOME" : "AWAY"}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-bold text-[var(--text-1)]">{m.team_goals}-{m.opponent_goals}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-4 text-center text-xs text-[var(--text-3)]">
                      Hakuna data ya form
                    </div>
                  )}
                </div>
              </div>
            </PremiumCard>
          </motion.div>

          {/* Head to Head */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.2, duration: 0.5 }}
            whileHover={{ scale: 1.01 }}
          >
            <PremiumCard variant="brand" hover className="mb-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-[var(--brand-orange-strong)]" />
                  <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">Head to Head</p>
                </div>
                <BrandSelect
                  label="Idadi ya mechi za kuonyesha kwenye historia"
                  value={String(h2hRange)}
                  options={rangeOptions}
                  onChange={(value) => setH2hRange(Number(value))}
                  compact
                />
              </div>
              {head_to_head.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-1)] bg-[var(--surface-2)] py-8 text-center">
                  <TrendingUp size={32} className="mx-auto mb-3 text-[var(--text-3)]" />
                  <p className="text-sm text-[var(--text-2)]">Hakuna historia ya mechi kati ya timu hizi.</p>
                </div>
              ) : (
                <>
                {head_to_head.length < h2hRange && (
                  <p className="mb-3 text-xs text-[var(--text-2)]" role="status">
                    Zinaonyeshwa mechi {head_to_head.length} kati ya {h2hRange} ulizochagua — hizo ndizo zilizopo kwenye historia yetu.
                  </p>
                )}
                <div className="space-y-3 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                  {head_to_head.map((h: MatchOverview["head_to_head"][number], i: number) => (
                    <div key={i} className="rounded-xl border border-[var(--border-gold)] bg-[var(--brand-orange-soft)] p-4 transition-colors hover:border-[var(--brand-orange)]">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="min-w-0 text-xs font-medium text-[var(--text-3)]">
                            {new Date(h.date).toLocaleDateString("sw-TZ", { day: "numeric", month: "short", year: "numeric" })}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-1 justify-center sm:justify-end">
                          <span className="text-sm font-medium text-[var(--text-2)]">{h.home_team}</span>
                          <div className="rounded-lg border border-[var(--border-gold)] bg-[var(--brand-highlight)] px-3 py-1">
                            <span className="text-lg font-bold text-[var(--brand-charcoal)]">{h.home_score}-{h.away_score}</span>
                          </div>
                          <span className="text-sm font-medium text-[var(--text-2)]">{h.away_team}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                </>
              )}
            </PremiumCard>
          </motion.div>

          {/* League Standings */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.25, duration: 0.5 }}
            whileHover={{ scale: 1.01 }}
          >
            <PremiumCard variant="brand" hover className="mb-6">
              <div className="flex items-center gap-2 mb-4">
                <Trophy size={16} className="text-[var(--brand-orange-strong)]" />
                <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">League Standings</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Home Team Standings */}
                {homeStandings ? (
                  <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--brand-orange-soft)] p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 rounded-full bg-[var(--brand-orange)]" />
                      <p className="text-sm font-bold text-[var(--text-1)]">{match.home_team.name}</p>
                    </div>
                    <div className="grid grid-cols-4 gap-3 text-center">
                      <div className="rounded-lg border border-[var(--border-1)] bg-[var(--surface-1)] p-2">
                        <div className="text-xl font-bold text-[var(--brand-orange-strong)]">#{homeStandings.position}</div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--text-3)]">Pos</div>
                      </div>
                      <div className="rounded-lg border border-[var(--border-1)] bg-[var(--surface-1)] p-2">
                        <div className="text-xl font-bold text-[var(--text-1)]">{homeStandings.points}</div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--text-3)]">Pts</div>
                      </div>
                      <div className="rounded-lg border border-[var(--border-1)] bg-[var(--surface-1)] p-2">
                        <div className="text-xl font-bold text-[var(--status-success)]">{homeStandings.won}</div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--text-3)]">W</div>
                      </div>
                      <div className="rounded-lg border border-[var(--border-1)] bg-[var(--surface-1)] p-2">
                        <div className="text-xl font-bold text-[var(--text-1)]">{homeStandings.matches_played}</div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--text-3)]">P</div>
                      </div>
                    </div>
                  </div>
                ) : standingsLoading ? (
                  <div className="animate-pulse rounded-xl border border-[var(--border-2)] bg-[var(--surface-1)] p-4" aria-label="Inapakia standings">
                    <div className="mb-4 h-4 w-2/3 rounded bg-[var(--surface-3)]" />
                    <div className="grid grid-cols-4 gap-3">
                      {[1, 2, 3, 4].map((item) => <div key={item} className="h-14 rounded-lg bg-[var(--surface-3)]" />)}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--brand-orange-soft)] p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 rounded-full bg-[var(--brand-orange)]" />
                      <p className="text-sm font-bold text-[var(--text-1)]">{match.home_team.name}</p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface-1)] py-4 text-center">
                      <Trophy size={24} className="mx-auto mb-2 text-[var(--text-3)]" />
                      <p className="text-xs text-[var(--text-3)]">Standings not available</p>
                    </div>
                  </div>
                )}

                {/* Away Team Standings */}
                {awayStandings ? (
                  <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--surface-2)] p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 rounded-full bg-[var(--brand-highlight)]" />
                      <p className="text-sm font-bold text-[var(--text-1)]">{match.away_team.name}</p>
                    </div>
                    <div className="grid grid-cols-4 gap-3 text-center">
                      <div className="rounded-lg border border-[var(--border-1)] bg-[var(--surface-1)] p-2">
                        <div className="text-xl font-bold text-[var(--brand-charcoal)]">#{awayStandings.position}</div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--text-3)]">Pos</div>
                      </div>
                      <div className="rounded-lg border border-[var(--border-1)] bg-[var(--surface-1)] p-2">
                        <div className="text-xl font-bold text-[var(--text-1)]">{awayStandings.points}</div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--text-3)]">Pts</div>
                      </div>
                      <div className="rounded-lg border border-[var(--border-1)] bg-[var(--surface-1)] p-2">
                        <div className="text-xl font-bold text-[var(--status-success)]">{awayStandings.won}</div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--text-3)]">W</div>
                      </div>
                      <div className="rounded-lg border border-[var(--border-1)] bg-[var(--surface-1)] p-2">
                        <div className="text-xl font-bold text-[var(--text-1)]">{awayStandings.matches_played}</div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--text-3)]">P</div>
                      </div>
                    </div>
                  </div>
                ) : standingsLoading ? (
                  <div className="animate-pulse rounded-xl border border-[var(--border-2)] bg-[var(--surface-1)] p-4" aria-label="Inapakia standings">
                    <div className="mb-4 h-4 w-2/3 rounded bg-[var(--surface-3)]" />
                    <div className="grid grid-cols-4 gap-3">
                      {[1, 2, 3, 4].map((item) => <div key={item} className="h-14 rounded-lg bg-[var(--surface-3)]" />)}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--surface-2)] p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 rounded-full bg-[var(--brand-highlight)]" />
                      <p className="text-sm font-bold text-[var(--text-1)]">{match.away_team.name}</p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface-1)] py-4 text-center">
                      <Trophy size={24} className="mx-auto mb-2 text-[var(--text-3)]" />
                      <p className="text-xs text-[var(--text-3)]">Standings not available</p>
                    </div>
                  </div>
                )}
              </div>
            </PremiumCard>
          </motion.div>

          {/* CTA Button */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.35, duration: 0.5 }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="relative"
          >
            <div className="absolute inset-0 -z-10 animate-pulse rounded-2xl bg-gradient-to-r from-[var(--brand-orange)]/20 to-[var(--brand-highlight)]/20 blur-xl" />
            <BookButton 
              onClick={() => router.push(`/create/${matchId}/predict`)} 
              icon={BookOpen}
              className="w-full h-14 sm:h-16 text-base sm:text-lg font-bold"
            >
              Ona Predictions
            </BookButton>
          </motion.div>
        </div>
      </div>
    </DerbyThemeProvider>
  );
}