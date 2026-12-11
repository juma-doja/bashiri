"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, Share2, Trophy, Volume2, VolumeX } from "lucide-react";
import { MicReaction, voteOnReaction } from "@/lib/api/mic";
import { ReportButton } from "@/components/report/ReportButton";

const MOOD_EMOJI: Record<string, string> = {
  FUNNY: "😂", FIRE: "🔥", ANGRY: "😡", RESPECT: "👏", SHOCK: "🤯", PAIN: "💔",
};

const REACTIONS = [
  { key: "LAUGH", emoji: "😂" },
  { key: "FIRE", emoji: "🔥" },
  { key: "CLAP", emoji: "👏" },
  { key: "HUNDRED", emoji: "💯" },
  { key: "ROFL", emoji: "🤣" },
];
const DOUBLE_TAP_REACTION = "FIRE"; // vote sent on double-tap

type Burst = { id: number; x: number; y: number; emoji: string };

type Props = {
  reaction: MicReaction;
  isInView: boolean;
  onInView: (id: number) => void;
  muted: boolean;
  onToggleMute: () => void;
  /** Highest reaction count in this match's feed — scales the Shangwe meter. */
  maxVotes?: number;
  /** Only the current video and its neighbours load media; others stay empty. */
  near?: boolean;
};

function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function MicReactionFullView({ reaction, isInView, onInView, muted, onToggleMute, maxVotes = 0, near = true }: Props) {
  const [voted, setVoted] = useState(reaction.user_voted);
  const [votedKey, setVotedKey] = useState<string | null>(reaction.user_vote_emoji);
  const [voteCount, setVoteCount] = useState(reaction.vote_count);
  const [voteBreakdown, setVoteBreakdown] = useState<Record<string, number>>(reaction.vote_breakdown ?? {});
  const [voteSubmitting, setVoteSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [showPlayIcon, setShowPlayIcon] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const tapTimer = useRef<number | null>(null);
  const burstSeq = useRef(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isInView) {
      video.muted = muted;
      void video.play().catch(() => setNotice("Gusa video kuanza kucheza."));
      onInView(reaction.id);
    } else {
      // Skipped: stop completely so sound never overlaps with the next video
      video.pause();
      video.muted = true;
      video.currentTime = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInView, onInView, reaction.id]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = !isInView || muted;
  }, [muted, isInView]);

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setNotice("Imeshindwa kucheza video hii."));
    else video.pause();
    setShowPlayIcon(true);
    window.setTimeout(() => setShowPlayIcon(false), 500);
  }, []);

  const handleReact = useCallback(async (key: string) => {
    if (voted || voteSubmitting) return false;
    setVoteSubmitting(true);
    setNotice(null);
    // optimistic
    setVoted(true);
    setVotedKey(key);
    setVoteCount((c) => c + 1);
    setVoteBreakdown((b) => ({ ...b, [key]: (b[key] ?? 0) + 1 }));
    try {
      await voteOnReaction(reaction.id, key);
      return true;
    } catch (error) {
      setVoted(false);
      setVotedKey(null);
      setVoteCount((c) => Math.max(0, c - 1));
      setVoteBreakdown((b) => ({ ...b, [key]: Math.max(0, (b[key] ?? 1) - 1) }));
      setNotice(error instanceof Error && error.message !== "AUTH_REQUIRED" ? error.message : "Ingia kwenye akaunti kupiga kura.");
      return false;
    } finally {
      setVoteSubmitting(false);
    }
  }, [reaction.id, voted, voteSubmitting]);

  function addBurst(x: number, y: number, emoji: string) {
    burstSeq.current += 1;
    const id = burstSeq.current;
    setBursts((b) => [...b, { id, x, y, emoji }]);
    window.setTimeout(() => setBursts((b) => b.filter((p) => p.id !== id)), 900);
  }

  // Single tap = play/pause · double tap = 🔥 reaction with a burst where you tapped
  function onSurfaceTap(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (tapTimer.current) {
      window.clearTimeout(tapTimer.current);
      tapTimer.current = null;
      const emoji = MOOD_EMOJI[reaction.mood] ?? "🔥";
      addBurst(x, y, emoji);
      if (!voted) void handleReact(DOUBLE_TAP_REACTION);
      return;
    }
    tapTimer.current = window.setTimeout(() => {
      tapTimer.current = null;
      togglePlayPause();
    }, 260);
  }

  function onRailReact(key: string, emoji: string, e: React.MouseEvent<HTMLButtonElement>) {
    const surface = e.currentTarget.closest("article")?.getBoundingClientRect();
    const btn = e.currentTarget.getBoundingClientRect();
    if (surface) addBurst(btn.left - surface.left + btn.width / 2, btn.top - surface.top, emoji);
    void handleReact(key);
  }

  function share() {
    const url = `${window.location.origin}/match/${reaction.match}/mic?mode=full&v=${reaction.id}`;
    const text = `${MOOD_EMOJI[reaction.mood] ?? "🎥"} Angalia video ya @${reaction.username} kwenye Bashiri Mic`;
    if (navigator.share) void navigator.share({ title: "Bashiri Mic", text, url }).catch(() => undefined);
    else window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <article
      className="relative flex shrink-0 items-center justify-center overflow-hidden bg-[#0E0B08]"
      style={{ height: "100dvh", scrollSnapAlign: "start", scrollSnapStop: "always" }}
      data-reaction-id={reaction.id}
    >
      {/* Desktop: blurred copy fills the sides */}
      <video
        aria-hidden
        src={near ? reaction.video_url : undefined}
        muted
        playsInline
        preload="metadata"
        className="pointer-events-none absolute inset-0 hidden h-full w-full scale-110 object-cover opacity-50 blur-2xl md:block"
      />

      <div className="relative h-full w-full md:h-[min(100svh,calc(100vw*1.78))] md:max-h-[94svh] md:w-auto md:aspect-[9/16] md:overflow-hidden md:rounded-[28px] md:border-2 md:border-[#1C1712] md:shadow-[0_10px_0_0_#000]">
        <video
          ref={videoRef}
          src={near ? reaction.video_url : undefined}
          preload={near ? "auto" : "none"}
          poster={reaction.thumbnail_url || undefined}
          loop
          muted
          playsInline
          onPlay={() => { setIsPlaying(true); setNotice(null); }}
          onPause={() => setIsPlaying(false)}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.duration) setProgress(v.currentTime / v.duration);
          }}
          aria-label={`Video ya @${reaction.username}`}
          className="h-full w-full bg-black object-cover"
        />

        {/* tap surface */}
        <div className="absolute inset-0 z-10" onClick={onSurfaceTap} />
        <div aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.35)_0%,transparent_22%,transparent_58%,rgba(0,0,0,0.85)_100%)]" />

        {/* play/pause flash */}
        <AnimatePresence>
          {showPlayIcon && (
            <motion.span
              initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.3 }}
              className="pointer-events-none absolute left-1/2 top-1/2 z-20 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur"
            >
              {isPlaying ? <Play size={34} className="translate-x-0.5 fill-current" /> : <Pause size={34} className="fill-current" />}
            </motion.span>
          )}
        </AnimatePresence>

        {/* emoji bursts */}
        <AnimatePresence>
          {bursts.map((b) => (
            <motion.span
              key={b.id}
              initial={{ opacity: 0, scale: 0.3, x: b.x - 40, y: b.y - 40, rotate: -15 }}
              animate={{ opacity: [0, 1, 1, 0], scale: [0.3, 1.5, 1.25, 1.6], y: b.y - 150, rotate: [-15, 10, -5, 0] }}
              transition={{ duration: 0.9, ease: "easeOut" }}
              className="pointer-events-none absolute left-0 top-0 z-30 text-[80px] leading-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)]"
            >
              {b.emoji}
            </motion.span>
          ))}
        </AnimatePresence>

        {reaction.is_fan_of_match && (
          <div className="pointer-events-none absolute left-1/2 top-[calc(env(safe-area-inset-top,0px)+72px)] z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border-2 border-[#1C1712] bg-[var(--brand-highlight)] px-4 py-1.5 text-xs font-black text-[#1C1712] shadow-[0_4px_0_0_#1C1712]">
            <Trophy size={13} /> FAN WA MECHI
          </div>
        )}

        {/* right rail */}
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+96px)] right-3 z-20 flex flex-col items-center gap-3">
          {REACTIONS.map((item) => {
            const mine = votedKey === item.key;
            return (
              <div key={item.key} className="flex flex-col items-center gap-0.5">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.8 }}
                  animate={mine ? { scale: [1, 1.35, 1] } : { scale: 1 }}
                  transition={{ duration: 0.35 }}
                  onClick={(e) => onRailReact(item.key, item.emoji, e)}
                  disabled={voted || voteSubmitting}
                  aria-label={`Piga kura ${item.emoji}`}
                  aria-pressed={mine}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#1C1712] text-2xl shadow-[0_4px_0_0_#1C1712] transition ${mine ? "bg-[var(--brand-highlight)]" : "bg-[#FFF8EC] hover:-translate-y-0.5"} ${voted && !mine ? "opacity-55" : ""}`}
                >
                  {item.emoji}
                </motion.button>
                <motion.span key={voteBreakdown[item.key] ?? 0} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mt-1 rounded-full bg-[#1C1712] px-1.5 text-[10px] font-black text-[#FFF8EC]">
                  {compact(voteBreakdown[item.key] ?? 0)}
                </motion.span>
              </div>
            );
          })}
          <button type="button" onClick={share} aria-label="Shiriki video" className="mt-1 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#1C1712] bg-[#15803D] text-white shadow-[0_4px_0_0_#1C1712]">
            <Share2 size={20} />
          </button>
          <div className="flex justify-center"><ReportButton contentType="MIC_REACTION" objectId={reaction.id} /></div>
        </div>

        {/* sound toggle */}
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? "Washa sauti" : "Zima sauti"}
          className="absolute right-3 top-[calc(env(safe-area-inset-top,0px)+72px)] z-20 flex h-11 items-center gap-1.5 rounded-full border border-white/25 bg-black/45 px-3 text-xs font-bold text-white backdrop-blur hover:bg-black/65"
        >
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          {muted && <span className="hidden sm:inline">Gusa kuweka sauti</span>}
        </button>

        {/* author */}
        <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+24px)] left-3 right-[76px] z-20">
          <div className="flex items-center gap-3 rounded-2xl border-2 border-[#1C1712] bg-[#FFF8EC] p-2.5 pr-3 shadow-[0_5px_0_0_#1C1712]">
            {reaction.avatar_url ? (
              <Image src={reaction.avatar_url} alt={reaction.username} width={44} height={44} unoptimized className="h-11 w-11 shrink-0 rounded-xl border-2 border-[#1C1712] object-cover" />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#1C1712] bg-[var(--brand-highlight)] text-base font-black text-[#1C1712]">
                {reaction.username.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-base font-black text-[#1C1712]">@{reaction.username}</p>
                <span className="text-2xl leading-none" aria-label={reaction.mood}>{MOOD_EMOJI[reaction.mood] ?? "🎥"}</span>
              </div>
              <p className="text-xs font-semibold text-[#4A3D33]">
                {reaction.team_side === "HOME" ? "Shabiki wa nyumbani" : reaction.team_side === "AWAY" ? "Shabiki wa ugenini" : "Shabiki"} · {compact(voteCount)} reactions
              </p>
            </div>
          </div>
          {notice && (
            <p role="status" className="mt-3 inline-block rounded-xl bg-black/70 px-3 py-2 text-xs font-semibold text-white">{notice}</p>
          )}
          {!voted && !notice && (
            <p className="mt-2 text-[11px] font-semibold text-white/80">Gusa mara mbili kuongeza shangwe 🔥</p>
          )}
        </div>

        {/* Shangwe meter — Bashiri's crowd-noise gauge for this video */}
        <div className="pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom,0px)+120px)] left-3 top-[calc(env(safe-area-inset-top,0px)+130px)] z-20 flex w-7 flex-col items-center gap-1.5">
          <span className="text-[9px] font-black uppercase tracking-[0.18em] text-white [writing-mode:vertical-rl] rotate-180 drop-shadow">Shangwe</span>
          <div className="relative w-2.5 flex-1 overflow-hidden rounded-full border-2 border-[#1C1712] bg-black/40">
            <motion.div
              className="absolute inset-x-0 bottom-0 rounded-full bg-[linear-gradient(0deg,#15803D,#F2A52F,#C2410C)]"
              initial={{ height: "0%" }}
              animate={{ height: `${Math.max(6, Math.min(100, maxVotes > 0 ? (voteCount / maxVotes) * 100 : voteCount > 0 ? 100 : 6))}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 18 }}
            />
          </div>
          <span className="rounded-md bg-[#1C1712] px-1 text-[10px] font-black text-[#F2A52F]">{compact(voteCount)}</span>
        </div>

        {/* progress */}
        <div className="absolute inset-x-0 bottom-0 z-20 h-1 bg-white/20" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <div className="h-full bg-[var(--brand-highlight)]" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </article>
  );
}
