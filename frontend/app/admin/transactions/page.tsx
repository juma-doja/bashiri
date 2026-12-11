"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getTransactions } from "@/lib/api/admin";
import { ArrowLeft } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  SUCCESS: "var(--status-success)", PENDING: "#0369A1", FAILED: "var(--status-danger)", CANCELLED: "var(--status-danger)",
};

export default function AdminTransactionsPage() {
  const router = useRouter();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    getTransactions({ status: statusFilter || undefined }).then((data) => setTransactions((data as any).results as unknown as any[]));
  }, [statusFilter]);

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.back()} aria-label="Rudi nyuma">
          <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
        </button>
        <h1 className="text-2xl font-black text-[var(--text-1)]">Malipo</h1>
      </div>
      <div className="flex gap-2 mb-4 flex-wrap">
        {["", "SUCCESS", "PENDING", "FAILED"].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className="px-3 py-1.5 rounded-full text-xs font-bold"
            style={{ background: statusFilter === s ? "var(--status-success)" : "var(--surface-2)", color: statusFilter === s ? "#fff" : "var(--text-2)" }}
          >
            {s || "Zote"}
          </button>
        ))}
      </div>

      <div className="rounded-2xl overflow-hidden -mx-4 px-4 md:mx-0 md:px-0" style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}>
        <div className="overflow-x-auto">
          <table className="min-w-[640px] md:min-w-full w-full text-sm">
            <thead>
              <tr style={{ background: "var(--surface-1)" }}>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--text-3)" }}>Username</th>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--text-3)" }}>Plan</th>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--text-3)" }}>Kiasi</th>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--text-3)" }}>Status</th>
                <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--text-3)" }}>Tarehe</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.id} style={{ borderTop: "1px solid var(--border-1)" }}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl overflow-hidden flex items-center justify-center" style={{ background: "var(--surface-2)" }}>
                        {t.avatar_url ? (
                          <img src={t.avatar_url} alt={t.username} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-[var(--text-1)]">{t.username?.[0]?.toUpperCase() || "?"}</span>
                        )}
                      </div>
                      <span className="text-[var(--text-1)] font-bold">@{t.username || "—"}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3" style={{ color: "var(--text-2)" }}>{t.plan}</td>
                  <td className="px-4 py-3" style={{ color: "var(--text-2)" }}>TZS {t.amount_tzs.toLocaleString()}</td>
                  <td className="px-4 py-3"><span style={{ color: STATUS_COLORS[t.status] }}>{t.status}</span></td>
                  <td className="px-4 py-3" style={{ color: "var(--text-3)" }}>{new Date(t.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
