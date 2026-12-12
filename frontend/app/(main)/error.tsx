"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function MainError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Page Error]", error);
  }, [error]);

  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-6 py-16">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-3xl border border-[var(--border-gold)] bg-[var(--brand-orange-soft)]">
          <AlertTriangle size={28} className="text-[var(--brand-orange-strong)]" />
        </div>
        <h1 className="text-xl font-black text-[var(--brand-blue-strong)]">Kuna hitilafu imetokea</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--text-2)]">
          Sehemu hii haikupakia. Jaribu tena — usikose, app inaendelea kufanya kazi.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-[var(--brand-orange)] px-6 text-sm font-bold text-[var(--brand-on-primary)] transition-transform active:scale-95"
        >
          <RefreshCw size={16} /> Jaribu Tena
        </button>
      </div>
    </div>
  );
}
