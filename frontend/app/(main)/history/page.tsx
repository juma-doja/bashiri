"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { MicVideoCard } from "@/components/mic/MicVideoCard";
import { getUserMicReactions, deleteMicReaction, MicReaction } from "@/lib/api/mic";
import { motion, AnimatePresence } from "framer-motion";
import { Film, RefreshCw, Plus, ArrowLeft } from "lucide-react";

export default function HistoryPage() {
  const router = useRouter();
  const { requireAuth, hasHydrated } = useRequireAuth();
  const [reactions, setReactions] = useState<MicReaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<number | null>(null);

  useEffect(() => {
    if (!hasHydrated) return;
    
    if (!requireAuth("Fungua dashboard yako ya Mic videos — jisajili kwa dakika chache!")) {
      router.push("/home");
      return;
    }
    loadReactions();
  }, [requireAuth, router, hasHydrated]);

  const loadReactions = async () => {
    try {
      setLoading(true);
      const data = await getUserMicReactions();
      setReactions(data);
    } catch (error) {
      console.error("Failed to load reactions:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (reactionId: number) => {
    try {
      setDeleting(reactionId);
      await deleteMicReaction(reactionId);
      setReactions(prev => prev.filter(r => r.id !== reactionId));
    } catch (error) {
      console.error("Failed to delete reaction:", error);
    } finally {
      setDeleting(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh px-5 pt-safe pt-10 pb-4 flex items-center justify-center" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
        <div className="text-center">
          <RefreshCw size={48} className="text-[var(--text-3)] animate-spin mx-auto mb-4" />
          <p className="text-[var(--text-3)]">Inapakia video zako...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface-0)] px-4 pb-24 pt-safe text-[var(--text-1)] sm:px-6 lg:px-8" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          <div className="mb-2 flex items-center gap-3">
            <button onClick={() => router.back()} aria-label="Rudi nyuma" className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border-1)] bg-[var(--surface-1)] transition hover:bg-[var(--surface-1)]">
              <ArrowLeft size={20} className="text-[var(--text-2)]" />
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand-blue)]">
              <Film size={20} className="text-[var(--brand-on-primary)]" />
            </div>
            <h1 className="text-2xl font-black text-[var(--brand-blue-strong)]">Video Zangu</h1>
          </div>
          <p className="text-sm text-[var(--text-3)]">
            Simamia na interact na video zote ulizopost kwenye Mic
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3">
          <div className="rounded-[24px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 shadow-[var(--card-shadow)]">
            <p className="mb-1 text-3xl font-black text-[var(--text-1)]">{reactions.length}</p>
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--text-3)]">Video Zilizopost</p>
          </div>
          <div className="rounded-[24px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 shadow-[var(--card-shadow)]">
            <p className="mb-1 text-3xl font-black text-[var(--text-1)]">
              {reactions.reduce((sum, r) => sum + r.vote_count, 0)}
            </p>
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--text-3)]">Jumla ya Votes</p>
          </div>
        </div>

        {reactions.length === 0 && (
          <div className="rounded-[30px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-8 text-center shadow-[var(--card-shadow)]">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[var(--surface-1)]">
              <Film size={40} className="text-[var(--text-3)]" />
            </div>
            <h3 className="mb-2 text-xl font-bold text-[var(--brand-blue-strong)]">Hakuna Video Bado</h3>
            <p className="mb-6 text-sm text-[var(--text-3)]">
              Bado hujapost video yoyote kwenye Mic. Anza sasa!
            </p>
            <button
              onClick={() => router.push("/matches")}
              className="mx-auto flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--brand-blue-strong)] to-[var(--brand-blue)] px-6 py-3 font-bold text-[var(--brand-on-primary)] transition-opacity hover:opacity-90"
            >
              <Plus size={20} />
              <span>Pata Video Mpya</span>
            </button>
          </div>
        )}

        <AnimatePresence>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {reactions.map((reaction) => (
              <MicVideoCard
                key={reaction.id}
                reaction={reaction}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </AnimatePresence>
      </div>
    </div>
  );
}
