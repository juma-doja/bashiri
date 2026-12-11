"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { getTeamDetail, TeamDetail, Match } from "@/lib/api/predictions";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { GlassCard } from "@/components/ui/GlassCard";
import { FormSequence } from "@/components/predictions/FormSequence";
import { motion } from "framer-motion";
import { ArrowLeft, TrendingUp, Trophy, Flag, Calendar, Target, Shield, Zap } from "lucide-react";
import { format } from "date-fns";

export default function TeamDetailPage() {
  const router = useRouter();
  const params = useParams();
  const teamId = Number(params.teamId);
  const [data, setData] = useState<TeamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"fixtures" | "results" | "table">("fixtures");

  useEffect(() => {
    getTeamDetail(teamId).then((teamData) => {
      setData(teamData);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });
  }, [teamId]);

  if (loading) return <div className="px-4 pt-safe pt-6"><CardSkeleton /></div>;
  if (!data) return <div className="px-4 pt-safe pt-6 text-center text-[var(--text-2)]">Team not found</div>;

  const { team, league, standings, upcoming_matches, finished_matches } = data;

  return (
    <div className="min-h-dvh bg-[var(--surface-0)] pb-8">
      {/* Header */}
      <div className="max-w-2xl mx-auto px-4 sm:px-5 pt-safe pt-10 pb-6" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
        <div className="flex items-center gap-3 mb-4">
          <button onClick={() => router.back()} aria-label="Rudi nyuma">
            <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
          </button>
        </div>

        {/* Team Hero */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-6">
          {team.crest_url && (
            <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-[var(--surface-1)] flex items-center justify-center overflow-hidden border-2 border-[var(--border-1)]">
              <img src={team.crest_url} alt={team.name} className="w-16 h-16 object-contain" />
            </div>
          )}
          <h1 className="text-2xl sm:text-3xl font-black text-[var(--brand-blue-strong)] mb-2">{team.name}</h1>
          {league && (
            <div className="flex items-center justify-center gap-2 text-xs text-[var(--text-3)]">
              {league.logo_url && (
                <img src={league.logo_url} alt={league.name} className="w-4 h-4 object-contain" />
              )}
              <Flag size={12} />
              <span>{league.name}</span>
            </div>
          )}
        </motion.div>

        {/* Standings Card */}
        {standings && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <GlassCard hover texture className="mb-4 overflow-hidden">
              <div className="p-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Trophy size={16} className="text-[var(--brand-gold-text)]" />
                    <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>Current Standings</p>
                  </div>
                  <div className="text-xl font-black px-2 py-1 rounded-lg bg-[var(--brand-highlight)]" style={{ color: "var(--brand-charcoal)" }}>#{standings.position}</div>
                </div>
                <div className="grid grid-cols-4 gap-3 text-center">
                  <div>
                    <div className="text-lg font-bold text-[var(--text-1)]">{standings.points}</div>
                    <div className="text-[10px] text-[var(--text-3)]">Points</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-[var(--text-1)]">{standings.won}</div>
                    <div className="text-[10px] text-[var(--text-3)]">Won</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-[var(--text-1)]">{standings.draw}</div>
                    <div className="text-[10px] text-[var(--text-3)]">Draw</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-[var(--text-1)]">{standings.lost}</div>
                    <div className="text-[10px] text-[var(--text-3)]">Lost</div>
                  </div>
                </div>
                {standings.form && (
                  <div className="mt-4 pt-4 border-t border-[var(--border-1)]">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-bold text-[var(--text-2)]">Form</p>
                      <FormSequence sequence={standings.form} className="gap-0.5 text-xs font-bold tracking-wider" />
                    </div>
                  </div>
                )}
              </div>
            </GlassCard>
          </motion.div>
        )}

        {/* Stats Overview */}
        {standings && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <div className="grid grid-cols-3 gap-3 mb-4">
              <GlassCard className="text-center p-3">
                <Target size={16} className="mx-auto mb-2 text-[var(--status-success)]" />
                <div className="text-lg font-bold text-[var(--text-1)]">{standings.goals_for}</div>
                <div className="text-[10px] text-[var(--text-3)]">Goals For</div>
              </GlassCard>
              <GlassCard className="text-center p-3">
                <Shield size={16} className="mx-auto mb-2 text-[var(--status-danger)]" />
                <div className="text-lg font-bold text-[var(--text-1)]">{standings.goals_against}</div>
                <div className="text-[10px] text-[var(--text-3)]">Goals Against</div>
              </GlassCard>
              <GlassCard className="text-center p-3">
                <Zap size={16} className="mx-auto mb-2 text-[var(--status-warning)]" />
                <div className="text-lg font-bold text-[var(--text-1)]">{standings.form_rating.toFixed(0)}</div>
                <div className="text-[10px] text-[var(--text-3)]">Form Rating</div>
              </GlassCard>
            </div>
          </motion.div>
        )}

        {/* Tabs */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <div className="flex gap-2 mb-4">
            {(["fixtures", "results", "table"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all ${
                  activeTab === tab
                    ? "bg-[#D4AF37] text-black"
                    : "bg-[var(--surface-1)] text-[var(--text-2)] hover:bg-[var(--surface-2)]"
                }`}
              >
                {tab === "fixtures" ? "Fixtures" : tab === "results" ? "Results" : "Table"}
              </button>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Content */}
      <div className="max-w-2xl mx-auto px-4 sm:px-5 pb-6">
        {activeTab === "fixtures" && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            {upcoming_matches.length > 0 ? (
              <div className="space-y-3">
                {upcoming_matches.map((match, index) => (
                  <GlassCard key={match.id} hover texture className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Flag size={12} className="text-[var(--brand-gold-text)]" />
                        <p className="text-xs font-semibold text-[var(--text-2)]">{match.league.name}</p>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-[var(--text-3)]">
                        <Calendar size={10} />
                        <span>{format(new Date(match.kickoff_at), "MMM d, HH:mm")}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className={`text-sm font-bold ${match.home_team.id === teamId ? 'text-[var(--status-success)]' : 'text-[var(--brand-blue-strong)]'}`}>
                          {match.home_team.name}
                        </p>
                      </div>
                      <div className="px-3 py-1 rounded-lg bg-[var(--surface-1)] text-xs font-bold text-[var(--text-3)]">
                        VS
                      </div>
                      <div className="flex-1 text-right">
                        <p className={`text-sm font-bold ${match.away_team.id === teamId ? 'text-[var(--status-success)]' : 'text-[var(--brand-blue-strong)]'}`}>
                          {match.away_team.name}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => router.push(`/create/${match.id}/overview`)}
                      className="w-full mt-3 py-2 rounded-lg text-xs font-bold bg-[var(--brand-blue-strong)] text-[var(--brand-on-primary)] hover:bg-[var(--brand-blue-strong)] transition-all"
                    >
                      View Match
                    </button>
                  </GlassCard>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--text-3)]">No upcoming fixtures</div>
            )}
          </motion.div>
        )}

        {activeTab === "results" && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            {finished_matches.length > 0 ? (
              <div className="space-y-3">
                {finished_matches.map((match, index) => (
                  <GlassCard key={match.id} hover texture className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Flag size={12} className="text-[var(--brand-gold-text)]" />
                        <p className="text-xs font-semibold text-[var(--text-2)]">{match.league.name}</p>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-[var(--text-3)]">
                        <Calendar size={10} />
                        <span>{format(new Date(match.kickoff_at), "MMM d, HH:mm")}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className={`text-sm font-bold ${match.home_team.id === teamId ? 'text-[var(--status-success)]' : 'text-[var(--brand-blue-strong)]'}`}>
                          {match.home_team.name}
                        </p>
                      </div>
                      <div className="px-3 py-1 rounded-lg bg-[var(--surface-1)] text-sm font-bold text-[var(--text-1)]">
                        {match.home_score} - {match.away_score}
                      </div>
                      <div className="flex-1 text-right">
                        <p className={`text-sm font-bold ${match.away_team.id === teamId ? 'text-[var(--status-success)]' : 'text-[var(--brand-blue-strong)]'}`}>
                          {match.away_team.name}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => router.push(`/create/${match.id}/overview`)}
                      className="w-full mt-3 py-2 rounded-lg text-xs font-bold bg-[var(--brand-blue-strong)] text-[var(--brand-on-primary)] hover:bg-[var(--brand-blue-strong)] transition-all"
                    >
                      View Match
                    </button>
                  </GlassCard>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--text-3)]">No recent results</div>
            )}
          </motion.div>
        )}

        {activeTab === "table" && league && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <button
              onClick={() => router.push(`/league/${league.code}`)}
              className="w-full mb-4 py-3 rounded-xl text-sm font-bold bg-[var(--brand-blue-strong)] text-[var(--brand-on-primary)] hover:bg-[var(--brand-blue-strong)] transition-all"
            >
              View Full League Table
            </button>
            {standings ? (
              <GlassCard texture className="overflow-hidden">
                <div className="px-3 py-2 bg-[var(--surface-1)] text-[10px] font-bold text-[var(--text-3)] uppercase tracking-wider">
                  Current Position
                </div>
                <div className="grid grid-cols-4 gap-2 px-3 py-3">
                  <div>
                    <div className="text-lg font-bold text-[var(--text-1)]">{standings.position}</div>
                    <div className="text-[10px] text-[var(--text-3)]">Position</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-[var(--text-1)]">{standings.points}</div>
                    <div className="text-[10px] text-[var(--text-3)]">Points</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-[var(--text-1)]">{standings.won}</div>
                    <div className="text-[10px] text-[var(--text-3)]">Won</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-[var(--text-1)]">{standings.matches_played}</div>
                    <div className="text-[10px] text-[var(--text-3)]">Played</div>
                  </div>
                </div>
              </GlassCard>
            ) : (
              <div className="text-center py-8 text-[var(--text-3)]">
                Standings data not available for this team
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}