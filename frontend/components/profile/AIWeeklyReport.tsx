'use client'

import { motion } from 'framer-motion'
import { Sparkles, TrendingUp, Award, Target } from 'lucide-react'
import { useState, useEffect } from 'react'
import { getAIPerformanceStats, AIPerformanceStats } from '@/lib/api/predictions'

export function AIWeeklyReport() {
  const [aiStats, setAiStats] = useState<AIPerformanceStats | null>(null)
  const [loading, setLoading] = useState(true)

  async function fetchAIStats() {
    try {
      const data = await getAIPerformanceStats()
      setAiStats(data)
    } catch (error) {
      console.error('Failed to fetch AI performance stats:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const loadTimeout = window.setTimeout(() => { void fetchAIStats() }, 0)
    return () => window.clearTimeout(loadTimeout)
  }, [])

  if (loading) {
    return (
      <div className="rounded-3xl p-5 animate-pulse" style={{
        background: "linear-gradient(135deg, rgba(212,175,55,0.08), rgba(207,175,123,0.04))",
        border: "1px solid var(--border-gold)"
      }}>
        <div className="h-4 w-24 rounded mb-3" style={{ background: "var(--brand-highlight)" }} />
        <div className="h-8 w-16 rounded mb-1" style={{ background: "var(--surface-2)" }} />
        <div className="h-3 w-32 rounded" style={{ background: "var(--surface-1)" }} />
      </div>
    )
  }

  if (!aiStats) return null

  const weekly = aiStats.weekly

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02 }}
      className="rounded-3xl p-5 transition-all duration-300 hover:shadow-lg cursor-pointer"
      style={{
        background: "linear-gradient(135deg, rgba(212,175,55,0.08), rgba(207,175,123,0.04))",
        border: "1px solid var(--border-gold)",
        boxShadow: "0 4px 24px rgba(0,0,0,0.12), 0 0 1px rgba(212,175,55,0.1)"
      }}
      onClick={() => window.location.href = '/high-confidence'}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles size={16} style={{ color: "var(--brand-gold-text)" }} />
          <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--brand-gold-text)" }}>
            AI Weekly Report
          </span>
        </div>
        {(weekly.accuracy_percentage ?? 0) >= 70 && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-full" style={{ background: "var(--status-success-soft)", border: "1px solid rgba(76,175,80,0.3)" }}>
            <Award size={10} className="text-[var(--status-success)]" />
            <span className="text-[10px] font-bold text-[var(--status-success)]">Hot</span>
          </div>
        )}
      </div>

      <div className="flex items-end gap-3 mb-2">
        <p className="text-3xl font-bold" style={{ color: "var(--text-primary)" }}>
          {weekly.accuracy_percentage ?? 0}%
        </p>
        <div className="flex items-center gap-1 pb-1">
          {(weekly.accuracy_percentage ?? 0) >= 70 ? (
            <TrendingUp size={16} className="text-[var(--status-success)]" />
          ) : (
            <Target size={16} className="text-[var(--text-3)]" />
          )}
        </div>
      </div>

      <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
        {weekly.correct_predictions}/{weekly.total_predictions} sahihi wiki hii
      </p>

      {weekly.high_confidence_accuracy && (
        <div className="mt-3 pt-3 border-t border-[var(--border-1)]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[var(--text-3)]">High Confidence</span>
            <span className="text-[10px] font-bold" style={{ color: "var(--brand-gold-text)" }}>
              {weekly.high_confidence_accuracy}%
            </span>
          </div>
        </div>
      )}
    </motion.div>
  )
}
