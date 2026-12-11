"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, Zap, X } from "lucide-react";
import { BashiriButton } from "@/components/ui/Button";
import { motion, AnimatePresence } from "framer-motion";

const LOCKED_FEATURES = [
  "Double Chance (1X, X2, 12)",
  "Draw No Bet",
  "Over/Under 0.5, 1.5, 3.5, 4.5",
  "AI Chat bila kikomo (50/siku)",
];

const PLANS = [
  { key: "weekly", label: "Wiki 1", price: "TZS 1,500", popular: false },
  { key: "monthly", label: "Mwezi 1", price: "TZS 6,000", popular: true },
];

export function SubscriptionSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [selected, setSelected] = useState("monthly");
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const currentSearch = searchParams.toString();
  const returnTo = `${pathname}${currentSearch ? `?${currentSearch}` : ""}`;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(32,33,31,0.55)] p-4 backdrop-blur-sm sm:p-5"
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-[var(--border-gold)] bg-[var(--surface-1)] p-5 shadow-[var(--shadow-surface)] sm:p-6"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="subscription-sheet-title"
            tabIndex={-1}
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Zap size={16} className="text-[var(--brand-orange-strong)]" />
                <span className="text-xs font-bold uppercase tracking-widest text-[var(--brand-orange-strong)]">Bashiri PRO</span>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Funga dirisha la usajili"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-3)]"
              >
                <X size={18} />
              </button>
            </div>

            <h2 id="subscription-sheet-title" className="mb-5 text-2xl font-black text-[var(--brand-blue-strong)]">Fungua Masoko Yote</h2>

            <div className="space-y-2 mb-5">
              {LOCKED_FEATURES.map((f, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand-orange-soft)]">
                    <Check size={12} className="text-[var(--brand-orange-strong)]" />
                  </div>
                  <span className="text-sm text-[var(--text-2)]">{f}</span>
                </div>
              ))}
            </div>

            <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PLANS.map((plan) => (
                <button
                  key={plan.key}
                  type="button"
                  onClick={() => setSelected(plan.key)}
                  aria-pressed={selected === plan.key}
                  className="relative min-h-20 rounded-2xl p-3 text-center transition-colors"
                  style={{
                    background: selected === plan.key ? "var(--brand-orange-soft)" : "var(--surface-2)",
                    border: selected === plan.key ? "2px solid var(--brand-orange)" : "1px solid var(--border-2)",
                  }}
                >
                  {plan.popular && (
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-[var(--brand-highlight)] px-2 py-0.5 text-[10px] font-black text-[var(--brand-charcoal)]">
                      MAARUFU
                    </span>
                  )}
                  <p className="text-sm font-bold text-[var(--text-1)]">{plan.label}</p>
                  <p className="mt-0.5 text-lg font-black text-[var(--brand-orange-strong)]">{plan.price}</p>
                </button>
              ))}
            </div>

            <BashiriButton
              size="lg"
              fullWidth
              onClick={() => router.push(`/subscribe?plan=${selected}&return_to=${encodeURIComponent(returnTo)}`)}
            >
              Lipa kwa M-Pesa →
            </BashiriButton>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}