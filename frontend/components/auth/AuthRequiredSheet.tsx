"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { LogIn, ShieldCheck, Lock, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { BashiriButton } from "@/components/ui/Button";
import { useAuthGateStore } from "@/stores/authGate.store";

export function AuthRequiredSheet() {
  const router = useRouter();
  const { isOpen, message, close } = useAuthGateStore();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  function handleLogin() {
    close();
    router.push("/login");
  }

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
  }, [close, isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(32,33,31,0.55)] p-4 backdrop-blur-sm"
          onClick={close}
        >
          <motion.div
            ref={dialogRef}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="w-full max-w-md rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-6 text-[var(--text-1)] shadow-[var(--card-shadow)]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-required-title"
            aria-describedby="auth-required-description"
            tabIndex={-1}
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 id="auth-required-title" className="text-xl font-bold">Fungua Uwezo Wako</h2>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={close}
                aria-label="Funga ujumbe wa kuingia"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-3)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mb-6 flex flex-col items-center text-center">
              <div className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-[var(--border-gold)] bg-[var(--brand-blue-soft)]">
                <Lock size={32} className="text-[var(--brand-blue-strong)]" />
                <ShieldCheck size={16} className="absolute right-3 top-3 text-[var(--status-warning)]" />
              </div>

              <p id="auth-required-description" className="max-w-[280px] text-sm leading-relaxed text-[var(--text-2)]">
                {message || "Jisajili kwa dakika chache ili upate uzoefu kamili wa Bashiri."}
              </p>
            </div>

            <BashiriButton
              onClick={handleLogin}
              size="lg"
              fullWidth
            >
              <span className="flex items-center justify-center gap-2">
                Jisajili Sasa <LogIn size={18} />
              </span>
            </BashiriButton>

            <p className="mt-4 text-center text-[10px] text-[var(--text-3)]">
              • Huru kabisa  • Dakika chache tu  • Hakuna card ya kadi
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
