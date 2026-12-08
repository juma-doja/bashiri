"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { getMatchOverview, type MatchOverview } from "@/lib/api/predictions";
import { getTipsByMatch } from "@/lib/api/tips";
import { getFeed, type Card } from "@/lib/api/feed";
import { BashiriButton } from "@/components/ui/Button";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { PremiumCard } from "@/components/ui/GlassCard";
import { motion } from "framer-motion";
import { ArrowLeft, Plus, MessageCircle, TrendingUp, Brain, Calendar, Flag } from "lucide-react";
import { useAuthStore } from "@/stores/auth.store";
import type { UserTipList } from "@/lib/types/tips";
import { TipCard } from "@/components/tips/TipCard";
import { FormResultBadge, FormSequence, getFormResultCardStyle, type FormResult } from "@/components/predictions/FormSequence";
import { PollCard } from "@/components/feed/cards/PollCard";
import { MatchHubTabs } from "@/components/match-hub/MatchHubTabs";

const DERBY_TABS = [
  { key: "stats", label: "Derby Stats" },
  { key: "h2h", label: "Head to Head" },
  { key: "poll", label: "Derby Poll" },
  { key: "history", label: "History" },
  { key: "did-you-know", label: "Did You Know" },
] as const;

type DerbyTab = (typeof DERBY_TABS)[number]["key"];

function isMatchPollCard(card: Card, matchId: number) {
  const { question, options } = card.data;
  return card.type === "POLL"
    && card.match_id === matchId
    && typeof question === "string"
    && Array.isArray(options)
    && options.length > 0
    && options.every((option) => typeof option === "string");
}

function getHistoricalFormResult(
  history: MatchOverview["head_to_head"][number],
  currentHomeTeam: string,
): FormResult | null {
  const normalizedCurrentHome = currentHomeTeam.trim().toLocaleLowerCase();
  const historyHome = history.home_team.trim().toLocaleLowerCase();
  const historyAway = history.away_team.trim().toLocaleLowerCase();
  const currentHomeWasHome = historyHome === normalizedCurrentHome;
  const currentHomeWasAway = historyAway === normalizedCurrentHome;

  if (!currentHomeWasHome && !currentHomeWasAway) return null;

  const currentHomeGoals = currentHomeWasHome ? history.home_score : history.away_score;
  const opponentGoals = currentHomeWasHome ? history.away_score : history.home_score;
  if (currentHomeGoals === opponentGoals) return "D";
  return currentHomeGoals > opponentGoals ? "W" : "L";
}

function getHistoryCardStyle(result: FormResult | null) {
  return result
    ? getFormResultCardStyle(result)
    : { background: "var(--surface-2)", borderColor: "var(--border-2)" };
}

export default function MatchOverviewPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const matchId = Number(params.matchId);
  const [data, setData] = useState<MatchOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [overviewRetryKey, setOverviewRetryKey] = useState(0);
  const [tips, setTips] = useState<UserTipList[]>([]);
  const [tipsLoading, setTipsLoading] = useState(true);
  const [tipsError, setTipsError] = useState<string | null>(null);
  const [tipsRetryKey, setTipsRetryKey] = useState(0);
  const [pollCards, setPollCards] = useState<Card[]>([]);
  const [pollLoading, setPollLoading] = useState(false);
  const [pollError, setPollError] = useState<string | null>(null);
  const [pollRetryKey, setPollRetryKey] = useState(0);
  const activeTab = DERBY_TABS.find((tab) => tab.key === searchParams.get("tab"))?.key ?? "stats";
  const { user } = useAuthStore();

  useEffect(() => {
    let cancelled = false;
    const loadTimeout = window.setTimeout(() => {
      if (!Number.isFinite(matchId) || matchId <= 0) {
        setOverviewError("Kitambulisho cha mechi si sahihi.");
        setOverviewLoading(false);
        return;
      }

      setOverviewLoading(true);
      setOverviewError(null);
      setData(null);

      getMatchOverview(matchId)
        .then((overview) => {
          if (!cancelled) setData(overview);
        })
        .catch((error) => {
          if (!cancelled) setOverviewError("Imeshindwa kupakia taarifa za mechi. Jaribu tena.");
          console.error("Failed to load match overview:", error);
        })
        .finally(() => {
          if (!cancelled) setOverviewLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimeout);
    };
  }, [matchId, overviewRetryKey]);

  useEffect(() => {
    if (!Number.isFinite(matchId) || matchId <= 0) return;

    let cancelled = false;
    const loadTimeout = window.setTimeout(() => {
      setTipsLoading(true);
      setTipsError(null);

      getTipsByMatch(matchId)
        .then((response) => {
          if (!cancelled) setTips(response.results);
        })
        .catch((error) => {
          if (!cancelled) setTipsError("Imeshindwa kupakia tips za jamii. Jaribu tena.");
          console.error("Failed to load match tips:", error);
        })
        .finally(() => {
          if (!cancelled) setTipsLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimeout);
    };
  }, [matchId, tipsRetryKey]);

  useEffect(() => {
    if (activeTab !== "poll" || !Number.isFinite(matchId) || matchId <= 0) return;

    let cancelled = false;
    const loadTimeout = window.setTimeout(() => {
      setPollLoading(true);
      setPollError(null);
      setPollCards([]);

      getFeed(1000, 0)
        .then((response) => {
          if (!cancelled) setPollCards(response.results.filter((card) => isMatchPollCard(card, matchId)));
        })
        .catch((error) => {
          if (!cancelled) setPollError("Imeshindwa kupakia kura za mechi. Jaribu tena.");
          console.error("Failed to load match polls:", error);
        })
        .finally(() => {
          if (!cancelled) setPollLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimeout);
    };
  }, [activeTab, matchId, pollRetryKey]);

  if (overviewLoading) {
    return (
      <div className="create-flow-page mx-auto max-w-2xl px-4 pt-safe pt-6 sm:px-5">
        <CardSkeleton />
      </div>
    );
  }
  if (overviewError) {
    return (
      <div className="create-flow-page mx-auto max-w-2xl px-4 pt-safe pt-6 sm:px-5">
        <PremiumCard variant="brand">
          <p role="alert" className="text-sm text-[var(--status-danger)]">{overviewError}</p>
          {Number.isFinite(matchId) && matchId > 0 && (
            <button
              type="button"
              onClick={() => setOverviewRetryKey((value) => value + 1)}
              className="mt-4 min-h-11 rounded-xl bg-[var(--brand-blue)] px-4 py-2 text-sm font-bold text-white"
            >
              Jaribu tena
            </button>
          )}
        </PremiumCard>
      </div>
    );
  }
  if (!data) return null;

  const { match, home_form, away_form, head_to_head } = data;
  const historyRecord = head_to_head.reduce(
    (record, history) => {
      const result = getHistoricalFormResult(history, match.home_team.name);
      if (result) record[result] += 1;
      return record;
    },
    { W: 0, D: 0, L: 0 },
  );
  const totalHistoricalGoals = head_to_head.reduce(
    (total, history) => total + history.home_score + history.away_score,
    0,
  );
  const averageHistoricalGoals = head_to_head.length > 0
    ? (totalHistoricalGoals / head_to_head.length).toFixed(1)
    : null;

  const handleTabChange = (tabKey: DerbyTab) => {
    router.push(`/match/${matchId}/overview?tab=${tabKey}`);
  };

  return (
    <div className="create-flow-page mx-auto max-w-2xl px-4 pt-safe pt-6 pb-6 sm:px-5">
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Rudi nyuma"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]"
        >
          <ArrowLeft size={20} />
        </button>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] px-3 py-1.5 text-[var(--brand-on-primary)]">
          <Flag size={14} />
          <p className="text-xs font-semibold uppercase tracking-wider">{match.league.name}</p>
        </div>
        {match.stage_display && (
          <span className="rounded-full border border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--brand-on-primary)]">
            {match.stage_display}
          </span>
        )}
      </div>
      <h1 className="mb-3 text-2xl font-black leading-tight tracking-tight text-[var(--brand-charcoal)] sm:text-3xl">
        {match.home_team.name} <span className="text-[var(--text-3)]">vs</span> {match.away_team.name}
      </h1>
      <div className="mb-5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-2)]">
        <div className="flex items-center gap-2 rounded-lg border border-[var(--border-2)] bg-[var(--surface-1)] px-3 py-1.5">
          <Calendar size={14} className="text-[var(--brand-blue-strong)]" />
          <span>{new Date(match.kickoff_at).toLocaleDateString("sw-TZ", { day: "numeric", month: "short", year: "numeric" })}</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-[var(--border-2)] bg-[var(--surface-1)] px-3 py-1.5">
          <Calendar size={14} className="text-[var(--text-3)]" />
          <span>{new Date(match.kickoff_at).toLocaleTimeString("sw-TZ", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      </div>

      <div className="-mx-4 sm:-mx-5">
        <MatchHubTabs matchId={matchId} active="overview" isFinished={match.status === "FINISHED"} />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" role="tablist" aria-label="Takwimu za mechi">
        {DERBY_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => handleTabChange(tab.key)}
            className="min-h-11 rounded-xl border px-3 py-2 text-xs font-bold transition-colors"
            style={{
              background: activeTab === tab.key ? "var(--brand-blue)" : "var(--surface-1)",
              borderColor: activeTab === tab.key ? "var(--brand-blue)" : "var(--border-2)",
              color: activeTab === tab.key ? "var(--brand-on-primary)" : "var(--text-2)",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <PremiumCard variant="brand" hover className="mb-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MessageCircle className="text-[var(--brand-blue)]" size={18} />
              <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">
                Community Tips {!tipsLoading && !tipsError && `(${tips.length})`}
              </p>
            </div>
            {!tipsLoading && !tipsError && tips.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-2)]">
                <TrendingUp className="text-[var(--status-success)]" size={14} />
                <span>{tips.filter((tip) => tip.status === "CORRECT").length} won</span>
              </div>
            )}
          </div>

          {tipsLoading ? (
            <CardSkeleton />
          ) : tipsError ? (
            <div className="py-4 text-center">
              <p role="alert" className="text-sm text-[var(--status-danger)]">{tipsError}</p>
              <button
                type="button"
                onClick={() => setTipsRetryKey((value) => value + 1)}
                className="mt-3 min-h-11 rounded-xl bg-[var(--brand-blue)] px-4 py-2 text-xs font-bold text-white"
              >
                Jaribu tena
              </button>
            </div>
          ) : tips.length === 0 ? (
            <div className="py-6 text-center">
              <Brain className="mx-auto mb-2 text-[var(--text-3)]" size={32} />
              <p className="mb-1 text-sm font-semibold text-[var(--text-2)]">No community tips yet</p>
              <p className="text-xs text-[var(--text-3)]">Be the first to share your prediction</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tips.slice(0, 3).map((tip) => (
                <TipCard key={tip.id} tip={tip} showTeams={false} />
              ))}
              {tips.length > 3 && (
                <button
                  type="button"
                  onClick={() => router.push(`/tips?match=${matchId}`)}
                  className="min-h-11 w-full py-2 text-xs font-bold text-[var(--brand-blue-strong)] transition hover:text-[var(--brand-blue)]"
                >
                  View all {tips.length} tips →
                </button>
              )}
            </div>
          )}
        </PremiumCard>
      </motion.div>

      {/* Tab Content */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        {activeTab === "stats" && (
          <PremiumCard variant="brand" hover className="mb-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">Form Guide</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { name: match.home_team.name, form: home_form },
                { name: match.away_team.name, form: away_form },
              ].map(({ name, form }) => (
                <div key={name} className="min-w-0 rounded-2xl border border-[var(--border-2)] bg-[var(--surface-2)] p-4">
                  <p className="mb-1 text-sm font-bold text-[var(--text-1)]">{name}</p>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <FormSequence sequence={form.sequence || ""} className="text-lg font-black tracking-widest" />
                    <span className="shrink-0 text-xs text-[var(--text-2)]">
                      Avg goals <strong className="text-[var(--text-1)]">{form.avg_goals_scored.toFixed(1)}</strong>
                    </span>
                  </div>
                  {form.matches.length > 0 ? (
                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1 custom-scrollbar">
                      {form.matches.map((entry, index) => (
                        <div
                          key={`${entry.date}-${index}`}
                          className="flex min-w-0 items-center gap-2 rounded-lg border p-2 text-xs"
                          style={getFormResultCardStyle(entry.result)}
                        >
                          <FormResultBadge result={entry.result} />
                          <span className="min-w-0 flex-1 truncate font-medium text-[var(--text-2)]">{entry.opponent}</span>
                          <span className="shrink-0 font-bold text-[var(--text-1)]">{entry.team_goals}-{entry.opponent_goals}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="py-3 text-center text-xs text-[var(--text-3)]">Hakuna data ya form</p>
                  )}
                </div>
              ))}
            </div>
          </PremiumCard>
        )}

        {activeTab === "h2h" && (
          <PremiumCard variant="brand" hover className="mb-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">Head to Head</p>
            {head_to_head.length === 0 ? (
              <p className="rounded-xl border border-[var(--border-2)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-2)]">
                Hakuna historia ya mechi kati ya timu hizi.
              </p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1 custom-scrollbar">
                {head_to_head.map((history, index) => {
                  const result = getHistoricalFormResult(history, match.home_team.name);
                  return (
                    <div
                      key={`${history.date}-${index}`}
                      className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs"
                      style={getHistoryCardStyle(result)}
                    >
                      <span className="shrink-0 text-[var(--text-3)]">{history.date}</span>
                      <span className="min-w-0 flex-1 text-right font-semibold text-[var(--text-1)]">
                        {history.home_team} {history.home_score}-{history.away_score} {history.away_team}
                      </span>
                      {result && <FormResultBadge result={result} />}
                    </div>
                  );
                })}
              </div>
            )}
          </PremiumCard>
        )}

        {activeTab === "poll" && (
          <div className="mb-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">Kura za mechi hii</p>
            {pollLoading ? (
              <CardSkeleton />
            ) : pollError ? (
              <PremiumCard variant="brand">
                <p role="alert" className="text-sm text-[var(--status-danger)]">{pollError}</p>
                <button
                  type="button"
                  onClick={() => setPollRetryKey((value) => value + 1)}
                  className="mt-3 min-h-11 rounded-xl bg-[var(--brand-blue)] px-4 py-2 text-xs font-bold text-white"
                >
                  Jaribu tena
                </button>
              </PremiumCard>
            ) : pollCards.length > 0 ? (
              pollCards.map((card) => (
                <PollCard key={card.id} cardId={card.id} data={card.data} variant="brand" />
              ))
            ) : (
              <PremiumCard variant="brand">
                <p className="text-sm text-[var(--text-2)]">Hakuna kura hai iliyounganishwa na mechi hii kwa sasa.</p>
              </PremiumCard>
            )}
          </div>
        )}

        {activeTab === "history" && (
          <PremiumCard variant="brand" hover className="mb-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">Derby History</p>
            {head_to_head.length === 0 ? (
              <p className="text-sm text-[var(--text-2)]">Hakuna historia ya mechi kati ya timu hizi.</p>
            ) : (
              <div className="space-y-3">
                {head_to_head.slice(0, 5).map((history, index) => {
                  const result = getHistoricalFormResult(history, match.home_team.name);
                  return (
                    <div key={`${history.date}-${index}`} className="rounded-xl border p-3" style={getHistoryCardStyle(result)}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs text-[var(--text-3)]">{history.date}</span>
                        {result ? <FormResultBadge result={result} /> : <span className="text-xs text-[var(--text-3)]">Matokeo</span>}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-sm font-bold text-[var(--text-1)]">{history.home_team}</span>
                        <span className="shrink-0 rounded-lg bg-[var(--brand-highlight)] px-3 py-1 text-lg font-black text-[var(--brand-charcoal)]">
                          {history.home_score}-{history.away_score}
                        </span>
                        <span className="min-w-0 truncate text-right text-sm font-bold text-[var(--text-1)]">{history.away_team}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </PremiumCard>
        )}

        {activeTab === "did-you-know" && (
          <PremiumCard variant="brand" hover className="mb-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">Did You Know?</p>
            {head_to_head.length === 0 ? (
              <p className="text-sm text-[var(--text-2)]">Hakuna historia ya kutosha kutoa takwimu kwa sasa.</p>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl bg-[var(--status-info-soft)] p-3">
                  <p className="text-xs text-[var(--brand-charcoal)]/70">Wastani wa mabao kwa mechi</p>
                  <p className="text-lg font-bold text-[var(--status-info)]">{averageHistoricalGoals}</p>
                </div>
                {historyRecord.W + historyRecord.D + historyRecord.L > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-[var(--status-success-soft)] p-3 text-center">
                      <p className="truncate text-[10px] text-[var(--brand-charcoal)]/70">{match.home_team.name}</p>
                      <p className="text-lg font-bold text-[var(--status-success)]">{historyRecord.W}</p>
                      <p className="text-[10px] text-[var(--brand-charcoal)]/70">Ushindi</p>
                    </div>
                    <div className="rounded-xl bg-[var(--status-info-soft)] p-3 text-center">
                      <p className="text-[10px] text-[var(--brand-charcoal)]/70">Sare</p>
                      <p className="text-lg font-bold text-[var(--status-info)]">{historyRecord.D}</p>
                    </div>
                    <div className="rounded-xl bg-[var(--status-danger-soft)] p-3 text-center">
                      <p className="truncate text-[10px] text-[var(--brand-charcoal)]/70">{match.away_team.name}</p>
                      <p className="text-lg font-bold text-[var(--status-danger)]">{historyRecord.L}</p>
                      <p className="text-[10px] text-[var(--brand-charcoal)]/70">Ushindi</p>
                    </div>
                  </div>
                )}
                <p className="text-[10px] text-[var(--text-3)]">
                  Imehesabiwa kutoka kwenye mechi {head_to_head.length} zilizopo kwenye historia.
                </p>
              </div>
            )}
          </PremiumCard>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <BashiriButton className="flex-1" size="lg" onClick={() => router.push(`/create/${matchId}/predict`)}>
            Ona Predictions →
          </BashiriButton>
          {user && (
            <button
              type="button"
              onClick={() => router.push(`/tips/create/${matchId}`)}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--brand-blue)] px-6 py-4 font-bold text-white transition-colors hover:bg-[var(--brand-blue-strong)]"
            >
              <Plus size={20} />
              Create Tip
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
