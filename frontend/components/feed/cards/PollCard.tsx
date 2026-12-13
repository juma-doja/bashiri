"use client";
import { useState, useEffect } from "react";
import { getPollVoteState, voteOnPoll } from "@/lib/api/feed";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useRequireAuth } from "@/hooks/useRequireAuth";

function getTallies(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  return Object.entries(value).reduce<Record<string, number>>((tallies, [option, count]) => {
    if (typeof count === "number" && Number.isFinite(count) && count >= 0) {
      tallies[option] = count;
    }
    return tallies;
  }, {});
}

interface PollCardProps {
  cardId: number;
  data: Record<string, unknown>;
  variant?: "dark" | "brand";
}

export function PollCard({ cardId, data, variant = "dark" }: PollCardProps) {
  const isBrand = variant === "brand";
  const options = Array.isArray(data.options)
    ? data.options.filter((option): option is string => typeof option === "string" && option.length > 0)
    : [];
  const question = typeof data.question === "string" ? data.question : "";
  const [tallies, setTallies] = useState<Record<string, number>>(() => getTallies(data.tallies));
  const [voted, setVoted] = useState(Boolean(data.user_vote));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const total = Object.values(tallies).reduce((sum, count) => sum + count, 0);
  const { requireAuth } = useRequireAuth();

  useEffect(() => {
    const updateTimeout = window.setTimeout(() => {
      setTallies(getTallies(data.tallies));
      setVoted(Boolean(data.user_vote));
    }, 0);

    return () => window.clearTimeout(updateTimeout);
  }, [data.tallies, data.user_vote]);

  async function handleVote(choice: string) {
    if (voted || isSubmitting) return;
    if (!requireAuth("Piga kura yako sasa — jisajili kwa dakika chache!")) return;
    setError("");
    setIsSubmitting(true);
    try {
      const response = await voteOnPoll(cardId, choice);
      if (!response) {
        requireAuth("Piga kura yako sasa — jisajili kwa dakika chache!");
        return;
      }
      const latestTallies = getTallies(response?.tallies);
      setTallies(Object.keys(latestTallies).length > 0
        ? latestTallies
        : (currentTallies) => ({ ...currentTallies, [choice]: (currentTallies[choice] || 0) + 1 }));
      setVoted(true);
    } catch (voteError) {
      const errorMessage = voteError instanceof Error
        ? voteError.message
        : "Imeshindwa kupiga kura. Tafadhali jaribu tena.";
      setError(errorMessage);

      if (errorMessage.toLocaleLowerCase().includes("tayari umepiga kura") || errorMessage.toLocaleLowerCase().includes("already voted")) {
        try {
          const latest = await getPollVoteState(cardId);
          setTallies(getTallies(latest.tallies));
          setVoted(Boolean(latest.user_vote));
          setError("");
        } catch {
          setVoted(true);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!question || options.length === 0) {
    return (
      <div
        role="alert"
        className={`rounded-3xl border p-5 text-sm ${isBrand ? "border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)]" : "border-[var(--border-1)] bg-[var(--surface-1)] text-[var(--text-2)]"}`}
      >
        Taarifa za kura hazipatikani kwa sasa.
      </div>
    );
  }

  return (
    <div
      className={`rounded-3xl p-5 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg ${
        isBrand ? "border border-[var(--border-gold)] bg-[var(--surface-1)] shadow-[var(--shadow-surface)]" : ""
      }`}
      style={isBrand ? undefined : {
        background: "linear-gradient(135deg, rgba(212,175,55,0.08), rgba(207,175,123,0.04))",
        border: "1px solid var(--border-gold)",
        boxShadow: "0 4px 24px rgba(0,0,0,0.12), 0 0 1px rgba(212,175,55,0.1)",
      }}
    >
      <span
        className="mb-3 block text-[10px] font-medium uppercase tracking-wider"
        style={{ color: isBrand ? "var(--brand-blue-strong)" : "var(--warning)" }}
      >
        Poll
      </span>
      <p className="mb-4 text-sm font-semibold" style={{ color: isBrand ? "var(--text-1)" : "var(--text-primary)" }}>
        {question}
      </p>

      {error && (
        <p className="mb-3 text-xs" style={{ color: isBrand ? "var(--status-danger)" : "var(--danger)" }}>{error}</p>
      )}
      {isSubmitting && (
        <p role="status" className={`mb-3 text-xs ${isBrand ? "text-[var(--text-2)]" : "text-[var(--text-2)]"}`}>
          Inatuma kura...
        </p>
      )}

      <div className="space-y-2">
        {options.map((opt) => {
          const count = tallies[opt] || 0;
          const pct = total > 0 ? count / total : 0;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => handleVote(opt)}
              className="w-full rounded-xl p-3 text-left transition-all duration-200 hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-[var(--brand-blue)] focus:ring-offset-2"
              style={{
                border: `1px solid ${isBrand ? "var(--border-2)" : "var(--border)"}`,
                color: isBrand ? "var(--text-1)" : "var(--text-primary)",
              }}
              disabled={voted || isSubmitting}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs">{opt}</span>
                {voted && (
                  <span className="text-xs font-medium" style={{ color: "var(--success)" }}>
                    {Math.round(pct * 100)}%
                  </span>
                )}
              </div>
              {voted && <ProgressBar value={pct} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
