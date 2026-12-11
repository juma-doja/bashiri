"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Share, SquarePlus, X, Zap } from "lucide-react";
import { usePWAInstallStore } from "@/stores/pwaInstall.store";
import { snoozeInstallPrompt } from "@/lib/pwa-install-utils";

export function InstallPromptSheet() {
  const { isOpen, platform, deferredPrompt, close } = usePWAInstallStore();
  const installIconSrc = platform === "ios" ? "/apple-touch-icon.png" : "/bashiri-app-icon-192.png";

  function handleDismiss() {
    snoozeInstallPrompt();
    close();
  }

  async function handleAndroidInstall() {
    if (!deferredPrompt) {
      handleDismiss();
      return;
    }
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    // Bila kujali "accepted" au "dismissed" — heshimu chaguo, usimsumbue tena wiki hii
    snoozeInstallPrompt();
    close();
  }

  function handleIosUnderstood() {
    snoozeInstallPrompt();
    close();
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-40"
            style={{ background: "rgba(0,0,0,0.88)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleDismiss}
          />

          <motion.div
            className="fixed bottom-0 left-0 right-0 z-50 rounded-t-[32px] overflow-hidden pb-safe"
            style={{
              background: "linear-gradient(180deg, var(--status-success-soft) 0%, var(--background) 55%)",
              border: "1px solid var(--status-success)",
              borderBottom: "none",
              maxHeight: "82dvh",
            }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 280, damping: 32 }}
          >
            {/* Glow ya nyuma */}
            <div
              className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full pointer-events-none"
              style={{ background: "radial-gradient(circle, rgba(0,255,135,0.35) 0%, transparent 70%)", filter: "blur(20px)" }}
            />

            <div className="w-10 h-1 rounded-full mx-auto mt-3 mb-1 relative z-10" style={{ background: "var(--surface-2)" }} />

            <button
              onClick={handleDismiss}
              className="absolute top-4 right-4 z-20 w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: "var(--surface-1)" }}
            >
              <X size={16} style={{ color: "var(--text-2)" }} />
            </button>

            <div className="relative z-10 px-6 pt-8 pb-8 text-center">
              {/* Logo yenye pulse glow */}
              <motion.div
                className="w-20 h-20 rounded-3xl mx-auto mb-5 flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, #D4AF37, #CFAF7B)", boxShadow: "0 0 40px rgba(212,175,55,0.4)" }}
                animate={{ scale: [1, 1.06, 1] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
              >
                <img src={installIconSrc} alt="Bashiri" className="w-11 h-11" />
              </motion.div>

              <p className="text-sm text-[var(--text-1)] leading-6">
                Sakinisha Bashiri kwenye simu yako upate Bashiri Picks za haraka, live scores, na
                notifications — bila kufungua browser kila wakati.
              </p>

              {platform === "android" && (
                <div className="space-y-3">
                  <button
                    onClick={handleAndroidInstall}
                    className="w-full rounded-2xl py-4 flex items-center justify-center gap-2 font-black text-base"
                    style={{ background: "var(--status-success)", color: "#FFFFFF", boxShadow: "0 10px 30px rgba(0,255,135,0.4)" }}
                  >
                    <Download size={20} /> Sakinisha Sasa
                  </button>
                  <button onClick={handleDismiss} className="w-full py-2 text-sm font-bold" style={{ color: "var(--text-3)" }}>
                    Sio Sasa
                  </button>
                </div>
              )}

              {platform === "ios" && (
                <div>
                  <div
                    className="rounded-2xl p-5 mb-5 text-left space-y-4"
                    style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-black text-xs" style={{ background: "#15803D", color: "#FFFFFF" }}>
                        1
                      </div>
                      <p className="text-sm text-[var(--text-1)] flex items-center gap-2">
                        Bonyeza
                        <motion.span
                          className="inline-flex w-7 h-7 rounded-lg items-center justify-center"
                          style={{ background: "rgba(0,122,255,0.15)" }}
                          animate={{ y: [0, -4, 0] }}
                          transition={{ duration: 1.2, repeat: Infinity }}
                        >
                          <Share size={14} style={{ color: "#0A84FF" }} />
                        </motion.span>
                        chini ya skrini
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-black text-xs" style={{ background: "#15803D", color: "#FFFFFF" }}>
                        2
                      </div>
                      <p className="text-sm text-[var(--text-1)] flex items-center gap-2">
                        Chagua <SquarePlus size={16} style={{ color: "var(--status-success)" }} /> &quot;Add to Home Screen&quot;
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={handleIosUnderstood}
                    className="w-full rounded-2xl py-4 flex items-center justify-center gap-2 font-black text-base"
                    style={{ background: "var(--status-success)", color: "#FFFFFF", boxShadow: "0 10px 30px rgba(0,255,135,0.4)" }}
                  >
                    <Zap size={18} /> Nimeelewa
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
