"use client";

import { motion } from "framer-motion";
import { Shield, Sword, TrendingUp } from "lucide-react";
import { FormResultBadge } from "@/components/predictions/FormSequence";

interface TeamCardProps {
  teamName: string;
  attack: number; // 0-100
  defense: number; // 0-100
  form: number; // 0-100
  leaguePosition?: number;
  recentResults?: ("W" | "D" | "L")[];
}

export function TeamCard({ 
  teamName, 
  attack, 
  defense, 
  form,
  leaguePosition,
  recentResults 
}: TeamCardProps) {
  const getStatColor = (value: number) => {
    if (value >= 80) return "var(--status-success)";
    if (value >= 60) return "var(--brand-orange-strong)";
    if (value >= 40) return "var(--status-warning)";
    return "var(--status-danger)";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="w-full overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--surface-1)] p-4 shadow-[var(--shadow-surface)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--brand-orange-soft)]">
            <Shield size={18} className="text-[var(--brand-orange-strong)]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-[var(--text-1)]" title={teamName}>
              {teamName}
            </div>
            {leaguePosition && (
              <div className="text-xs text-[var(--text-2)]">
                Position #{leaguePosition}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="space-y-3 mb-4">
        {/* Attack */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Sword size={14} className="text-[var(--text-3)]" />
              <span className="text-xs text-[var(--text-2)]">
                Attack
              </span>
            </div>
            <span 
              className="text-sm font-bold"
              style={{ color: getStatColor(attack) }}
            >
              {attack}
            </span>
          </div>
          <div 
            className="w-full h-2 rounded-full overflow-hidden"
            style={{ background: "var(--surface-3)" }}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${attack}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="h-full"
              style={{ background: getStatColor(attack) }}
            />
          </div>
        </div>

        {/* Defense */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Shield size={14} className="text-[var(--text-3)]" />
              <span className="text-xs text-[var(--text-2)]">
                Defense
              </span>
            </div>
            <span 
              className="text-sm font-bold"
              style={{ color: getStatColor(defense) }}
            >
              {defense}
            </span>
          </div>
          <div 
            className="w-full h-2 rounded-full overflow-hidden"
            style={{ background: "var(--surface-3)" }}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${defense}%` }}
              transition={{ duration: 0.8, ease: "easeOut", delay: 0.1 }}
              className="h-full"
              style={{ background: getStatColor(defense) }}
            />
          </div>
        </div>

        {/* Form */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <TrendingUp size={14} className="text-[var(--text-3)]" />
              <span className="text-xs text-[var(--text-2)]">
                Form
              </span>
            </div>
            <span 
              className="text-sm font-bold"
              style={{ color: getStatColor(form) }}
            >
              {form}
            </span>
          </div>
          <div 
            className="w-full h-2 rounded-full overflow-hidden"
            style={{ background: "var(--surface-3)" }}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${form}%` }}
              transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
              className="h-full"
              style={{ background: getStatColor(form) }}
            />
          </div>
        </div>
      </div>

      {/* Recent Results */}
      {recentResults && recentResults.length > 0 && (
        <div>
          <div className="mb-2 text-xs text-[var(--text-2)]">
            Recent Results
          </div>
          <div className="flex gap-2">
            {recentResults.map((result, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 + index * 0.1 }}
                className="flex items-center justify-center"
              >
                <FormResultBadge result={result} size="large" />
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
