"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { Play, Share2, Trophy } from "lucide-react";
import { MicReaction } from "@/lib/api/mic";
import { ReportButton } from "@/components/report/ReportButton";

const MOOD_EMOJI: Record<string, string> = {
  FUNNY: "😂", FIRE: "🔥", ANGRY: "😡", RESPECT: "👏", SHOCK: "🤯", PAIN: "💔",
};
const REACTION_EMOJI: Record<string, string> = { LAUGH: "😂", FIRE: "🔥", CLAP: "👏", HUNDRED: "💯", ROFL: "🤣" };

function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

/**
 * Grid tile: silent looping preview (when on screen / hovered), no browser
 * controls, tap opens the full-screen feed at this video.
 */
export function MicReactionPlayer({ reaction, onOpen, index = 0 }: { reaction: MicReaction; onOpen?: (id: number) => void; index?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const inView = useInView(ref, { amount: 0.6 });
  const [hover, setHover] = useState(false);
  const [ready, setReady] = useState(false);

  const topReactions = Object.entries(reaction.vote_breakdown ?? {})
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const isTouch = typeof window !== "undefined" && window.matchMedia("(hover: none)").matches;
    const shouldPlay = isTouch ? inView : hover;
    if (shouldPlay) void v.play().catch(() => undefined);
    else v.pause();
  }, [inView, hover]);

  function share(e: React.MouseEvent) {
    e.stopPropagation();
    const url = `${window.location.origin}/match/${reaction.match}/mic?mode=full&v=${reaction.id}`;
    const text = `${MOOD_EMOJI[reaction.mood] ?? "🎥"} Angalia video ya @${reaction.username} kwenye Bashiri Mic`;
    if (navigator.share) void navigator.share({ title: "Bashiri Mic", text, url }).catch(() => undefined);
    else window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.04, type: "spring", stiffness: 260, damping: 24 }}
      whileHover={{ y: -4 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => onOpen?.(reaction.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen?.(reaction.id); } }}
      aria-label={`Fungua video ya @${reaction.username}`}
      className="group relative aspect-[9/16] cursor-pointer overflow-hidden rounded-[22px] border-2 border-[var(--card-edge)] bg-[#1C1712] shadow-[var(--card-shadow)] outline-none transition-shadow hover:shadow-[var(--card-shadow-hover)] focus-visible:ring-4 focus-visible:ring-[var(--brand-highlight)]"
    >
      <video
        ref={videoRef}
        src={`${reaction.video_url}#t=0.1`}
        poster={reaction.thumbnail_url || undefined}
        muted
        loop
        playsInline
        preload="metadata"
        onLoadedData={() => setReady(true)}
        className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04] ${ready ? "opacity-100" : "opacity-80"}`}
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(28,23,18,0.45)_0%,transparent_28%,transparent_55%,rgba(28,23,18,0.92)_100%)]" />

      {/* top bar */}
      <div className="absolute inset-x-2 top-2 z-10 flex items-start justify-between gap-2">
        {reaction.is_fan_of_match ? (
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#1C1712] bg-[var(--brand-highlight)] px-2 py-0.5 text-[10px] font-black text-[#1C1712]">
            <Trophy size={11} /> FAN WA MECHI
          </span>
        ) : (
          <span className="rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
            {reaction.team_side === "HOME" ? "🏠 Nyumbani" : reaction.team_side === "AWAY" ? "✈️ Ugenini" : "⚽ Shabiki"}
          </span>
        )}
        <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={share} aria-label="Shiriki video" className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65">
            <Share2 size={14} />
          </button>
          <ReportButton contentType="MIC_REACTION" objectId={reaction.id} />
        </div>
      </div>

      {/* centre play hint */}
      <span aria-hidden className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
        <Play size={24} className="translate-x-0.5 fill-current" />
      </span>

      {/* bottom info */}
      <div className="absolute inset-x-3 bottom-3 z-10">
        {topReactions.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {topReactions.map(([key, count]) => (
              <span key={key} className="rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-black text-[#1C1712]">
                {REACTION_EMOJI[key] ?? "⭐"} {compact(count)}
              </span>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2">
          {reaction.avatar_url ? (
            <Image src={reaction.avatar_url} alt="" width={28} height={28} unoptimized className="h-7 w-7 shrink-0 rounded-full border-2 border-white object-cover" />
          ) : (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[var(--brand-highlight)] text-[11px] font-black text-[#1C1712]">
              {reaction.username.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-xs font-black text-white drop-shadow">@{reaction.username}</span>
          <span className="text-lg leading-none" aria-label={reaction.mood}>{MOOD_EMOJI[reaction.mood] ?? "🎥"}</span>
        </div>
        <p className="mt-1 text-[10px] font-bold text-white/80">{compact(reaction.vote_count)} reactions · {Math.round(reaction.duration_seconds || 0)}s</p>
      </div>
    </motion.div>
  );
}
