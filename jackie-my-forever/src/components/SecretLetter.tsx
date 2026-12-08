"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { loveStory } from "@/data/love";

export default function SecretLetter() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section id="letter" className="px-5 py-20 sm:px-8 lg:px-16">
      <div className="mx-auto max-w-5xl rounded-[2.5rem] border border-white/10 bg-[#120b0d]/80 p-6 shadow-[0_30px_90px_rgba(0,0,0,0.28)] sm:p-8 lg:p-10">
        <div className="mb-10 flex items-center justify-between gap-4">
          <div>
            <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.35em] text-rose-300/80">04 — The secret letter</p>
            <h2 className="text-4xl font-semibold tracking-[-0.05em] text-white sm:text-5xl">A message only for you.</h2>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen((current) => !current)}
            className="inline-flex items-center justify-center rounded-full border border-rose-300/40 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-100 transition hover:bg-rose-400/15"
          >
            {isOpen ? "Close letter" : "Open letter"}
          </button>
        </div>

        <div className="flex justify-center">
          <motion.button
            type="button"
            initial={false}
            animate={{ rotateX: isOpen ? 180 : 0, y: isOpen ? -8 : 0 }}
            transition={{ duration: 0.6, ease: "easeInOut" }}
            onClick={() => setIsOpen((current) => !current)}
            className="group relative h-56 w-full max-w-xl cursor-pointer [perspective:1200px]"
            aria-label="Open the secret envelope"
          >
            <div className="absolute inset-0 rounded-[2rem] border border-rose-200/20 bg-[radial-gradient(circle_at_top,_rgba(251,113,133,0.2),_rgba(17,10,11,0.95)_50%)] shadow-[0_25px_70px_rgba(251,113,133,0.18)]" />

            <div className="absolute left-1/2 top-1/2 h-36 w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-[1.5rem] border border-rose-100/10 bg-white/5 backdrop-blur-sm" />

            <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden rounded-t-[2rem]">
              <div className="absolute left-1/2 top-0 h-full w-[75%] -translate-x-1/2 border-x-[30px] border-t-[120px] border-x-transparent border-t-rose-200/20" />
            </div>

            <div className="absolute inset-x-6 bottom-6 flex items-end justify-between rounded-[1.6rem] border border-rose-200/15 bg-black/15 px-6 py-4 text-left text-rose-100/75">
              <div>
                <p className="text-[10px] uppercase tracking-[0.3em] text-rose-200/75">Letter to</p>
                <p className="mt-1 text-2xl font-semibold text-white">{loveStory.name}</p>
              </div>
              <span className="text-2xl text-rose-200">♡</span>
            </div>
          </motion.button>
        </div>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="mx-auto mt-10 max-w-3xl rounded-[2rem] border border-white/10 bg-[#140d10]/90 p-6 text-white shadow-[0_30px_80px_rgba(0,0,0,0.35)] sm:p-8"
            >
              <p className="mb-6 text-[10px] font-medium uppercase tracking-[0.35em] text-rose-200/80">{loveStory.letter.heading}</p>

              <div className="space-y-5 text-lg leading-8 text-white/80">
                {loveStory.letter.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>

              <div className="mt-8 border-t border-white/10 pt-6 text-right text-xl font-medium italic text-rose-100">
                {loveStory.letter.closing}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
