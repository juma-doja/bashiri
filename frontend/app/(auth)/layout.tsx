'use client'

import { motion } from "framer-motion";
import { House } from "lucide-react";
import { useRouter } from "next/navigation";

/**
 * Auth shell: the Bashiri fans photo stays as the brand hero; forms sit on an
 * ivory card (see .bashiri-auth-card / .bashiri-form-light in bashiri-theme.css).
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  return (
    <div
      className="relative flex min-h-dvh flex-col justify-center overflow-x-hidden"
      style={{
        backgroundColor: "#0A1628",
        backgroundImage: "url(/bashiri_new.png)",
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {/* Navy gradient keeps the header readable without hiding the photo */}
      <div
        className="absolute inset-0 z-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(10,22,40,0.72) 0%, rgba(10,22,40,0.35) 38%, rgba(10,22,40,0.55) 100%)",
        }}
        aria-hidden="true"
      />

      <motion.button
        type="button"
        onClick={() => router.push("/")}
        aria-label="Rudi Nyumbani (endelea kama mgeni)"
        title="Nyumbani / Endelea kama mgeni"
        className="fixed left-4 top-4 z-[60] flex h-12 w-12 items-center justify-center rounded-full sm:left-6 sm:top-6"
        style={{
          background: "var(--surface-nav)",
          border: "1px solid var(--border-gold)",
          boxShadow: "0 6px 20px rgba(10, 22, 40, 0.35)",
          color: "var(--brand-blue-strong)",
        }}
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <House size={20} strokeWidth={2} />
      </motion.button>

      <div className="relative z-10 mx-auto w-full max-w-md px-4 pb-8 pt-20 pb-safe sm:px-5 sm:pt-12">
        <div className="mb-6 text-center">
          <motion.img
            src="/bashiri-mark-gold.svg"
            alt="Bashiri"
            className="mx-auto mb-3 h-24 w-24 rounded-full object-contain sm:h-28 sm:w-28"
            animate={{
              boxShadow: [
                "0 0 18px rgba(255,212,0,0.35)",
                "0 0 36px rgba(255,212,0,0.6)",
                "0 0 18px rgba(255,212,0,0.35)",
              ],
            }}
            transition={{ duration: 2.5, repeat: Infinity }}
          />
          <h2
            className="mb-1 text-3xl font-bold tracking-tight text-white"
            style={{ fontFamily: "Poppins, sans-serif", textShadow: "0 2px 12px rgba(0,0,0,0.45)" }}
          >
            Bashiri
          </h2>
          <p
            className="text-xs uppercase tracking-widest"
            style={{ color: "#FFFFFFE0", textShadow: "0 1px 8px rgba(0,0,0,0.5)" }}
          >
            AI Predictions • Live Scores • Insights
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
