"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Crown } from "lucide-react";
import { getMyPaymentHistory } from "@/lib/api/payments";
import { CardSkeleton } from "@/components/ui/Skeleton";

const STATUS_COLORS: Record<string, string> = {
  SUCCESS: "var(--status-success)", PENDING: "var(--status-warning)", FAILED: "var(--status-danger)", CANCELLED: "var(--status-danger)",
};

export default function PaymentHistoryPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    getMyPaymentHistory().then(setData);
  }, []);

  return (
    <div>
      <div className="flex items-center gap-3 px-5 pt-safe pt-6 pb-4">
        <button onClick={() => router.back()}><ArrowLeft size={20} style={{ color: "var(--text-2)" }} /></button>
        <h1 className="text-xl font-black text-[var(--brand-blue-strong)]">Historia ya Malipo</h1>
      </div>

      {!data ? (
        <div className="px-4"><CardSkeleton /></div>
      ) : (
        <div className="px-4 space-y-6 pb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--text-3)" }}>
              Subscriptions Zangu
            </p>
            {data.subscriptions.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-3)" }}>Bado hujawahi kuwa PRO.</p>
            ) : (
              <div className="space-y-2">
                {data.subscriptions.map((s: any) => (
                  <div
                    key={s.id}
                    className="rounded-2xl p-4 relative overflow-hidden"
                    style={{
                      background: "var(--surface-1)",
                      border: "1px solid var(--border-1)",
                      backgroundImage: `
                        radial-gradient(circle, rgba(32,33,31,0.05) 1px, transparent 1px),
                        linear-gradient(135deg, var(--surface-1) 0%, var(--surface-1) 100%)
                      `,
                      backgroundSize: "16px 16px, 100% 100%",
                    }}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <Crown size={14} style={{ color: s.is_active ? "var(--status-warning)" : "var(--text-3)" }} />
                        <span className="text-sm font-bold text-[var(--text-1)]">{s.plan === "weekly" ? "Wiki 1" : "Mwezi 1"}</span>
                      </div>
                      <span className="text-xs font-bold" style={{ color: "var(--status-success)" }}>TZS {s.amount_tzs.toLocaleString()}</span>
                    </div>
                    <p className="text-[10px]" style={{ color: "var(--text-3)" }}>
                      {new Date(s.starts_at).toLocaleDateString("sw-TZ")} — {new Date(s.ends_at).toLocaleDateString("sw-TZ")}
                      {s.is_active && <span style={{ color: "var(--status-success)" }}> • Active</span>}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--text-3)" }}>
              Miamala Yote
            </p>
            {data.transactions.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-3)" }}>Hakuna miamala bado.</p>
            ) : (
              <div className="space-y-2">
                {data.transactions.map((t: any) => (
                  <div
                    key={t.id}
                    className="rounded-2xl p-4 flex items-center justify-between relative overflow-hidden"
                    style={{
                      background: "var(--surface-1)",
                      border: "1px solid var(--border-1)",
                      backgroundImage: `
                        radial-gradient(circle, rgba(32,33,31,0.05) 1px, transparent 1px),
                        linear-gradient(135deg, var(--surface-1) 0%, var(--surface-1) 100%)
                      `,
                      backgroundSize: "16px 16px, 100% 100%",
                    }}
                  >
                    <div>
                      <p className="text-sm font-bold text-[var(--text-1)]">{t.plan === "weekly" ? "Wiki 1" : "Mwezi 1"}</p>
                      <p className="text-[10px]" style={{ color: "var(--text-3)" }}>{new Date(t.created_at).toLocaleString("sw-TZ")}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold" style={{ color: "var(--status-success)" }}>TZS {t.amount_tzs.toLocaleString()}</p>
                      <span className="text-[10px] font-bold" style={{ color: STATUS_COLORS[t.status] }}>{t.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
