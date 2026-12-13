"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Star, ArrowLeft, Send, CheckCircle, Heart } from "lucide-react";
import { motion } from "framer-motion";
import { createReview } from "@/lib/api/reviews";

const MAX_CHARS = 500;
const RATING_LABELS = ["", "Mbaya", "Inahitaji kuboreshwa", "Sawa", "Nzuri sana", "Bora kabisa!"];

export default function ReviewPage() {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [review, setReview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const requestedRating = Number(new URLSearchParams(window.location.search).get("rating"));
    if (Number.isInteger(requestedRating) && requestedRating >= 1 && requestedRating <= 5) {
      setRating(requestedRating);
    }
  }, []);

  const shown = hoveredRating || rating;
  const canSubmit = rating > 0 && review.trim().length > 0 && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await createReview(rating, review.trim());
      setSubmitted(true);
    } catch (err) {
      console.error("Failed to submit review:", err);
      setError(err instanceof Error && err.message !== "AUTH_REQUIRED" ? err.message : "Imeshindwa kutuma review. Hakikisha umeingia kwenye akaunti kisha jaribu tena.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4 pb-32">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
          className="w-full max-w-sm rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-6 text-center shadow-[var(--card-shadow)]"
        >
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#1C1712] bg-[#15803D] text-white shadow-[0_4px_0_0_#1C1712]">
            <CheckCircle size={38} />
          </div>
          <h2 className="mb-2 text-2xl font-black text-[var(--brand-blue-strong)]">Asante sana!</h2>
          <p className="mb-6 text-sm leading-6 text-[var(--text-2)]">Review yako imefika. Tunaisoma yote — inatusaidia kuifanya Bashiri iwe bora kwa kila mtu.</p>
          <button
            type="button"
            onClick={() => router.push("/home")}
            className="flex min-h-12 w-full items-center justify-center rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--brand-highlight)] font-black text-[#1C1712] shadow-[0_4px_0_0_#1C1712]"
          >
            Rudi nyumbani
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-32">
      <div className="mx-auto w-full max-w-2xl px-4 sm:px-6" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 24px)" }}>
        <header className="mb-6 flex items-center gap-3">
          <button type="button" onClick={() => router.back()} aria-label="Rudi nyuma" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)]">
            <ArrowLeft size={20} />
          </button>
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--brand-gold-text)]">Maoni yako</p>
            <h1 className="text-2xl font-black tracking-tight text-[var(--brand-blue-strong)]">Andika review</h1>
          </div>
        </header>

        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-5 shadow-[var(--card-shadow)] sm:p-7"
        >
          <h2 className="text-xl font-black text-[var(--brand-blue-strong)]">Je, unafurahia Bashiri?</h2>
          <p className="mt-1 text-sm text-[var(--text-2)]">Gusa nyota kutoa alama yako.</p>

          <div className="mt-6 flex justify-center gap-2 sm:gap-3" role="radiogroup" aria-label="Alama ya app">
            {[1, 2, 3, 4, 5].map((star) => {
              const on = star <= shown;
              return (
                <motion.button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={rating === star}
                  aria-label={`Nyota ${star}: ${RATING_LABELS[star]}`}
                  whileHover={{ scale: 1.12, rotate: -6 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoveredRating(star)}
                  onMouseLeave={() => setHoveredRating(0)}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition-colors sm:h-14 sm:w-14 ${on ? "border-[#1C1712] bg-[var(--brand-highlight)] shadow-[0_4px_0_0_#1C1712]" : "border-[var(--border-2)] bg-white"}`}
                >
                  <Star size={26} fill={on ? "#1C1712" : "none"} className={on ? "text-[#1C1712]" : "text-[var(--text-3)]"} />
                </motion.button>
              );
            })}
          </div>
          <p className="mt-3 h-5 text-center text-sm font-black text-[var(--brand-gold-text)]" aria-live="polite">{RATING_LABELS[shown]}</p>

          <label htmlFor="review-text" className="mt-5 block text-sm font-black text-[var(--text-1)]">Review yako</label>
          <textarea
            id="review-text"
            value={review}
            maxLength={MAX_CHARS}
            onChange={(e) => setReview(e.target.value)}
            placeholder="Umeipendaje Bashiri? Kuna kitu tunaweza kuboresha?"
            rows={6}
            className="mt-2 min-h-[150px] w-full resize-none rounded-2xl border-2 border-[var(--border-2)] bg-white px-4 py-3 text-[var(--text-1)] outline-none transition focus:border-[var(--card-edge)]"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-2)]">
            <span>{rating === 0 ? "Chagua nyota kwanza" : review.trim() ? "Tayari kutuma" : "Andika maneno machache"}</span>
            <span className={review.length > MAX_CHARS - 50 ? "font-bold text-[var(--status-warning)]" : ""}>{review.length}/{MAX_CHARS}</span>
          </div>

          {error && <p role="alert" className="mt-4 rounded-xl bg-[var(--status-danger-soft)] px-3 py-2 text-sm font-semibold text-[var(--status-danger)]">{error}</p>}

          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={!canSubmit}
            className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--brand-blue-strong)] font-black text-[#FFF8EC] shadow-[0_5px_0_0_rgba(0,0,0,0.35)] transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-[var(--border-2)] disabled:bg-[var(--surface-3)] disabled:text-[var(--text-2)] disabled:shadow-none"
          >
            {submitting ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <><Send size={18} /> Tuma review</>
            )}
          </button>
        </motion.section>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mt-5 flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--brand-highlight)] px-4 py-3 text-center text-xs font-bold text-[#1C1712] shadow-[0_4px_0_0_#1C1712]"
        >
          <Heart size={14} className="shrink-0 fill-current" /> Kila review inatusaidia kuboresha Bashiri kwa watumiaji wote.
        </motion.p>
      </div>
    </div>
  );
}
