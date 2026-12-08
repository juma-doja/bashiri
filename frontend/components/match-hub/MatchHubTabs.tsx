"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getMatchHubBadges, type MatchHubBadges } from "@/lib/api/match-hub";

type TabKey = "overview" | "predict" | "room" | "mic";

interface Props {
  matchId: number;
  active: TabKey;
  isFinished?: boolean;
}

const BASE_TABS: { key: TabKey; label: string; path: string }[] = [
  { key: "overview", label: "Overview", path: "create" },
  { key: "predict", label: "Predict", path: "create" },
  { key: "room", label: "Room", path: "match" },
  { key: "mic", label: "Mic", path: "match" },
];

export function MatchHubTabs({ matchId, active, isFinished = false }: Props) {
  const router = useRouter();
  const [badges, setBadges] = useState<MatchHubBadges | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMatchHubBadges(matchId)
      .then((response) => {
        if (!cancelled) setBadges(response);
      })
      .catch((error) => {
        console.error("Failed to load match hub badges:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [matchId]);

  function navigateTo(tab: TabKey) {
    if (tab === "overview") router.push(`/create/${matchId}/overview`);
    else if (tab === "predict") {
      router.push(isFinished ? `/match/${matchId}/track-record` : `/create/${matchId}/predict`);
    } else if (tab === "room") router.push(`/match/${matchId}/room`);
    else if (tab === "mic") router.push(`/match/${matchId}/mic`);
  }

  function badgeFor(tab: TabKey): string | null {
    if (!badges) return null;
    if (tab === "room") {
      if (badges.room_state === "live") return "🔴 LIVE";
      return null;
    }
    if (tab === "mic" && badges.mic_reaction_count > 0) return String(badges.mic_reaction_count);
    return null;
  }

  function labelFor(tab: TabKey): string {
    if (tab === "predict") return isFinished ? "Track Record" : "Predict";
    if (tab === "room") {
      if (badges?.room_state === "watch_party") return "Watch Party";
      if (badges?.room_state === "closed") return "Room (Closed)";
      return "Room";
    }
    return BASE_TABS.find((t) => t.key === tab)?.label || tab;
  }

  return (
    <div className="grid grid-cols-2 gap-2 px-4 pb-4 sm:flex sm:overflow-x-auto sm:px-5" role="tablist" aria-label="Sehemu za mechi">
      {BASE_TABS.map((tab) => {
        const isActive = tab.key === active;
        const badge = badgeFor(tab.key);
        const isLiveBadge = tab.key === "room" && badges?.room_state === "live";
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => navigateTo(tab.key)}
            role="tab"
            aria-selected={isActive}
            aria-current={isActive ? "page" : undefined}
            className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-bold whitespace-nowrap transition-colors sm:w-auto sm:shrink-0"
            style={{
              background: isActive ? "var(--brand-blue)" : "var(--surface-1)",
              borderColor: isActive ? "var(--brand-blue)" : "var(--border-2)",
              color: isActive ? "var(--brand-on-primary)" : "var(--text-2)",
            }}
          >
            {labelFor(tab.key)}
            {badge && (
              <span
                className="px-1.5 py-0.5 rounded-full text-[9px]"
                style={{
                  background: isLiveBadge ? "var(--status-success-soft)" : "var(--brand-blue-soft)",
                  color: isLiveBadge ? "var(--status-success)" : "var(--brand-blue-strong)",
                }}
              >
                {badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
