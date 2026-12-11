"use client";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Mic, MessageSquare, Flame, Trophy, Radio } from "lucide-react";
import { LineChart, Line, ResponsiveContainer } from "recharts";
import { PulseSummary } from "@/lib/api/pulse";
import { shouldReduceMotion, getAnimationDuration, getAnimationEasing } from "@/utils/animation";
import { useMobileTooltip } from "@/hooks/useMobileTooltip";

const MOOD_EMOJI: Record<string, string> = {
  FUNNY: "😂", FIRE: "🔥", ANGRY: "😡", RESPECT: "👏", SHOCK: "🤯", PAIN: "💔",
};

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
};

type BentoGridMode = 'hero' | 'live-intelligence' | 'community' | 'ai-insights';

export function BentoGrid({ data, mode }: { data: PulseSummary; mode?: BentoGridMode }) {
  const router = useRouter();
  const featuredMic = data.mic.featured_reactions[0] || null;
  const featuredRoom = data.rooms.live_matches[0] || null;
  const hasDerby = !!data.derby;

  // If no mode specified, render all cards (legacy behavior)
  if (!mode) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 lg:gap-8">
        <HeroCard featuredMic={featuredMic} data={data} router={router} />
        <LiveIntelligenceCard featuredRoom={featuredRoom} router={router} />
        <CommunityCard data={data} router={router} />
        {hasDerby && <DerbyCard data={data} router={router} />}
        <AIInsightsCard data={data} hasDerby={hasDerby} router={router} />
      </div>
    );
  }

  // Render specific section based on mode
  return (
    <>
      {mode === 'hero' && <HeroCard featuredMic={featuredMic} data={data} router={router} />}
      {mode === 'live-intelligence' && <LiveIntelligenceCard featuredRoom={featuredRoom} router={router} />}
      {mode === 'community' && <CommunityCard data={data} router={router} />}
      {mode === 'ai-insights' && (
        hasDerby ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 lg:gap-8">
            <DerbyCard data={data} router={router} />
            <AIInsightsCard data={data} hasDerby={hasDerby} router={router} />
          </div>
        ) : (
          <AIInsightsCard data={data} hasDerby={hasDerby} router={router} />
        )
      )}
    </>
  );
}

// LEVEL 1: Hero Card - Dominant visual weight, cinematic proportions
function HeroCard({ featuredMic, data, router }: { featuredMic: any, data: PulseSummary, router: any }) {
  return (
    <motion.button
      variants={cardVariants}
      layout
      onClick={() => router.push("/mic")}
      className="w-full rounded-3xl overflow-hidden relative text-left"
      style={{ 
        height: '240px', 
        minHeight: '220px', 
        background: "var(--surface-1)", 
        border: "1px solid var(--border-gold)",
        boxShadow: "0 0 40px rgba(212,175,55,0.08)"
      }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      {featuredMic && featuredMic.video_url ? (
        <video
          src={featuredMic.video_url}
          muted loop autoPlay playsInline
          className="absolute inset-0 w-full h-full object-cover"
          style={{ opacity: 0.65 }}
        />
      ) : (
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, rgba(212,175,55,0.12), transparent)" }} />
      )}
      <div 
        className="absolute inset-0" 
        style={{ background: "linear-gradient(180deg, transparent 20%, rgba(10,10,15,0.85) 70%, rgba(10,10,15,0.98) 100%)" }} 
      />
      <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8">
        <div className="flex items-center gap-3 mb-3">
          <Mic size={20} style={{ color: "var(--brand-highlight)" }} />
          <span className="text-xs font-semibold uppercase" style={{ color: "var(--brand-highlight)" }}>Bashiri Mic</span>
        </div>
        <p className="text-2xl font-semibold text-white mb-3 leading-snug">
          {featuredMic ? `@${featuredMic.username} ${MOOD_EMOJI[featuredMic.mood] || ""}` : "Ona Video za Mashabiki"}
        </p>
        <p className="text-sm font-normal leading-relaxed" style={{ color: "rgba(255,255,255,0.88)" }}>
          {data.mic.active_matches_count || 0} mechi zinapokea video sasa
        </p>
      </div>
    </motion.button>
  );
}

// LEVEL 2: Featured Cards - Secondary visual weight, important but never equal to Hero
function LiveIntelligenceCard({ featuredRoom, router }: { featuredRoom: any, router: any }) {
  return (
    <motion.button
      variants={cardVariants}
      layout
      onClick={() => featuredRoom ? router.push(`/match/${featuredRoom.id}/room`) : router.push("/matches")}
      className="w-full rounded-3xl p-6 text-left"
      style={{
        background: "var(--surface-1)",
        border: featuredRoom ? "1px solid var(--border-gold)" : "1px solid rgba(75,85,99,0.3)",
        minHeight: '140px',
        boxShadow: "0 4px 20px rgba(0,0,0,0.3)"
      }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
    >
      <div className="flex items-center gap-3 mb-4">
        {featuredRoom && <span className="live-dot" />}
        <Radio size={18} style={{ color: "var(--brand-gold-text)" }} />
      </div>
      <p className="text-lg font-semibold text-[var(--brand-blue-strong)] mb-3 leading-snug">Match Rooms</p>
      {featuredRoom ? (
        <p className="text-sm font-normal leading-relaxed" style={{ color: "var(--text-2)" }}>
          {featuredRoom.home_team} {featuredRoom.home_score}-{featuredRoom.away_score} {featuredRoom.away_team}
        </p>
      ) : (
        <p className="text-sm font-normal leading-relaxed" style={{ color: "var(--text-2)" }}>Hakuna live sasa</p>
      )}
    </motion.button>
  );
}

function CommunityCard({ data, router }: { data: PulseSummary, router: any }) {
  return (
    <motion.button
      variants={cardVariants}
      layout
      onClick={() => router.push("/debates")}
      className="w-full rounded-3xl p-6 text-left"
      style={{ background: "var(--surface-1)", border: "1px solid var(--status-danger-soft)", minHeight: '140px', boxShadow: "0 4px 20px rgba(0,0,0,0.3)" }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
    >
      <div className="flex items-center gap-3 mb-4">
        <MessageSquare size={18} style={{ color: "var(--status-danger)" }} />
      </div>
      <p className="text-lg font-semibold text-[var(--brand-blue-strong)] mb-3 leading-snug">Debates</p>
      {data.debates.open[0] ? (
        <p className="text-sm font-normal truncate leading-relaxed" style={{ color: "var(--text-2)" }}>{data.debates.open[0].question}</p>
      ) : (
        <p className="text-sm font-normal leading-relaxed" style={{ color: "rgba(148,163,184,0.6)" }}>Hakuna debate wazi</p>
      )}
    </motion.button>
  );
}

// LEVEL 3: Standard Cards - Balanced, clean, consistent
function DerbyCard({ data, router }: { data: PulseSummary, router: any }) {
  return (
    <motion.button
      variants={cardVariants}
      layout
      onClick={() => router.push("/derby")}
      className="rounded-3xl p-6 text-left"
      style={{ background: `color-mix(in srgb, ${data.derby!.theme_accent_color} 22%, transparent)`, border: `1px solid color-mix(in srgb, ${data.derby!.theme_accent_color} 25%, transparent)`, minHeight: '140px', boxShadow: "0 4px 20px rgba(0,0,0,0.3)" }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
    >
      <div className="flex items-center gap-3 mb-4">
        <Flame size={18} style={{ color: data.derby!.theme_accent_color }} />
      </div>
      <p className="text-lg font-semibold text-[var(--text-1)] mb-3 leading-snug">{data.derby!.derby_name}</p>
      <p className="text-sm font-normal leading-relaxed" style={{ color: "var(--text-2)" }}>
        {data.derby!.home_team} vs {data.derby!.away_team}
      </p>
    </motion.button>
  );
}

// LEVEL 4: Compact Cards - Statistics, minimal, whispers
function AIInsightsCard({ data, hasDerby, router }: { data: PulseSummary, hasDerby: boolean, router: any }) {
  const { tooltip, handleChartClick, hideTooltip } = useMobileTooltip();

  return (
    <motion.button
      variants={cardVariants}
      layout
      onClick={() => router.push("/tips")}
      className={hasDerby ? "rounded-3xl p-6 text-left" : "w-full rounded-3xl p-6 text-left"}
      style={{ background: "var(--surface-1)", border: "1px solid var(--border-gold)", minHeight: '140px', boxShadow: "var(--shadow-surface)" }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Trophy size={18} style={{ color: "var(--brand-gold-text)" }} />
          <p className="text-base font-semibold text-[var(--brand-blue-strong)] leading-snug">Tips Marketplace</p>
        </div>
        <span className="text-base font-semibold leading-snug" style={{ color: "var(--brand-gold-text)" }}>Live</span>
      </div>
      <div className="flex items-center gap-2 text-sm" style={{ color: "var(--text-2)" }}>
        <span>Discover predictions from top tipsters</span>
      </div>
    </motion.button>
  );
}
