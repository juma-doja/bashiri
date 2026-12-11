"use client";

import Link from "next/link";
import { ShieldCheck, Star } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { TipStar } from "@/lib/types/tips";

export function TipStarCard({ tipster }: { tipster: TipStar }) {
  return <Link href={`/profile/${tipster.user.username}`} aria-label={`View ${tipster.user.username} profile`}>
    <GlassCard hover className="h-full p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-highlight)] text-xl font-black text-[var(--brand-charcoal)]">
          {tipster.user.avatar_url ? <img src={tipster.user.avatar_url} alt="" className="h-full w-full object-cover" /> : tipster.user.username?.[0]?.toUpperCase()}
        </div>
        <div className="min-w-0"><p className="truncate font-bold text-[var(--text-1)]">@{tipster.user.username}</p><p className="mt-1 flex items-center gap-1 text-xs text-[var(--text-3)]">{tipster.user.verified_tipster && <><ShieldCheck size={13} className="text-[var(--status-success)]" /> Verified</>}</p></div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[var(--border-1)] pt-4 text-center">
        <Metric label="Accuracy" value={`${tipster.accuracy_percentage}%`} />
        <Metric label="Tips" value={tipster.total_tips.toString()} />
        <Metric label="Score" value={tipster.tipster_score.toString()} />
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-[var(--text-3)]"><span className="flex items-center gap-1"><Star size={13} className="text-[var(--brand-gold-text)]" /> Tip Star</span><span>{tipster.followers_count} followers</span></div>
    </GlassCard>
  </Link>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div><p className="text-[11px] text-[var(--text-3)]">{label}</p><p className="mt-1 font-black text-[var(--text-1)]">{value}</p></div>; }