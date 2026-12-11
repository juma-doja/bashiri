"use client";

import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api";

export type Team = { name: string; crest_url?: string };
type OddsRow = {
  market_type: string;
  home_win_odds: string | number | null;
  draw_odds: string | number | null;
  away_win_odds: string | number | null;
  over_odds: string | number | null;
  under_odds: string | number | null;
  match: { id: number; kickoff_at: string; status: string; league?: { name: string }; home_team: Team; away_team: Team };
};
export type LiveFixture = {
  id: number;
  league: string;
  kickoff: string;
  home: Team;
  away: Team;
  odds: [number, number, number];
  fair: [number, number, number];
  over?: number;
  demo?: boolean;
};

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n > 1 ? n : null;
};

const DEMO_FIXTURES: LiveFixture[] = [
  { id: -1, league: "Premier League", kickoff: "", home: { name: "Arsenal" }, away: { name: "Chelsea" }, odds: [1.85, 3.7, 4.2], fair: [0.52, 0.26, 0.22], demo: true },
  { id: -2, league: "LaLiga", kickoff: "", home: { name: "Real Madrid" }, away: { name: "Sevilla" }, odds: [1.45, 4.6, 6.8], fair: [0.65, 0.2, 0.15], demo: true },
  { id: -3, league: "Serie A", kickoff: "", home: { name: "Inter" }, away: { name: "Napoli" }, odds: [2.3, 3.2, 3.3], fair: [0.41, 0.3, 0.29], demo: true },
  { id: -4, league: "Bundesliga", kickoff: "", home: { name: "Bayern" }, away: { name: "Dortmund" }, odds: [1.6, 4.3, 5.0], fair: [0.59, 0.22, 0.19], demo: true },
];

export function useLiveFixtures(limit = 8) {
  const [fixtures, setFixtures] = useState<LiveFixture[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`${API}/predictions/odds/?status=upcoming`, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: OddsRow[] | { results?: OddsRow[] }) => {
        const list = Array.isArray(rows) ? rows : rows.results ?? [];
        const byMatch = new Map<number, LiveFixture>();
        const now = Date.now();
        for (const row of list) {
          const m = row.match;
          if (!m || new Date(m.kickoff_at).getTime() < now) continue;
          const f = byMatch.get(m.id) ?? {
            id: m.id, league: m.league?.name ?? "", kickoff: m.kickoff_at, home: m.home_team, away: m.away_team,
            odds: [0, 0, 0] as [number, number, number], fair: [0, 0, 0] as [number, number, number],
          };
          if (row.market_type === "1X2") {
            const o = [num(row.home_win_odds), num(row.draw_odds), num(row.away_win_odds)];
            if (o.every(Boolean)) {
              const inv = (o as number[]).map((x) => 1 / x);
              const s = inv.reduce((a, b) => a + b, 0);
              f.odds = o as [number, number, number];
              f.fair = inv.map((x) => x / s) as [number, number, number];
            }
          }
          if (row.market_type === "OVER_UNDER_2_5") f.over = num(row.over_odds) ?? undefined;
          byMatch.set(m.id, f);
        }
        const ready = [...byMatch.values()].filter((f) => f.odds[0] > 0).sort((a, b) => a.kickoff.localeCompare(b.kickoff)).slice(0, limit);
        if (alive) setFixtures(ready.length >= 3 ? ready : DEMO_FIXTURES);
      })
      .catch(() => alive && setFixtures(DEMO_FIXTURES));
    return () => { alive = false; };
  }, [limit]);
  return fixtures;
}

