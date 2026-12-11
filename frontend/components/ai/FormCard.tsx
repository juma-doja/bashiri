"use client";

import { motion } from "framer-motion";
import { Calendar } from "lucide-react";
import { FormResultBadge } from "@/components/predictions/FormSequence";

type MatchResult = "W" | "D" | "L";

interface FormCardProps {
  teamName: string;
  results: MatchResult[];
}

export function FormCard({ teamName, results }: FormCardProps) {
  const calculateStats = () => {
    const wins = results.filter((r) => r === "W").length;
    const draws = results.filter((r) => r === "D").length;
    const losses = results.filter((r) => r === "L").length;
    const points = wins * 3 + draws * 1;
    
    return { wins, draws, losses, points };
  };

  const stats = calculateStats();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut", delay: 0.2 }}
      className="w-full overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--surface-1)] p-4"
      style={{
        boxShadow: "var(--shadow-surface)",
      }}
    >
      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <Calendar size={18} className="text-[var(--brand-orange-strong)]" />
        <h3 
          className="text-sm font-bold text-[var(--brand-blue-strong)]"
        >
          Recent Form
        </h3>
      </div>

      {/* Team Name */}
      <div
        className="mb-3 truncate text-sm font-bold text-[var(--text-1)]"
        title={teamName}
      >
        {teamName}
      </div>

      {/* Results */}
      <div className="flex gap-2 mb-4">
        {results.map((result, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 + index * 0.1 }}
          >
            <FormResultBadge result={result} size="large" />
          </motion.div>
        ))}
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between text-xs text-[var(--text-2)]"
      >
        <div className="flex gap-4">
          <span>{stats.wins}W</span>
          <span>{stats.draws}D</span>
          <span>{stats.losses}L</span>
        </div>
        <div className="font-bold text-[var(--brand-orange-strong)]">
          {stats.points} pts
        </div>
      </div>
    </motion.div>
  );
}
