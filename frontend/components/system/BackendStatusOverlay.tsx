"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { WifiOff, RefreshCw } from "lucide-react";
import { useBackendStore } from "@/stores/backend.store";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api";
const RETRY_MS = 8000;

async function pingHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/health/`, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

export function BackendStatusOverlay() {
  const isDown = useBackendStore((s) => s.isDown);
  const setBackendDown = useBackendStore((s) => s.setBackendDown);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!isDown) return;

    let active = true;
    const tryReconnect = async () => {
      setRetrying(true);
      const ok = await pingHealth();
      if (!active) return;
      setRetrying(false);
      if (ok) setBackendDown(false);
    };

    const interval = setInterval(() => { void tryReconnect(); }, RETRY_MS);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isDown, setBackendDown]);

  return (
    <AnimatePresence>
      {isDown && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center px-6"
          style={{ background: "rgba(5, 8, 6, 0.92)", backdropFilter: "blur(12px)" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="alert"
          aria-live="polite"
        >
          <div className="max-w-sm text-center">
            <motion.div
              className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl"
              style={{ background: "var(--brand-highlight)", border: "1px solid var(--border-gold)" }}
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            >
              <WifiOff size={32} style={{ color: "var(--brand-gold-text)" }} />
            </motion.div>

            <h1 className="text-2xl font-black text-[var(--brand-blue-strong)]">Tunaendelea kuunganisha</h1>
            <p className="mt-3 text-sm leading-6 text-[var(--text-2)]">
              Kuunganisha kulichukua muda mrefu kidogo. Subiri kidogo —
              tunajaribu tena kiotomatiki.
            </p>

            <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[var(--text-3)]">
              <RefreshCw size={13} className={retrying ? "animate-spin" : ""} />
              <span>{retrying ? "Inajaribu tena..." : "Inasubiri muunganisho"}</span>
            </div>

            <button
              type="button"
              onClick={() => { void pingHealth().then((ok) => { if (ok) setBackendDown(false); }); }}
              className="mt-8 rounded-2xl px-6 py-3 text-sm font-bold text-black transition-transform active:scale-95"
              style={{ background: "linear-gradient(135deg, #D4AF37, #CFAF7B)" }}
            >
              Jaribu Tena Sasa
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
