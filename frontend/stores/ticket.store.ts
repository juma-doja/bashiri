"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Bashiri Ticket — the user's personal slip (replaces "Saved Markets").
 * One pick per match. Stored on the device; expired picks drop off on load.
 */
export type TicketSource = "soko" | "bashiri";

export interface TicketPick {
  id: string;            // `${matchId}:${marketKey}`
  matchId: number;
  matchLabel: string;    // "Arsenal vs Chelsea"
  marketLabel: string;   // "Matokeo (1X2)" / "Over/Under 2.5"
  pickLabel: string;     // "Arsenal kushinda"
  prob: number;          // 0..1 — chance this pick lands
  odds: number | null;   // market price when the pick came from real odds
  source: TicketSource;
  kickoff: string | null;
  addedAt: number;
}

const MAX_PICKS = 12;

interface TicketState {
  picks: TicketPick[];
  add: (pick: Omit<TicketPick, "id" | "addedAt">, marketKey: string) => void;
  remove: (id: string) => void;
  removeMatch: (matchId: number) => void;
  clear: () => void;
  has: (matchId: number, marketKey?: string) => boolean;
  pruneExpired: () => void;
}

export const useTicketStore = create<TicketState>()(
  persist(
    (set, get) => ({
      picks: [],
      add: (pick, marketKey) =>
        set((state) => {
          const id = `${pick.matchId}:${marketKey}`;
          const others = state.picks.filter((p) => p.matchId !== pick.matchId);
          if (others.length >= MAX_PICKS) return state;
          return { picks: [...others, { ...pick, id, addedAt: Date.now() }] };
        }),
      remove: (id) => set((state) => ({ picks: state.picks.filter((p) => p.id !== id) })),
      removeMatch: (matchId) => set((state) => ({ picks: state.picks.filter((p) => p.matchId !== matchId) })),
      clear: () => set({ picks: [] }),
      has: (matchId, marketKey) =>
        get().picks.some((p) => p.matchId === matchId && (!marketKey || p.id === `${matchId}:${marketKey}`)),
      pruneExpired: () =>
        set((state) => ({
          picks: state.picks.filter((p) => !p.kickoff || new Date(p.kickoff).getTime() > Date.now()),
        })),
    }),
    { name: "bashiri-ticket" }
  )
);

export function ticketTotals(picks: TicketPick[]) {
  const prob = picks.reduce((acc, p) => acc * p.prob, picks.length ? 1 : 0);
  const allPriced = picks.length > 0 && picks.every((p) => p.odds && p.odds > 1);
  const odds = allPriced ? picks.reduce((acc, p) => acc * (p.odds as number), 1) : null;
  return { prob, odds, count: picks.length };
}
