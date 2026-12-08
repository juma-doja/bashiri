"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { MessageSquare } from "lucide-react";

interface FloatingReviewButtonProps {
  onClick: () => void;
}

export function FloatingReviewButton({ onClick }: FloatingReviewButtonProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.button
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.95 }}
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 1.2, duration: 0.4 }}
      className="fixed bottom-32 left-4 z-40"
      aria-label="Andika review"
    >
      {/* Glow Effect */}
      <motion.div
        animate={{
          scale: isHovered ? [1, 1.3, 1] : 1,
          opacity: isHovered ? 0.6 : 0.3,
        }}
        transition={{
          duration: 1.5,
          repeat: isHovered ? Infinity : 0,
          ease: "easeInOut",
        }}
        className="absolute inset-0 rounded-full"
        style={{
          background: "radial-gradient(circle, color-mix(in srgb, var(--brand-blue) 28%, transparent) 0%, transparent 70%)",
        }}
      />

      {/* Button */}
      <div
        className="relative flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-sm"
        style={{
          background: "rgba(251, 247, 235, 0.96)",
          border: "1px solid color-mix(in srgb, var(--brand-blue) 45%, transparent)",
          boxShadow: isHovered
            ? "0 8px 24px color-mix(in srgb, var(--brand-blue) 24%, transparent)"
            : "0 4px 14px rgba(32, 33, 31, 0.12)",
        }}
      >
        <MessageSquare size={16} style={{ color: "var(--brand-orange-strong)" }} />
      </div>

      {/* Tooltip */}
      {isHovered && (
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          className="absolute left-16 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg whitespace-nowrap"
          style={{
            background: "var(--surface-1)",
            border: "1px solid var(--border-2)",
          }}
        >
          <span className="text-xs font-semibold text-[var(--text-1)]">Andika Review</span>
        </motion.div>
      )}
    </motion.button>
  );
}
