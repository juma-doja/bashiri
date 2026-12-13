"use client";

import { useEffect, useState } from "react";
import { getBashiriPickAnalytics, getLeagues, BashiriPickAnalytics, League } from "@/lib/api/predictions";
import { ArrowLeft, TrendingUp, TrendingDown, Target, Calendar, Filter, Trophy, Activity, BarChart3 } from "lucide-react";
import { useRouter } from "next/navigation";
import { CardSkeleton, FootballFieldLoader } from "@/components/ui/Skeleton";
import { AccuracySphere } from "@/components/profile/AccuracySphere";
import { MarketMasteryHeatmap } from "@/components/profile/MarketMasteryHeatmap";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function BashiriPickAnalyticsPage() {
  const router = useRouter();
  const [analytics, setAnalytics] = useState<BashiriPickAnalytics | null>(null);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedLeague, setSelectedLeague] = useState<string>("");
  const [selectedRange, setSelectedRange] = useState<"last_7_days" | "last_30_days" | "last_90_days">("last_30_days");

  useEffect(() => {
    loadLeagues();
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [selectedLeague, selectedRange]);

  const loadLeagues = async () => {
    try {
      const data = await getLeagues();
      setLeagues(data);
    } catch (err) {
      console.error("Failed to load leagues:", err);
    }
  };

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);

      const params: Record<string, string | number> = {
        range: selectedRange,
      };

      if (selectedLeague) params.league = selectedLeague;

      const data = await getBashiriPickAnalytics(params);
      setAnalytics(data);
    } catch (err) {
      console.error("Failed to load analytics:", err);
      setError("Imeshindikana kupata taarifa za analytics.");
    } finally {
      setLoading(false);
    }
  };

  const getAccuracyColor = (accuracy: number | null) => {
    if (accuracy === null) return "var(--text-3)";
    if (accuracy >= 70) return "var(--status-success)";
    if (accuracy >= 50) return "var(--status-warning)";
    return "var(--status-danger)";
  };

  const formatMarketLabel = (market: string) => {
    const normalized = market.trim().toUpperCase();
    const labels: Record<string, string> = {
      "1X2": "1X2",
      BTTS: "BTTS",
      OVER_UNDER_0_5: "Goals · Over/Under 0.5",
      OVER_UNDER_1_5: "Goals · Over/Under 1.5",
      OVER_UNDER_2_5: "Goals · Over/Under 2.5",
      DOUBLE_CHANCE: "Double Chance",
      HOME_GOALS_OVER_0_5: "Home goals · Over 0.5",
      HOME_GOALS_OVER_1_5: "Home goals · Over 1.5",
      AWAY_GOALS_OVER_0_5: "Away goals · Over 0.5",
      AWAY_GOALS_OVER_1_5: "Away goals · Over 1.5",
    };
    if (labels[normalized]) return labels[normalized];
    return normalized.toLowerCase()
      .split("_")
      .map((part) => (/^\d+$/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)))
      .join(" ")
      .replace(/(Over|Under) (\d+) (\d+)/i, (_match, direction: string, whole: string, fraction: string) => `${direction} ${whole}.${fraction}`);
  };

  if (loading) {
    return (
      <main className="analytics-page min-h-screen px-4 pb-8 pt-6 sm:px-5 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <header className="mb-6 flex items-center gap-3">
            <button
              onClick={() => router.back()}
              aria-label="Rudi nyuma"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-1)] bg-[var(--surface-1)] text-[var(--text-2)] transition hover:border-[var(--border-1)] hover:bg-[var(--surface-2)]"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--text-secondary)]">Performance</p>
              <h1 className="text-xl font-black text-[var(--brand-blue-strong)] sm:text-2xl">Bashiri Pick Analytics</h1>
            </div>
          </header>
          <FootballFieldLoader />
        </div>
      </main>
    );
  }

  if (error || !analytics) {
    return (
      <main className="analytics-page min-h-screen px-4 pb-8 pt-6 sm:px-5 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <header className="mb-6 flex items-center gap-3">
            <button
              onClick={() => router.back()}
              aria-label="Rudi nyuma"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-1)] bg-[var(--surface-1)] text-[var(--text-2)] transition hover:border-[var(--border-1)] hover:bg-[var(--surface-2)]"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--text-secondary)]">Performance</p>
              <h1 className="text-xl font-black text-[var(--brand-blue-strong)] sm:text-2xl">Bashiri Pick Analytics</h1>
            </div>
          </header>

          <div className="glass-panel rounded-3xl p-6 text-center">
            <p className="text-sm text-[var(--text-2)]">{error || "Taarifa za analytics hazipatikani."}</p>
          </div>
        </div>
      </main>
    );
  }

  const accuracyColor = getAccuracyColor(analytics.summary.accuracy);
  const summaryCards = [
    {
      label: "Accuracy",
      value: analytics.summary.accuracy === null ? "—" : `${analytics.summary.accuracy}%`,
      detail: analytics.summary.accuracy === null ? "No settled decisions" : `${analytics.summary.won}/${analytics.summary.decision_picks} decisions`,
      tint: accuracyColor,
      icon: BarChart3,
    },
    {
      label: "Current Streak",
      value: `${analytics.summary.current_streak}`,
      detail: `Best: ${analytics.summary.best_streak}`,
      tint: "#B45309",
      icon: Activity,
    },
    {
      label: "Wins",
      value: `${analytics.summary.won}`,
      detail: "Settled results",
      tint: "var(--status-success)",
      icon: Trophy,
    },
    {
      label: "Losses",
      value: `${analytics.summary.lost}`,
      detail: "Unsuccessful picks",
      tint: "var(--status-danger)",
      icon: TrendingDown,
    },
  ];

  const fieldClass =
    "w-full rounded-2xl border border-[var(--border-1)] bg-[var(--surface-1)] px-3 py-2.5 text-sm text-[var(--text-1)] placeholder:text-[var(--text-3)] outline-none transition focus:border-[var(--brand-primary)] focus:bg-[var(--surface-1)]";

  const marketMasteryByLabel = new Map<string, { total: number; won: number }>();
  for (const market of analytics.market_breakdown) {
    const label = formatMarketLabel(market.market);
    const current = marketMasteryByLabel.get(label) || { total: 0, won: 0 };
    current.total += market.total;
    current.won += market.won;
    marketMasteryByLabel.set(label, current);
  }
  const marketMastery = Array.from(marketMasteryByLabel, ([market, stats]) => ({
    key: market.toLocaleLowerCase(),
    market,
    accuracy: stats.total > 0 ? Math.round((stats.won / stats.total) * 1000) / 10 : null,
    predictions: stats.total,
  }));

  return (
    <main className="analytics-page min-h-screen px-4 pb-32 pt-6 sm:px-5 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.back()}
              aria-label="Rudi nyuma"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-1)] bg-[var(--surface-1)] text-[var(--text-2)] transition hover:border-[var(--border-1)] hover:bg-[var(--surface-2)]"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--text-secondary)]">Performance</p>
              <h1 className="text-xl font-black text-[var(--brand-blue-strong)] sm:text-2xl">Bashiri Pick Analytics</h1>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-[var(--brand-primary)]/30 bg-[var(--brand-primary)]/25 px-3 py-1.5 sm:flex">
            <span className="h-2 w-2 rounded-full bg-[var(--brand-primary)]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--brand-primary)]">TopPickCard</span>
          </div>
        </header>

        <section className="glass-panel rounded-3xl p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2 text-[var(--text-1)]">
            <Filter size={16} className="text-[var(--brand-primary)]" />
            <span className="text-sm font-bold">Filters</span>
            <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--text-3)]">one pick per match</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-3)]">League</label>
              <select value={selectedLeague} onChange={(e) => setSelectedLeague(e.target.value)} className={fieldClass}>
                <option value="">All Leagues</option>
                {leagues.map((league) => (
                  <option key={league.code} value={league.name}>
                    {league.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-3)]">Range</label>
              <select
                value={selectedRange}
                onChange={(e) => setSelectedRange(e.target.value as "last_7_days" | "last_30_days" | "last_90_days")}
                className={fieldClass}
              >
                <option value="last_7_days">Last 7 Days</option>
                <option value="last_30_days">Last 30 Days</option>
                <option value="last_90_days">Last 90 Days</option>
              </select>
            </div>
          </div>
          <p className="mt-3 text-xs leading-5 text-[var(--text-2)]">
            Accuracy = wins ÷ (wins + losses). Void, push na picks ambazo bado hazijatulia hazijumuishwi.
            {" "}Maamuzi: {analytics.summary.decision_picks}; void: {analytics.summary.void}; push: {analytics.summary.push}; pending: {analytics.summary.total_picks - analytics.summary.settled_picks}.
          </p>
        </section>

        <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {summaryCards.map(({ label, value, detail, tint, icon: Icon }) => (
            <article
              key={label}
              className="glass-panel rounded-3xl p-3 transition duration-200 hover:-translate-y-0.5 hover:border-[var(--border-1)] sm:p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-3)]">{label}</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl" style={{ background: tint, color: "#FFFFFF" }}>
                  <Icon size={16} />
                </div>
              </div>
              <p className="text-2xl font-black text-[var(--text-1)] sm:text-3xl" style={{ color: label === "Accuracy" ? tint : undefined }}>
                {value}
              </p>
              <p className="mt-2 text-xs text-[var(--text-2)]">{detail}</p>
            </article>
          ))}
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[0.85fr_1.5fr]">
          <article className="glass-panel rounded-3xl p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="text-[var(--brand-primary)]" size={16} />
                <h2 className="text-sm font-bold text-[var(--brand-blue-strong)]">Accuracy Sphere</h2>
              </div>
              <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--text-3)]">3D visualization</span>
            </div>
            <div className="flex justify-center">
              {analytics.summary.accuracy === null ? (
                <p className="py-20 text-sm text-[var(--text-2)]">Hakuna matokeo yaliyotulia kwenye kipindi hiki.</p>
              ) : <AccuracySphere accuracy={analytics.summary.accuracy} size={220} />}
            </div>
          </article>

          <article className="glass-panel rounded-3xl p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="text-[var(--brand-primary)]" size={16} />
                <h2 className="text-sm font-bold text-[var(--brand-blue-strong)]">Market Mastery</h2>
              </div>
              <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--text-3)]">Heatmap</span>
            </div>
            <MarketMasteryHeatmap data={marketMastery} />
          </article>
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_0.95fr]">
          <article className="glass-panel rounded-3xl p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <Calendar className="text-[var(--brand-primary)]" size={16} />
              <h2 className="text-sm font-bold text-[var(--brand-blue-strong)]">Daily Trend</h2>
            </div>
            <div className="h-64 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.daily_trend}>
                  <CartesianGrid strokeDasharray="4 4" stroke="rgba(32,33,31,0.12)" />
                  <XAxis
                    dataKey="date"
                    stroke="var(--text-3)"
                    tick={{ fill: "var(--text-3)", fontSize: 10 }}
                    tickFormatter={(value) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  />
                  <YAxis stroke="var(--text-3)" tick={{ fill: "var(--text-3)", fontSize: 10 }} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--surface-1)",
                      border: "1px solid var(--border-1)",
                      borderRadius: "12px",
                    }}
                    labelStyle={{ color: "var(--text-1)" }}
                    itemStyle={{ color: "var(--brand-blue-strong)" }}
                    formatter={(value) => [value == null ? "Hakuna maamuzi" : `${Number(value)}%`, "Accuracy"]}
                  />
                  <Line type="monotone" dataKey="accuracy" stroke="var(--brand-blue-strong)" strokeWidth={3} dot={{ fill: "var(--brand-blue-strong)", r: 3 }} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </article>

          <aside className="glass-panel rounded-3xl p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <Target className="text-[var(--brand-primary)]" size={16} />
              <h2 className="text-sm font-bold text-[var(--brand-blue-strong)]">Key Takeaways</h2>
            </div>

            <div className="space-y-3 text-sm">
              <div className="rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-3 shadow-[var(--card-shadow)]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--text-3)]">Settled picks</p>
                <p className="mt-2 text-2xl font-black text-[var(--text-1)]">{analytics.summary.settled_picks}</p>
              </div>
              <div className="rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-3 shadow-[var(--card-shadow)]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--text-3)]">Current streak</p>
                <p className="mt-2 text-2xl font-black text-[var(--text-1)]">{analytics.summary.current_streak}</p>
              </div>
              <div className="rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-3 shadow-[var(--card-shadow)]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--text-3)]">Best streak</p>
                <p className="mt-2 text-2xl font-black text-[var(--text-1)]">{analytics.summary.best_streak}</p>
              </div>
            </div>
          </aside>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-3">
          <article className="glass-panel rounded-3xl p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <Target className="text-[var(--brand-primary)]" size={16} />
              <h2 className="text-sm font-bold text-[var(--brand-blue-strong)]">Market Breakdown</h2>
            </div>
            <div className="space-y-3">
              {analytics.market_breakdown.slice(0, 5).map((market, index) => (
                <div key={`${market.market}-${index}`} className="flex items-center justify-between rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-3 shadow-[var(--card-shadow)]">
                  <div>
                    <p className="text-xs font-bold text-[var(--text-1)]">{formatMarketLabel(market.market)}</p>
                    <p className="text-[10px] text-[var(--text-3)]">{market.won}/{market.total} decisions</p>
                  </div>
                  <p className="text-sm font-black" style={{ color: getAccuracyColor(market.accuracy) }}>{market.accuracy}%</p>
                </div>
              ))}
            </div>
          </article>

          <article className="glass-panel rounded-3xl p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <Trophy className="text-[var(--brand-primary)]" size={16} />
              <h2 className="text-sm font-bold text-[var(--brand-blue-strong)]">League Breakdown</h2>
            </div>
            <div className="space-y-3">
              {analytics.league_breakdown.slice(0, 5).map((league) => (
                <div key={league.league} className="flex items-center justify-between rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-3 shadow-[var(--card-shadow)]">
                  <div>
                    <p className="text-xs font-bold text-[var(--text-1)]">{league.league}</p>
                    <p className="text-[10px] text-[var(--text-3)]">{league.won}/{league.total} decisions</p>
                  </div>
                  <p className="text-sm font-black" style={{ color: getAccuracyColor(league.accuracy) }}>{league.accuracy}%</p>
                </div>
              ))}
            </div>
          </article>

          <article className="glass-panel rounded-3xl p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <TrendingUp className="text-[var(--brand-primary)]" size={16} />
              <h2 className="text-sm font-bold text-[var(--brand-blue-strong)]">Confidence Breakdown</h2>
            </div>
            <div className="space-y-3">
              {analytics.confidence_breakdown.map((conf) => (
                <div key={conf.label} className="flex items-center justify-between rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-3 shadow-[var(--card-shadow)]">
                  <div>
                    <p className="text-xs font-bold text-[var(--text-1)]">{conf.label}</p>
                    <p className="text-[10px] text-[var(--text-3)]">{conf.total} decisions</p>
                  </div>
                  <p className="text-sm font-black" style={{ color: getAccuracyColor(conf.accuracy) }}>{conf.accuracy === null ? "—" : `${conf.accuracy}%`}</p>
                </div>
              ))}
            </div>
          </article>
        </section>

        <section className="glass-panel mt-6 rounded-3xl p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="text-[var(--brand-primary)]" size={16} />
            <h2 className="text-sm font-bold text-[var(--brand-blue-strong)]">Recent Picks</h2>
          </div>

          <div className="space-y-3">
            {analytics.recent_picks.map((pick) => (
              <article
                key={pick.snapshot_id}
                className="rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-3 transition hover:border-[var(--border-1)] hover:bg-[var(--surface-1)] shadow-[var(--card-shadow)]"
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[var(--text-1)]">{pick.home_team} vs {pick.away_team}</p>
                    <p className="mt-1 text-[11px] text-[var(--text-3)]">{pick.league} • {new Date(pick.created_at).toLocaleDateString()}</p>
                  </div>
                  <span
                    className="rounded-full px-2 py-1 text-[10px] font-bold"
                    style={{
                      background:
                        pick.status === "WON"
                          ? "var(--status-success-soft)"
                          : pick.status === "LOST"
                            ? "var(--status-danger-soft)"
                            : "var(--status-warning-soft)",
                      color:
                        pick.status === "WON" ? "var(--status-success)" : pick.status === "LOST" ? "var(--status-danger)" : "var(--status-warning)",
                    }}
                  >
                    {pick.status}
                  </span>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[var(--text-1)]">{pick.option_label}</p>
                    <p className="mt-1 text-[10px] text-[var(--text-3)]">{pick.market_label}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-[var(--brand-primary)]">{pick.confidence}%</p>
                    <p className="text-[10px] text-[var(--text-3)]">TopPickCard</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <p className="mt-6 text-center text-[10px] uppercase tracking-[0.18em] text-[var(--text-3)]">
          Bashiri Pick Analytics • Last updated: {new Date().toLocaleString()}
        </p>
      </div>
    </main>
  );
}
