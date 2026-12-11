"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, CalendarDays, Check, Clock3, Target, Trophy } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";

interface HighConfidenceCardData {
  match: { home_team: string; away_team: string; league: string; kickoff_at: string };
  prediction: { winner: "home" | "away"; team: string; confidence: number; market: string };
}

interface HighConfidenceCardProps {
  data: HighConfidenceCardData;
  matchId: number;
  isSelectMode?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}

export function HighConfidenceCard({ data, matchId, isSelectMode = false, selected = false, onToggleSelect }: HighConfidenceCardProps) {
  const router = useRouter();
  const { match, prediction } = data;
  const confidence = Math.max(0, Math.min(100, Number(prediction?.confidence) || 0));
  const accent = confidence >= 80 ? "#15803D" : confidence >= 65 ? "#1D4ED8" : "#B45309";
  const kickoff = parseISO(match.kickoff_at);
  const kickoffIsValid = !Number.isNaN(kickoff.getTime());

  return (
    <article className={`h-full overflow-hidden rounded-3xl border-2 bg-[var(--surface-1)] shadow-[var(--card-shadow)] transition-all hover:-translate-y-0.5 hover:shadow-[var(--card-shadow-hover)] ${selected ? "border-[var(--status-success)]" : "border-[var(--card-edge)]"}`}>
      <div className="flex items-start justify-between gap-4 border-b border-[var(--border-1)] px-5 py-4">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.13em] text-[var(--text-3)]">{match.league}</p>
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[var(--text-3)]">
            <CalendarDays size={12} className="shrink-0 text-[var(--status-success)]" />
            <span>{kickoffIsValid ? format(kickoff, "EEE, d MMM") : "Kickoff pending"}</span>
            {kickoffIsValid && <><span className="text-[var(--text-3)]">/</span><Clock3 size={12} className="shrink-0" /><span>{format(kickoff, "HH:mm")}</span></>}
          </div>
        </div>
        {isSelectMode ? (
          <button type="button" onClick={onToggleSelect} aria-pressed={selected} aria-label={selected ? "Deselect pick" : "Select pick"} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${selected ? "border-[var(--status-success)] bg-[#15803D] text-white" : "border-transparent bg-[var(--surface-1)] text-[var(--text-3)] hover:text-[var(--text-1)]"}`}>
            {selected ? <Check size={16} /> : <span className="h-3.5 w-3.5 rounded border border-current" />}
          </button>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5" style={{ borderColor: `color-mix(in srgb, ${accent} 21%, transparent)`, background: `color-mix(in srgb, ${accent} 7%, transparent)`, color: accent }}><Target size={13} /><span className="text-sm font-black tabular-nums">{confidence}%</span></div>
        )}
      </div>

      <div className="px-5 py-5">
        <h3 className="text-base font-extrabold leading-6 text-[var(--brand-blue-strong)] sm:text-lg">{match.home_team}<span className="mx-2 text-[var(--text-3)]">vs</span>{match.away_team}</h3>
        <div className="mt-5 flex items-center justify-between gap-4 rounded-lg border border-[var(--border-2)] bg-white/80 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: accent, color: "#FFFFFF" }}><Trophy size={15} /></span>
            <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-2)]">{prediction?.market || "1X2"} pick</p><p className="truncate text-sm font-bold text-[var(--text-1)]">{prediction?.team || "Prediction unavailable"}</p></div>
          </div>
          {!isSelectMode && <span className="shrink-0 text-xs font-extrabold tabular-nums" style={{ color: accent }}>{confidence}%</span>}
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--surface-1)]"><motion.div initial={{ width: 0 }} animate={{ width: `${confidence}%` }} transition={{ duration: 0.5, ease: "easeOut" }} className="h-full rounded-full" style={{ background: accent }} /></div>
        <button type="button" onClick={() => router.push(`/create/${matchId}/predict`)} className="mt-4 flex w-full items-center justify-between rounded-lg py-1 text-xs font-bold text-[var(--text-2)] transition hover:text-[var(--status-success)]"><span>Open full prediction</span><ArrowUpRight size={15} /></button>
      </div>
    </article>
  );
}
