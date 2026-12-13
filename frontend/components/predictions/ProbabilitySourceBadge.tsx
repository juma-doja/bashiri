"use client";

import { BarChart3, Cpu } from "lucide-react";
import type { ProbabilitySource } from "@/lib/api/predictions";

function formatUpdated(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("sw-TZ", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Honest label for where the percentages come from:
 *  - "market": Poisson estimates anchored to fresh, de-vigged market inputs
 *  - "model":  Bashiri Poisson model only (no usable odds available)
 */
export function ProbabilitySourceBadge({ source }: { source?: ProbabilitySource | null }) {
  const isMarket = source?.type === "market";
  const updated = isMarket ? formatUpdated(source?.odds_updated_at) : null;
  const marketSource = source?.source_kind === "BET365"
    ? "Bet365"
    : source?.source_kind === "MARKET_AVERAGE"
      ? "wastani wa bei za soko"
      : "chanzo cha bei hakijathibitishwa";

  return (
    <div
      className="mb-4 flex items-start gap-3 rounded-xl border px-3 py-2.5"
      style={{
        background: isMarket ? "var(--status-success-soft)" : "var(--surface-1)",
        borderColor: isMarket ? "var(--status-success)" : "var(--border-1)",
      }}
      role="note"
      aria-label="Chanzo cha asilimia"
    >
      <span
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
        style={{
          background: isMarket ? "var(--status-success)" : "var(--brand-blue-strong)",
          color: "var(--brand-on-primary)",
        }}
        aria-hidden="true"
      >
        {isMarket ? <BarChart3 size={15} /> : <Cpu size={15} />}
      </span>
      <div className="min-w-0 text-xs leading-relaxed" style={{ color: "var(--text-2)" }}>
        <p className="font-bold" style={{ color: "var(--text-1)" }}>
          {isMarket ? "Makadirio ya model yaliyotumia odds za soko" : "Makadirio ya model ya Bashiri"}
        </p>
        <p>
          {isMarket
            ? `Bashiri imetumia ${marketSource} ya 1X2${source?.type === "market" ? " na Over/Under 2.5 ikiwa ipo" : ""} ku-fit xG. Odds za moja kwa moja zinapatikana kwa 1X2 na Over/Under 2.5 tu; Correct Score na markets nyingine ni makadirio ya model, si odds za kampuni. Si uhakika wa matokeo${updated ? ` · odds zilipokelewa ${updated}` : ""}.`
            : "Zimetokana na takwimu za timu na mechi zilizopita. Bei za kampuni za ubashiri zikitoka, Bashiri itazilinganisha na kusasisha asilimia zenyewe."}
        </p>
      </div>
    </div>
  );
}
