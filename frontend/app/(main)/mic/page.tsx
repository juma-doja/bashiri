"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mic } from "lucide-react";
import { getActiveMicMatches } from "@/lib/api/mic";
import { CardSkeleton } from "@/components/ui/Skeleton";

export default function MicHubPage() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getActiveMicMatches()
      .then((data) => { 
        setItems(data || []); 
        setLoading(false); 
      })
      .catch((error) => {
        console.error("Failed to load mic matches:", error);
        setItems([]);
        setLoading(false);
      });
  }, []);

  return (
    <div className="bashiri-light-page">
      <div className="flex items-center gap-3 px-5 pt-safe pt-10 pb-4" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
        <button type="button" onClick={() => router.back()} aria-label="Rudi nyuma" className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)]">
          <ArrowLeft size={20} />
        </button>
        <h1 className="flex items-center gap-2 text-xl font-black text-[var(--brand-blue-strong)]">
          <Mic size={20} className="text-[var(--brand-blue)]" /> Bashiri Mic
        </h1>
      </div>

      <div className="px-4 space-y-2">
        {loading ? (
          [1, 2].map((i) => <CardSkeleton key={i} />)
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--text-2)]">Hakuna mechi zenye video sasa.</p>
        ) : (
          items.map((item) => (
            <button
              key={item.match.id}
              onClick={() => router.push(`/match/${item.match.id}/mic`)}
              type="button"
              className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-2)] bg-[var(--surface-1)] p-4 text-left shadow-[var(--shadow-surface)] transition-colors hover:bg-[var(--surface-2)]"
            >
              <p className="text-sm font-bold text-[var(--text-1)]">{item.match.home_team.name} vs {item.match.away_team.name}</p>
              <span className="text-xs font-bold text-[var(--text-2)]">{item.reaction_count} video</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
