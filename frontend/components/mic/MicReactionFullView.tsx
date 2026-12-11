"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { MicReaction, voteOnReaction } from "@/lib/api/mic";
import { ReportButton } from "@/components/report/ReportButton";
import { Pause, Play } from "lucide-react";

const MOOD_EMOJI: Record<string, string> = {
  FUNNY: "😂",
  FIRE: "🔥",
  ANGRY: "😡",
  RESPECT: "👏",
  SHOCK: "🤯",
  PAIN: "💔",
};

const REACTIONS = [
  { key: "LAUGH", emoji: "😂" },
  { key: "FIRE", emoji: "🔥" },
  { key: "CLAP", emoji: "👏" },
  { key: "HUNDRED", emoji: "💯" },
  { key: "ROFL", emoji: "🤣" },
];

type Props = {
  reaction: MicReaction;
  isInView: boolean;
  onInView: (id: number) => void;
};

export function MicReactionFullView({ reaction, isInView, onInView }: Props) {
  const [voted, setVoted] = useState(reaction.user_voted);
  const [voteCount, setVoteCount] = useState(reaction.vote_count);
  const [voteBreakdown, setVoteBreakdown] = useState(reaction.vote_breakdown ?? {});
  const [voteSubmitting, setVoteSubmitting] = useState(false);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isInView) {
      void video.play().catch(() => {
        setPlaybackError("Gusa video ili kuanza kucheza.");
      });
      onInView(reaction.id);
    } else {
      video.pause();
      video.currentTime = 0;
    }
  }, [isInView, onInView, reaction.id]);

  function togglePlayPause() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => setPlaybackError("Imeshindwa kucheza video hii."));
    } else {
      video.pause();
    }
  }

  async function handleReact(emoji: string) {
    if (voted || voteSubmitting) return;
    setVoteSubmitting(true);
    setVoteError(null);
    try {
      await voteOnReaction(reaction.id, emoji);
      setVoted(true);
      setVoteCount((previous) => previous + 1);
      setVoteBreakdown((previous) => ({
        ...previous,
        [emoji]: (previous[emoji] ?? 0) + 1,
      }));
    } catch (error) {
      console.error("Failed to vote on Mic reaction:", error);
      setVoteError(error instanceof Error ? error.message : "Imeshindwa kutuma reaction. Jaribu tena.");
    } finally {
      setVoteSubmitting(false);
    }
  }

  return (
    <article
      className="relative snap-start bg-black"
      style={{ height: "100svh", paddingBottom: "env(safe-area-inset-bottom)" }}
      data-reaction-id={reaction.id}
    >
      <video
        ref={videoRef}
        src={reaction.video_url}
        loop
        playsInline
        onClick={togglePlayPause}
        onPlay={() => {
          setIsPlaying(true);
          setPlaybackError(null);
        }}
        onPause={() => setIsPlaying(false)}
        aria-label={`Video ya @${reaction.username}`}
        className="h-full w-full cursor-pointer object-cover"
        style={{ height: "100svh" }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

      <button
        type="button"
        onClick={togglePlayPause}
        aria-label={isPlaying ? "Sitisha video" : "Cheza video"}
        className="absolute right-4 top-16 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/50 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
      >
        {isPlaying ? <Pause size={20} /> : <Play size={20} />}
      </button>

      {reaction.is_fan_of_match && (
        <div className="absolute left-1/2 top-16 z-20 -translate-x-1/2 rounded-full bg-[var(--brand-blue-strong)] px-4 py-2 text-xs font-black text-white shadow-lg">
          🏆 FAN OF THE MATCH
        </div>
      )}

      <div className="absolute bottom-28 right-4 z-20 flex flex-col gap-3">
        {REACTIONS.map((item) => (
          <div key={item.key} className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => handleReact(item.key)}
              disabled={voted || voteSubmitting}
              aria-label={`Piga kura ${item.emoji}`}
              aria-pressed={voted}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-black/45 text-2xl text-white backdrop-blur-sm transition-colors hover:bg-black/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {item.emoji}
            </button>
            <span className="text-xs font-bold text-white drop-shadow">{voteBreakdown[item.key] ?? 0}</span>
          </div>
        ))}
        <div className="flex justify-center">
          <ReportButton contentType="MIC_REACTION" objectId={reaction.id} />
        </div>
      </div>

      <div className="absolute bottom-20 left-4 right-20 z-20">
        <div className="flex items-center gap-3">
          {reaction.avatar_url ? (
            <Image
              src={reaction.avatar_url}
              alt={reaction.username}
              width={40}
              height={40}
              unoptimized
              className="h-10 w-10 rounded-full border-2 border-[var(--border-1)] object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-blue)] text-sm font-bold text-white">
              {reaction.username.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-bold text-white drop-shadow">@{reaction.username}</p>
              <span className="text-2xl" aria-label={reaction.mood}>{MOOD_EMOJI[reaction.mood] ?? "🎥"}</span>
            </div>
            <p className="text-xs font-semibold text-white">{voteCount} votes</p>
          </div>
        </div>
        {(playbackError || voteError) && (
          <p role={voteError ? "alert" : "status"} className="mt-3 rounded-xl bg-black/65 px-3 py-2 text-xs font-semibold text-white">
            {voteError ?? playbackError}
          </p>
        )}
      </div>
    </article>
  );
}
