"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getMLStatus } from "@/lib/api/admin";
import { ArrowLeft } from "lucide-react";

export default function AdminMLStatusPage() {
  const router = useRouter();
  const [status, setStatus] = useState<any>(null);

  useEffect(() => {
    getMLStatus().then(setStatus);
  }, []);

  if (!status) return <p style={{ color: "var(--text-3)" }}>Inapakia...</p>;

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.back()} aria-label="Rudi nyuma">
          <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
        </button>
        <h1 className="text-2xl font-black text-[var(--text-1)]">ML Model Status</h1>
      </div>

      {!status.loaded ? (
        <p style={{ color: "var(--brand-blue-strong)" }}>Model haijapakiwa — hakikisha bashiri_prediction_models.json ipo.</p>
      ) : (
        <>
          <p className="text-sm mb-4" style={{ color: "var(--text-3)" }}>
            Ilifundishwa: {new Date(status.generated_at).toLocaleString()}
          </p>
          <div className="grid grid-cols-4 gap-4">
            {Object.entries(status.leagues).map(([league, info]: any) => (
              <div key={league} className="rounded-2xl p-5" style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}>
                <p className="text-sm font-black text-[var(--text-1)] mb-2">{league}</p>
                <p className="text-xs" style={{ color: "var(--text-3)" }}>Home Advantage: {info.home_advantage}</p>
                <p className="text-xs" style={{ color: "var(--text-3)" }}>Timu: {info.team_count}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
