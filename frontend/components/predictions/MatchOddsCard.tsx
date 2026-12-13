"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TrendingUp, ChevronDown, RefreshCw, Info } from "lucide-react";
import { getMatchOdds, type OddsBookmaker } from "@/lib/api/predictions";
import { shouldReduceMotion } from "@/utils/animation";

interface MatchOddsCardProps {
  matchId: number;
  homeTeam: string;
  awayTeam: string;
  matchStatus?: "SCHEDULED" | "LIVE" | "FINISHED" | "POSTPONED" | "CANCELLED";
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  compact?: boolean;
}

type Selection = { key: string; tag: string; label: string; odds: number };

function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 1 ? n : null;
}

/** Bookmaker margin removed: fair probability of each outcome. */
function fairProbabilities(selections: Selection[]) {
  const inverse = selections.map((s) => 1 / s.odds);
  const book = inverse.reduce((a, b) => a + b, 0);
  return { probs: inverse.map((v) => v / book), margin: book - 1 };
}

/** Prefer a verified source, then use the newest row within that source. */
function latestByMarket(rows: OddsBookmaker[]) {
  const out: Record<string, OddsBookmaker> = {};
  const priority: Record<OddsBookmaker["source_kind"], number> = {
    MARKET_AVERAGE: 3,
    BET365: 2,
    UNKNOWN: 1,
  };
  for (const row of rows) {
    const current = out[row.market_type];
    if (!current || priority[row.source_kind] > priority[current.source_kind]) {
      out[row.market_type] = row;
    }
  }
  return out;
}

function shortName(name: string) {
  return name.replace(/\s+(FC|AFC|CF|SC)$/i, "").trim();
}

function formatUpdated(iso?: string) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("sw-TZ", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function oddsSourceLabel(sourceKind: OddsBookmaker["source_kind"]) {
  if (sourceKind === "MARKET_AVERAGE") return "Wastani wa soko";
  if (sourceKind === "BET365") return "Bet365";
  return "Chanzo cha bei hakijathibitishwa";
}

function MarketBlock({ title, selections, sourceKind }: { title: string; selections: Selection[]; sourceKind: OddsBookmaker["source_kind"] }) {
  if (selections.length < 2) return null;
  const { probs, margin } = fairProbabilities(selections);
  const favourite = selections.reduce((best, s, i) => (s.odds < selections[best].odds ? i : best), 0);

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-[var(--brand-blue-strong)]">{title}</p>
          <p className="mt-0.5 text-[10px] font-semibold text-[var(--text-2)]">Chanzo: {oddsSourceLabel(sourceKind)}</p>
        </div>
        <p className="text-[10px] font-semibold text-[var(--text-2)]" title="Faida ya kampuni za ubashiri iliyomo kwenye bei">faida ya bookie {(margin * 100).toFixed(1)}%</p>
      </div>
      <div className={`grid gap-2 ${selections.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {selections.map((s, i) => {
          const fav = i === favourite;
          return (
            <div
              key={s.key}
              className={`min-w-0 rounded-xl border px-2 py-2 text-center ${fav ? "border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] text-white" : "border-[var(--border-2)] bg-white text-[var(--text-1)]"}`}
            >
              <p className={`text-[10px] font-black ${fav ? "text-[var(--brand-highlight)]" : "text-[var(--brand-blue-strong)]"}`}>{s.tag}</p>
              <p className={`truncate text-[11px] font-semibold ${fav ? "text-white/90" : "text-[var(--text-2)]"}`} title={s.label}>{s.label}</p>
              <p className="mt-0.5 text-lg font-black tabular-nums leading-tight">{s.odds.toFixed(2)}</p>
              <p className={`text-[10px] font-bold tabular-nums ${fav ? "text-white/85" : "text-[#15803D]"}`}>{Math.round(probs[i] * 100)}%</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MatchOddsCard({
  matchId,
  homeTeam,
  awayTeam,
  matchStatus,
  expanded: controlledExpanded,
  onExpandedChange,
  compact = false,
}: MatchOddsCardProps) {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const expanded = controlledExpanded ?? internalExpanded;
  const setExpanded = (next: boolean) => {
    if (controlledExpanded === undefined) setInternalExpanded(next);
    onExpandedChange?.(next);
  };
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [odds, setOdds] = useState<OddsBookmaker[]>([]);
  const [error, setError] = useState<string | null>(null);

  const toggleExpand = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (expanded && !error) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    if (loading || (loaded && !error)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getMatchOdds(matchId);
      setOdds(data.odds || []);
      setLoaded(true);
    } catch (err) {
      console.error("Failed to fetch odds:", err);
      setError(err instanceof Error ? err.message : "Imeshindikana kupakia odds.");
    } finally {
      setLoading(false);
    }
  };

  const markets = latestByMarket(odds);
  const home = shortName(homeTeam);
  const away = shortName(awayTeam);

  const blocks: { title: string; selections: Selection[]; sourceKind: OddsBookmaker["source_kind"] }[] = [];
  const m1x2 = markets["1X2"];
  if (m1x2) {
    const sel = [
      { key: "1", tag: "1 · Nyumbani", label: home, odds: toNumber(m1x2.home_win_odds) },
      { key: "X", tag: "X · Sare", label: "Draw", odds: toNumber(m1x2.draw_odds) },
      { key: "2", tag: "2 · Ugenini", label: away, odds: toNumber(m1x2.away_win_odds) },
    ].filter((s): s is Selection => s.odds !== null);
    if (sel.length === 3) blocks.push({ title: "Matokeo (1X2)", selections: sel, sourceKind: m1x2.source_kind });
  }
  const ou = markets["OVER_UNDER_2_5"];
  if (ou) {
    const sel = [
      { key: "O", tag: "Over 2.5", label: "Magoli 3+", odds: toNumber(ou.over_odds) },
      { key: "U", tag: "Under 2.5", label: "Magoli 0–2", odds: toNumber(ou.under_odds) },
    ].filter((s): s is Selection => s.odds !== null);
    if (sel.length === 2) blocks.push({ title: "Magoli Over/Under 2.5", selections: sel, sourceKind: ou.source_kind });
  }
  const btts = markets["BTTS"];
  if (btts) {
    const sel = [
      { key: "Y", tag: "BTTS Ndiyo", label: "Zote zifunge", odds: toNumber(btts.btts_yes_odds) },
      { key: "N", tag: "BTTS Hapana", label: "Moja isifunge", odds: toNumber(btts.btts_no_odds) },
    ].filter((s): s is Selection => s.odds !== null);
    if (sel.length === 2) blocks.push({ title: "Timu zote kufunga", selections: sel, sourceKind: btts.source_kind });
  }

  const newest = odds.reduce<string | undefined>((acc, o) => (!acc || o.last_updated > acc ? o.last_updated : acc), undefined);
  const isLive = odds.some((o) => o.is_live);
  const animationDuration = shouldReduceMotion() ? 0 : 0.25;

  return (
    <div
      role="region"
      aria-label={`${homeTeam} dhidi ya ${awayTeam} odds`}
      data-compact={compact}
      className={`matches-odds-card overflow-hidden rounded-2xl border border-[var(--border-2)] bg-[var(--surface-2)] ${compact ? "matches-odds-card--compact" : ""}`}
    >
      <button
        type="button"
        onClick={(e) => void toggleExpand(e)}
        aria-expanded={expanded}
        aria-controls={`odds-${matchId}`}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-[var(--surface-3)]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-blue-strong)] text-white">
            <TrendingUp size={15} />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-extrabold text-[var(--brand-blue-strong)]">Odds za Soko</span>
            <span className="block truncate text-[11px] font-semibold text-[var(--text-2)]">
              {isLive
                ? "Odds za live"
                : matchStatus === "LIVE"
                  ? "Mechi LIVE · bei za kabla ya kickoff"
                  : "Bei za kabla ya kickoff"}
              {loaded && !expanded && blocks.length > 0 ? ` · masoko ${blocks.length}` : ""}
            </span>
          </span>
        </span>
        <motion.span animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: animationDuration }} className="shrink-0">
          <ChevronDown size={18} className="text-[var(--brand-blue-strong)]" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            id={`odds-${matchId}`}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: animationDuration }}
            className="px-3 pb-4 sm:px-4"
          >
            {loading ? (
              <p className="py-4 text-center text-xs font-semibold text-[var(--text-2)]">Inapakia odds…</p>
            ) : error ? (
              <div className="flex flex-col items-center gap-2 py-4 text-center">
                <p className="text-xs font-semibold text-[var(--status-danger)]">{error}</p>
                <button
                  type="button"
                  onClick={(event) => {
                    setLoaded(false);
                    void toggleExpand(event);
                  }}
                  className="flex items-center gap-2 rounded-lg bg-[var(--brand-blue-strong)] px-3 py-2 text-xs font-bold text-white"
                >
                  <RefreshCw size={14} /> Jaribu tena
                </button>
              </div>
            ) : blocks.length === 0 ? (
              <div className="flex items-start gap-2 rounded-xl bg-white px-3 py-3 text-xs text-[var(--text-2)]">
                <Info size={14} className="mt-0.5 shrink-0 text-[var(--brand-blue-strong)]" />
                <span>
                  Hakuna bei za soko zilizohifadhiwa kwa mechi hii. Zikipatikana, zitaonekana hapa.
                  Kwa sasa, fungua prediction ya mechi kuona asilimia za Bashiri.
                </span>
              </div>
            ) : (
              <div className="space-y-4">
                {blocks.map((block) => (
                  <MarketBlock key={block.title} title={block.title} selections={block.selections} sourceKind={block.sourceKind} />
                ))}
                <div className="border-t border-[var(--border-2)] pt-2 text-[10px] leading-4 text-[var(--text-2)]">
                  <p>
                    Asilimia ni probability ya soko baada ya kuondoa margin ya odds; si uhakika wa matokeo.
                  </p>
                  <p className="mt-0.5 font-semibold">
                    Chanzo cha data: football-data.co.uk
                    {newest ? ` · imesawazishwa ${formatUpdated(newest)}` : ""}
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
