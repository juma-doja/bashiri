"use client";

import { motion } from "motion/react";
import { ArrowDown, Heart } from "lucide-react";

export default function Hero() {
  return (
    <section
      id="home"
      className="relative isolate flex min-h-[90svh] items-center overflow-hidden bg-[#10070b] px-5 py-24 text-white sm:px-8 lg:min-h-screen lg:px-16"
    >
      <div
        className="absolute inset-0 -z-20 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1600&q=80')",
        }}
      />

      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#10070b] via-[#10070b]/80 to-[#10070b]/20" />

      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="relative z-10 max-w-2xl"
      >
        <div className="mb-6 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.4em] text-rose-200/80">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-rose-300 shadow-[0_0_18px_rgba(251,113,133,0.8)]" />
          01 — Cinematic welcome
        </div>

        <h1 className="max-w-xl text-5xl font-semibold leading-none tracking-[-0.05em] text-white sm:text-6xl lg:text-7xl">
          Jackie, you make my world beautiful.
        </h1>

        <p className="mt-6 max-w-lg text-lg leading-8 text-white/75 sm:text-xl">
          In a world full of people, my heart found you — and every day since has felt like a love story worth keeping.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a
            href="#letter"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-400 via-pink-400 to-red-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(251,113,133,0.45)] transition hover:scale-[1.02]"
          >
            Open the letter
            <ArrowDown size={16} />
          </a>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white/80 backdrop-blur-sm">
            <Heart size={16} className="text-rose-300" fill="currentColor" />
            Forever starts here
          </div>
        </div>
      </motion.div>
    </section>
  );
}
