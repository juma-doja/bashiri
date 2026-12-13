"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getFixtures, getLeagues, Match, League } from "@/lib/api/predictions";
import { getHeroSlides, HeroSlide } from "@/lib/api/hero-carousel";
import { FootballFieldLoader } from "@/components/ui/Skeleton";
import { BookButton } from "@/components/ui/BookButton";
import { GlassCard } from "@/components/ui/GlassCard";
import { Calendar, ArrowLeft, ChevronDown as LoadMoreIcon, Target, TrendingUp, Flame } from "lucide-react";
import { MatchOddsCard } from "@/components/predictions/MatchOddsCard";
import { BrandSelect } from "@/components/ui/BrandSelect";
import { motion } from "framer-motion";
import Image from "next/image";

export default function CreatePredictionStep1() {
  const router = useRouter();
  const [matches, setMatches] = useState<Match[]>([]);
  const [expandedOddsMatchId, setExpandedOddsMatchId] = useState<number | null>(null);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [heroSlide, setHeroSlide] = useState<HeroSlide | null>(null);
  const [loadedHeroImageUrl, setLoadedHeroImageUrl] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('create_active_filter');
      return saved || 'today';
    }
    return 'today';
  });
  const [selectedLeague, setSelectedLeague] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('create_selected_league');
      return saved || 'all';
    }
    return 'all';
  });
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    if (expandedOddsMatchId !== null && !matches.some((match) => match.id === expandedOddsMatchId)) {
      setExpandedOddsMatchId(null);
    }
  }, [expandedOddsMatchId, matches]);

  const filters = [
    { id: "today", label: "Leo" },
    { id: "tomorrow", label: "Kesho" },
    { id: "this_week", label: "Wiki Hii" },
    { id: "next_week", label: "Wiki Ijayo" },
    { id: "this_month", label: "Mwezi Huu" },
  ];

  const leagueOptions = [
    { value: "all", label: "Ligi Zote" },
    ...leagues.map((league) => ({ value: league.poisson_key, label: league.name })),
  ];

  const loadMatches = useCallback(async (filter: string, newOffset = 0) => {
    setLoading(true);
    if (newOffset === 0) setError(null);
    try {
      const leagueParam = selectedLeague === "all" ? undefined : selectedLeague;
      const data = await getFixtures(undefined, filter, newOffset, 50, leagueParam);
      if (newOffset === 0) {
        setMatches(data);
      } else {
        setMatches(prev => [...prev, ...data]);
      }
      setHasMore(data.length === 50);
      setOffset(newOffset);
    } catch (error) {
      console.error("Failed to load matches:", error);
      setError(error instanceof Error ? error.message : "Imeshindikana kupakia mechi.");
    } finally {
      setLoading(false);
    }
  }, [selectedLeague]);

  useEffect(() => {
    // Load leagues
    getLeagues().then(setLeagues);
    // Load matches
    const loadTimeout = window.setTimeout(() => { void loadMatches(activeFilter, 0); }, 0);
    // Load hero slide for static image
    getHeroSlides().then((data) => {
      if (data.slides && data.slides.length > 0) {
        setHeroSlide(data.slides[0]);
      }
    }).catch(() => {
      // Fallback if hero slides fail to load
    });
    return () => window.clearTimeout(loadTimeout);
  }, [activeFilter, loadMatches, retryKey]);

  useEffect(() => {
    const heroImageUrl = heroSlide?.image_url;
    if (!heroImageUrl) return;
    let active = true;
    const image = new window.Image();
    image.onload = () => {
      if (active) setLoadedHeroImageUrl(heroImageUrl);
    };
    image.onerror = () => {
      if (active) console.warn("Hero image could not be loaded.");
    };
    image.src = heroImageUrl;

    return () => {
      active = false;
      image.onload = null;
      image.onerror = null;
    };
  }, [heroSlide?.image_url]);

  // Save filter preference to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('create_active_filter', activeFilter);
    }
  }, [activeFilter]);

  // Save league preference to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('create_selected_league', selectedLeague);
    }
  }, [selectedLeague]);

  const handleLoadMore = () => {
    loadMatches(activeFilter, offset + 50);
  };

  const grouped = matches.reduce((acc: Record<string, Match[]>, m) => {
    const key = m.league.name;
    acc[key] = acc[key] || [];
    acc[key].push(m);
    return acc;
  }, {});

  // Sort leagues alphabetically
  const sortedLeagues = Object.keys(grouped).sort();

  // No client-side filtering needed - server handles it now
  const filteredLeagues = sortedLeagues;

  return (
    <div className="create-page">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 md:px-8 lg:px-12 pt-safe pt-8 pb-6 md:pb-8" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
        <div className="flex items-center gap-3 mb-3 md:mb-4">
          <button type="button" onClick={() => router.back()} aria-label="Rudi nyuma" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]">
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[var(--brand-charcoal)] tracking-tight">Chagua Mechi</h1>
        </div>
        <p className="text-sm md:text-base lg:text-lg text-[var(--text-2)] max-w-2xl">Anza prediction yako ya AI</p>
      </div>

      {/* Static Hero Image */}
      {heroSlide && loadedHeroImageUrl === heroSlide.image_url && (
        <motion.div
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="mx-auto mb-6 md:mb-8 lg:mb-10 w-[calc(100%-2rem)] max-w-7xl rounded-2xl md:rounded-3xl overflow-hidden relative h-48 md:h-56 lg:h-64 xl:h-72 border border-[var(--border-gold)]"
          style={{
            boxShadow: "var(--shadow-surface)"
          }}
        >
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(9,9,11,0.1) 0%, rgba(9,9,11,0.3) 60%, rgba(9,9,11,0.7) 100%), url(${heroSlide.image_url})`,
              backgroundSize: "cover",
              backgroundPosition: "center"
            }}
          />
          {/* Gradient overlay for better text readability */}
          <div
            className="absolute inset-0"
            style={{
              background: "linear-gradient(180deg, transparent 0%, rgba(9,9,11,0.2) 50%, rgba(9,9,11,0.5) 100%)"
            }}
          />
        </motion.div>
      )}

      {/* Date Filter Tabs */}
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 md:px-8 lg:px-12 pb-4 md:pb-6">
        {/* League Select */}
        <div className="mb-4 md:mb-6">
          <BrandSelect
            label="Chagua ligi"
            value={selectedLeague}
            options={leagueOptions}
            onChange={setSelectedLeague}
          />
        </div>
        <div className="relative">
          <div
            className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory"
            style={{
              WebkitOverflowScrolling: 'touch',
              scrollSnapType: 'x mandatory'
            }}
          >
            {filters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                aria-pressed={activeFilter === filter.id}
                className="px-4 py-2 md:px-5 md:py-2.5 rounded-lg text-sm md:text-base font-bold whitespace-nowrap transition-all snap-start shrink-0"
                style={{
                  background: activeFilter === filter.id ? "var(--brand-orange)" : "var(--surface-1)",
                  color: activeFilter === filter.id ? "var(--brand-on-primary)" : "var(--text-2)",
                  border: activeFilter === filter.id ? "1px solid var(--brand-orange)" : "1px solid var(--border-2)",
                  minWidth: 'fit-content'
                }}
              >
                <div className="flex items-center gap-2">
                  <Calendar size={14} />
                  {filter.label}
                </div>
              </button>
            ))}
          </div>
          {/* Scroll indicators */}
          <div className="absolute right-0 top-0 bottom-2 w-8 pointer-events-none" style={{ background: "linear-gradient(to right, transparent, var(--surface-0))" }} />
        </div>
        <div className="flex items-center justify-between mt-2 md:mt-3">
          <span className="text-xs md:text-sm" style={{ color: "var(--text-3)" }}>
            {matches.length} mechi
          </span>
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 md:px-8 lg:px-12 space-y-6 md:space-y-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 md:py-24">
            <FootballFieldLoader />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center min-h-[18rem] md:min-h-[24rem] text-center pt-10 md:pt-16">
            <p className="text-sm md:text-base font-semibold text-[var(--status-danger)]">{error}</p>
            <button
              type="button"
              onClick={() => setRetryKey((value) => value + 1)}
              className="mt-4 md:mt-6 min-h-11 rounded-xl px-4 md:px-6 py-2 md:py-3 text-sm md:text-base font-bold text-[var(--brand-on-primary)]"
              style={{ background: "var(--brand-orange)" }}
            >
              Jaribu tena
            </button>
          </div>
        ) : matches.length === 0 ? (
          <div className="flex min-h-[16rem] flex-col items-center justify-center py-8 text-center md:min-h-[24rem] md:py-12">
            <div className="mb-4 text-6xl md:mb-6 md:text-8xl">🏟️</div>
            <p className="mb-2 text-xl font-bold text-[var(--text-1)] md:mb-3 md:text-2xl">Hakuna Mechi</p>
            <p className="text-sm md:text-base text-[var(--text-2)] max-w-xs md:max-w-md">
              Hakuna mechi kwa {filters.find(f => f.id === activeFilter)?.label}. Jaribu filter nyingine.
            </p>
          </div>
        ) : (
          filteredLeagues.map((league) => (
            <motion.div
              key={league}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <p className="text-xs md:text-sm font-bold uppercase tracking-widest mb-3 md:mb-4 flex items-center gap-2" style={{ color: "var(--text-3)" }}>
                <Flame size={12} className="text-[var(--brand-orange-strong)]" />
                {league}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 lg:gap-5">
                {grouped[league].map((m, index) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                  >
                    <GlassCard
                      hover
                      texture
                      variant="brand"
                      className="p-4 md:p-5 lg:p-6"
                    >
                      <button
                        type="button"
                        onClick={() => router.push(`/create/${m.id}/overview`)}
                        aria-label={`Fungua mechi ya ${m.home_team.name} dhidi ya ${m.away_team.name}`}
                        className="w-full rounded-xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--brand-orange)] focus-visible:outline-offset-2"
                      >
                        {/* Match Header */}
                        <div className="flex items-center justify-between mb-3 md:mb-4">
                          <div className="flex items-center gap-2">
                            <Calendar size={12} className="text-[var(--brand-orange-strong)]" />
                            <span className="text-xs md:text-sm font-semibold text-[var(--text-2)]">
                              {new Date(m.kickoff_at).toLocaleDateString("sw-TZ", { day: "numeric", month: "short", year: "numeric" })}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <TrendingUp size={12} className="text-[var(--text-3)]" />
                            <span className="text-xs md:text-sm font-semibold text-[var(--text-2)]">
                              {new Date(m.kickoff_at).toLocaleTimeString("sw-TZ", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                        </div>

                        {/* Teams with Logos */}
                        <div className="flex items-center justify-between mb-3 md:mb-4 gap-2">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            {/* Home Team */}
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <div className="w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center overflow-hidden border border-[var(--border-1)] bg-[var(--surface-2)] flex-shrink-0">
                                {m.home_team.crest_url ? (
                                  <Image
                                    src={m.home_team.crest_url}
                                    alt={m.home_team.name}
                                    width={40}
                                    height={40}
                                    className="w-full h-full object-contain p-1"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                    }}
                                  />
                                ) : null}
                                <Target size={16} className="text-[var(--brand-orange-strong)] hidden" />
                              </div>
                              <span className="text-sm md:text-base font-bold text-[var(--text-1)] truncate">{m.home_team.name}</span>
                            </div>

                            {/* VS */}
                            <div className="px-2 py-1 md:px-3 md:py-1.5 rounded-lg bg-[var(--surface-3)] flex-shrink-0">
                              <span className="text-xs md:text-sm font-bold text-[var(--text-3)]">VS</span>
                            </div>

                            {/* Away Team */}
                            <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
                              <span className="text-sm md:text-base font-bold text-[var(--text-1)] truncate text-right">{m.away_team.name}</span>
                              <div className="w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center overflow-hidden border border-[var(--border-1)] bg-[var(--surface-2)] flex-shrink-0">
                                {m.away_team.crest_url ? (
                                  <Image
                                    src={m.away_team.crest_url}
                                    alt={m.away_team.name}
                                    width={40}
                                    height={40}
                                    className="w-full h-full object-contain p-1"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                    }}
                                  />
                                ) : null}
                                <Target size={16} className="text-[var(--brand-orange-strong)] hidden" />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Stage Badge */}
                        {m.stage_display && (
                          <div className="mb-3 md:mb-4">
                            <span className="text-xs md:text-sm rounded-full px-3 py-1 md:px-4 md:py-1.5 font-semibold" style={{ background: "var(--brand-orange-soft)", color: "var(--brand-orange-strong)", border: "1px solid var(--border-gold)" }}>
                              {m.stage_display}{m.group_name ? ` • ${m.group_name}` : ""}
                            </span>
                          </div>
                        )}
                      </button>

                      {/* Integrated Odds Card */}
                      <MatchOddsCard
                        matchId={m.id}
                        homeTeam={m.home_team.name}
                        awayTeam={m.away_team.name}
                        matchStatus={m.status}
                        expanded={expandedOddsMatchId === m.id}
                        onExpandedChange={(open) => setExpandedOddsMatchId(open ? m.id : null)}
                        compact={true}
                      />
                    </GlassCard>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Load More Button */}
      {hasMore && !error && (
        <div className="flex justify-center py-8 md:py-12">
          <BookButton onClick={handleLoadMore} icon={LoadMoreIcon} loading={loading} disabled={loading}>
            Pakia Zaidi
          </BookButton>
        </div>
      )}
    </div>
  );
}
