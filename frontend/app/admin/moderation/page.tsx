"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getMicReactionsAdmin, toggleMicReactionActive, getCards, getAdminContentReports } from "@/lib/api/admin";
import { ArrowLeft } from "lucide-react";

export default function AdminModerationPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"mic" | "reports">("mic");
  const [micReactions, setMicReactions] = useState<any[]>([]);
  const [contentReports, setContentReports] = useState<any[]>([]);

  useEffect(() => {
    loadMic();
    loadReports();
  }, []);

  function loadMic() {
    getMicReactionsAdmin().then((data) => setMicReactions(data as unknown as any[]));
  }
  function loadReports() {
    getAdminContentReports().then((data) => setContentReports(data as unknown as any[]));
  }

  async function handleToggleMic(id: number) {
    await toggleMicReactionActive(id);
    loadMic();
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.back()} aria-label="Rudi nyuma">
          <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
        </button>
        <h1 className="text-2xl font-black text-[var(--text-1)]">Content Moderation</h1>
      </div>
      <div className="flex gap-2 mb-6">
        {(["mic", "reports"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="px-3 py-1.5 rounded-full text-xs font-bold"
            style={{ background: tab === t ? "var(--brand-blue-strong)" : "var(--surface-2)", color: tab === t ? "var(--brand-on-primary)" : "var(--text-3)" }}
          >
            {t === "mic" ? "Bashiri Mic Videos" : "Content Reports"}
          </button>
        ))}
      </div>

      {tab === "mic" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {micReactions.map((r: any) => (
            <div key={r.id} className="rounded-2xl overflow-hidden" style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}>
              <video src={r.video_url} className="w-full aspect-[9/16] object-cover" controls />
              <div className="p-3">
                <p className="text-xs font-bold text-[var(--text-1)] mb-1">@{r.username}</p>
                <p className="text-[10px] mb-2" style={{ color: "var(--text-3)" }}>{r.mood} • {r.duration_seconds}s</p>
                <button
                  onClick={() => handleToggleMic(r.id)}
                  className="w-full py-1.5 rounded-lg text-xs font-bold"
                  style={{ background: r.is_active ? "var(--status-danger-soft)" : "var(--status-success-soft)", color: r.is_active ? "var(--status-danger)" : "var(--status-success)" }}
                >
                  {r.is_active ? "Ficha Video" : "Rejesha Video"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "reports" && (
        <div className="space-y-2">
          {contentReports.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text-3)" }}>Hakuna ripoti bado.</p>
          ) : (
            contentReports.map((r: any) => (
              <div key={r.id} className="rounded-2xl p-4" style={{ background: "var(--surface-1)", border: "1px solid var(--status-danger)" }}>
                <p className="text-sm font-bold text-[var(--text-1)]">
                  @{r.reporter_username} aliripoti {r.content_type} #{r.object_id}
                </p>
                <p className="text-xs" style={{ color: "var(--status-danger)" }}>{r.reason}</p>
                    {r.note && <p className="text-xs" style={{ color: "var(--text-3)" }}>&quot;{r.note}&quot;</p>}
                <p className="text-[10px] mt-1" style={{ color: "var(--text-3)" }}>
                  {new Date(r.created_at).toLocaleString()}
                </p>
              </div>
            ))
          )}
          <p className="text-xs mt-4" style={{ color: "var(--text-3)" }}>
            Ikiwa maudhui yameripotiwa mara 3+ na watumiaji tofauti, yanafichwa moja kwa moja
            na ticket inaundwa kwenye &quot;Support&quot; kwa uamuzi wako wa mwisho.
          </p>
        </div>
      )}
    </div>
  );
}
