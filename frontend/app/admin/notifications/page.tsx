"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { broadcastNotification } from "@/lib/api/admin";
import { BashiriButton } from "@/components/ui/Button";
import { ArrowLeft } from "lucide-react";

export default function AdminNotificationsPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [segment, setSegment] = useState("all");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSend() {
    if (!title.trim() || !body.trim()) {
      setResult("Title na body vinahitajika.");
      return;
    }
    setLoading(true);
    const res = await broadcastNotification({ title, body, segment });
    setResult(String(res.detail || ""));
    setTitle("");
    setBody("");
    setLoading(false);
  }

  return (
    <div className="max-w-lg w-full">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.back()} aria-label="Rudi nyuma">
          <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
        </button>
        <h1 className="text-2xl font-black text-[var(--text-1)]">Tuma Notification kwa Watumiaji</h1>
      </div>

      <div className="rounded-2xl p-6 space-y-4" style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}>
        <div>
          <label className="text-xs mb-1 block" style={{ color: "var(--text-3)" }}>Kikundi</label>
          <div className="flex gap-2 flex-wrap">
            {[{ v: "all", l: "Wote" }, { v: "subscribers", l: "PRO Subscribers" }, { v: "free", l: "Free Users" }].map((s) => (
              <button
                key={s.v}
                onClick={() => setSegment(s.v)}
                className="px-3 py-1.5 rounded-full text-xs font-bold"
                style={{ background: segment === s.v ? "var(--brand-blue-strong)" : "var(--surface-2)", color: segment === s.v ? "var(--brand-on-primary)" : "var(--text-3)" }}
              >
                {s.l}
              </button>
            ))}
          </div>
        </div>

        <input className="w-full rounded-xl px-3 py-2.5 text-sm text-[var(--text-1)] bg-[var(--surface-1)] outline-none" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="w-full rounded-xl px-3 py-2.5 text-sm text-[var(--text-1)] bg-[var(--surface-1)] outline-none" placeholder="Ujumbe" rows={3} value={body} onChange={(e) => setBody(e.target.value)} />

        {result && <p className="text-xs" style={{ color: "var(--status-success)" }}>{result}</p>}

        <BashiriButton className="w-full" loading={loading} onClick={handleSend}>Tuma Notification</BashiriButton>
      </div>
    </div>
  );
}
