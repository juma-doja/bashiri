"use client";
import Image from "next/image";
import { useState } from "react";
import { MicReaction, voteOnReaction } from "@/lib/api/mic";
import { ReportButton } from "@/components/report/ReportButton";
import { Share2 } from "lucide-react";

const MOOD_EMOJI: Record<string, string> = {
  FUNNY: "😂", FIRE: "🔥", ANGRY: "😡", RESPECT: "👏", SHOCK: "🤯", PAIN: "💔",
};
const REACTIONS = [
  { key: "LAUGH", emoji: "😂" }, { key: "FIRE", emoji: "🔥" }, { key: "CLAP", emoji: "👏" },
  { key: "HUNDRED", emoji: "💯" }, { key: "ROFL", emoji: "🤣" },
];

export function MicReactionPlayer({ reaction }: { reaction: MicReaction }) {
  const [voted, setVoted] = useState(reaction.user_voted);
  const [voteCount, setVoteCount] = useState(reaction.vote_count);
  const [voteBreakdown, setVoteBreakdown] = useState(reaction.vote_breakdown ?? {});
  const [voteSubmitting, setVoteSubmitting] = useState(false);
  const [voteError, setVoteError] = useState<string | null>(null);

  async function handleReact(emoji: string) {
    if (voted || voteSubmitting) return;
    setVoteSubmitting(true);
    setVoteError(null);
    try {
      await voteOnReaction(reaction.id, emoji);
      setVoted(true);
      setVoteCount((prev) => prev + 1);
      setVoteBreakdown((prev) => ({
        ...prev,
        [emoji]: (prev[emoji] || 0) + 1,
      }));
    } catch (error) {
      console.error("Failed to vote on Mic reaction:", error);
      setVoteError(error instanceof Error ? error.message : "Imeshindwa kutuma reaction. Jaribu tena.");
    } finally {
      setVoteSubmitting(false);
    }
  }

  function handleShare() {
    const shareText = `🏆 Angalia video hii ya @${reaction.username} kwenye Bashiri AI! ${MOOD_EMOJI[reaction.mood] ?? "🎥"}\n\n🔥 Vote zaidi ya ${voteCount}!\n\n👉 Tazama hapa: ${window.location.href}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <article className="relative overflow-hidden rounded-3xl border border-[var(--border-2)] bg-[var(--surface-1)] shadow-[var(--shadow-surface)]">
      {reaction.is_fan_of_match && (
        <div className="px-4 py-2 text-center text-xs font-black text-[var(--text-1)]" style={{ background: "var(--brand-blue-strong)" }}>
          🏆 FAN OF THE MATCH
        </div>
      )}
      <div className="relative">
        <video src={reaction.video_url} controls playsInline className="aspect-[9/16] w-full bg-black object-cover" />
        <div className="absolute top-3 left-3 z-10 flex gap-2">
          <button
            type="button"
            onClick={handleShare}
            aria-label="Shiriki video kupitia WhatsApp"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-[var(--status-success)]/90 text-white shadow-sm transition-colors hover:bg-[var(--status-success)]"
            title="Share to WhatsApp"
          >
            <Share2 size={15} />
          </button>
          <ReportButton contentType="MIC_REACTION" objectId={reaction.id} />
        </div>
      </div>
      <div className="p-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {reaction.avatar_url ? (
              <Image
                src={reaction.avatar_url}
                alt={reaction.username}
                width={32}
                height={32}
                unoptimized
                className="h-8 w-8 shrink-0 rounded-full border border-[var(--border-2)] object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand-blue)] text-xs font-bold text-white">
                {reaction.username.charAt(0).toUpperCase()}
              </div>
            )}
            <p className="max-w-[120px] truncate text-sm font-bold text-[var(--text-1)]">@{reaction.username}</p>
            <span className="text-xl" aria-label={reaction.mood}>{MOOD_EMOJI[reaction.mood] ?? "🎥"}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span className="rounded-full bg-[var(--surface-2)] px-2 py-1 text-xs font-bold text-[var(--text-2)]" aria-label={`${voteCount} votes`}>
              {voteCount}
            </span>
          </div>
        </div>
        <div className="flex items-start justify-between gap-1">
          {REACTIONS.map((r) => (
            <div key={r.key} className="flex min-w-0 flex-col items-center gap-1">
              <button
                type="button"
                onClick={() => handleReact(r.key)}
                disabled={voted || voteSubmitting}
                aria-label={`Piga kura ${r.emoji}`}
                aria-pressed={voted}
                className="rounded-xl p-2 text-xl transition-colors hover:bg-[var(--surface-2)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {r.emoji}
              </button>
              <span className="text-xs font-bold text-[var(--text-3)]">{voteBreakdown[r.key] ?? 0}</span>
            </div>
          ))}
        </div>
        {voteError && <p role="alert" className="mt-3 text-xs font-medium text-[var(--status-danger)]">{voteError}</p>}
      </div>
    </article>
  );
}