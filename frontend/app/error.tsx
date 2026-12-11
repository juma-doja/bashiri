"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[App Error]", error);
  }, [error]);

  const isBackendDown =
    error.message === "backend-unreachable" ||
    error.message?.includes("Failed to fetch") ||
    error.message?.includes("NetworkError");

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--surface-0)] px-6 text-[var(--text-1)]">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border border-[rgba(212,175,55,0.25)] bg-[rgba(212,175,55,0.12)]">
          <AlertTriangle size={32} style={{ color: "var(--brand-gold-text)" }} />
        </div>

        <h1 className="text-2xl font-black">
          {isBackendDown ? "Kuunganisha kulichukua muda mrefu" : "Kuna hitilafu imetokea"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--text-2)]">
          {isBackendDown
            ? "Subiri kidogo kisha jaribu tena — tunajaribu kuunganisha kiotomatiki."
            : "Samahani, kitu hakijafaa. Jaribu tena — kama tatizo litaendelea, wasiliana nasi."}
        </p>

        <button
          type="button"
          onClick={reset}
          className="mt-8 inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-black transition-transform active:scale-95"
          style={{ background: "linear-gradient(135deg, #D4AF37, #CFAF7B)" }}
        >
          <RefreshCw size={16} /> Jaribu Tena
        </button>
      </div>
    </div>
  );
}
