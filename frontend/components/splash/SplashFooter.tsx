"use client";

import { motion } from "framer-motion";
import { SPLASH_CONFIG } from "@/lib/constants/splashConfig";

export function SplashFooter() {
  return (
    <motion.div
      className="
        flex
        items-center
        justify-center
        gap-2
        max-w-full
      "
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{
        duration: SPLASH_CONFIG.baseAnimationDuration,
        delay: 0.6,
      }}
    >
      <div
        className="
          w-6
          h-6
          rounded-full
          flex
          items-center
          justify-center
          shrink-0
        "
        style={{
          background:
            "rgba(242, 165, 47, 0.1)",
          border:
            "1px solid rgba(242, 165, 47, 0.2)",
        }}
      >
        <span className="text-xs">⚽</span>
      </div>
      <div className="min-w-0 text-left leading-tight">
        <span
          className="block truncate text-xs font-semibold tracking-wider"
          style={{ color: SPLASH_CONFIG.textSecondary }}
        >
          {SPLASH_CONFIG.appName}
        </span>
        <span className="mt-1 block text-[10px] font-medium tracking-[0.16em] text-[var(--text-3)]">
          Created by Lastmateru
        </span>
      </div>
    </motion.div>
  );
}