"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getFixtures, getLiveMatches, getFinishedMatches, searchMatches, Match, getLeagues, League } from "@/lib/api/predictions";
import { commandSearch, CommandSearchResults } from "@/lib/api/command-search";
import { Search, ChevronDown, ArrowLeft, X, Target, Calendar, Flame, Plus, RefreshCw, Clock, Loader2 } from "lucide-react";
import { DatePicker } from "@/components/ui/DatePicker";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { MatchOddsCard } from "@/components/predictions/MatchOddsCard";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import { useAuthStore } from "@/stores/auth.store";
import Image from "next/image";
import { BrandSelect } from "@/components/ui/BrandSelect";

function formatMatchDate(kickoffAt: string): string {
  const date = new Date(kickoffAt);
  return date.toLocaleDateString("sw-TZ", { 
    day: "numeric", 
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export default function MatchesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuthStore();
  
  // Initialize state from URL params only. LocalStorage is applied after mount to avoid
  // hydration mismatches between server-rendered HTML and the client state.
  const [tab, setTab] = useState<"fixtures" | "live" | "finished">(
    (searchParams.get("tab") as "fixtures" | "live" | "finished") || "fixtures"
  );
  const [matches, setMatches] = useState<Match[]>([]);
  const [expandedOddsMatchId, setExpandedOddsMatchId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() =>
    searchParams.get("date") ? new Date(searchParams.get("date")!) : new Date()
  );
  const [useDateInSearch, setUseDateInSearch] = useState(searchParams.get("useDate") === "true");
  const [selectedLeague, setSelectedLeague] = useState(searchParams.get("league") || "");
  const [leagues, setLeagues] = useState<League[]>([]);
  
  // Intelligent search state
  const [searchResults, setSearchResults] = useState<CommandSearchResults | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshInFlightRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hydrationTimeout = window.setTimeout(() => {
      const savedTab = localStorage.getItem('matches_tab');
      if (!searchParams.has("tab") && savedTab && ["fixtures", "live", "finished"].includes(savedTab)) {
        setTab(savedTab as "fixtures" | "live" | "finished");
      }

      localStorage.removeItem('matches_query');

      const savedDate = localStorage.getItem('matches_date');
      if (!searchParams.has("date") && savedDate) setSelectedDate(new Date(savedDate));

      const savedUseDate = localStorage.getItem('matches_useDate');
      if (!searchParams.has("useDate") && savedUseDate) setUseDateInSearch(savedUseDate === 'true');

      const savedLeague = localStorage.getItem('matches_league');
      if (!searchParams.has("league") && savedLeague) setSelectedLeague(savedLeague);

      const savedRecentSearches = localStorage.getItem('matches_recent_searches');
      if (savedRecentSearches) {
        try {
          setRecentSearches(JSON.parse(savedRecentSearches));
        } catch (e) {
          console.error('Failed to parse recent searches', e);
        }
      }
    }, 0);

    return () => window.clearTimeout(hydrationTimeout);
  }, [searchParams]);

  // Intelligent search handler
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const clearSearchStateTimeout = window.setTimeout(() => {
      setSearchResults(null);
      setSearchError(null);
      setSearchLoading(false);
    }, 0);
    if (query.trim().length < 2) {
      return () => window.clearTimeout(clearSearchStateTimeout);
    }

    let active = true;
    debounceRef.current = setTimeout(() => {
      setSearchLoading(true);
      commandSearch(query.trim())
        .then((data) => {
          if (active) setSearchResults(data);
        })
        .catch((searchError) => {
          if (!active) return;
          console.error("Failed to search matches:", searchError);
          setSearchError(searchError instanceof Error ? searchError.message : "Imeshindikana kutafuta mechi.");
        })
        .finally(() => {
          if (active) setSearchLoading(false);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(clearSearchStateTimeout);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  // Handle search result clicks
  const handleSearchResultClick = (type: 'match' | 'team' | 'league', id: number, code?: string) => {
    setIsSearchFocused(false);
    // Save to recent searches
    if (query.trim().length >= 2) {
      const updatedRecentSearches = [query.trim(), ...recentSearches.filter(s => s !== query.trim())].slice(0, 5);
      setRecentSearches(updatedRecentSearches);
      localStorage.setItem('matches_recent_searches', JSON.stringify(updatedRecentSearches));
    }
    if (type === 'match') {
      router.push(`/create/${id}/overview`);
    } else if (type === 'team') {
      router.push(`/team/${id}`);
    } else if (type === 'league' && code) {
      router.push(`/league/${code}`);
    }
  };

  // Function to update URL params without page refresh
  const updateURLParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });
    const newURL = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, "", newURL);
  };

  // State setters that also update URL
  const updateTab = (newTab: typeof tab) => {
    setTab(newTab);
    updateURLParams({ tab: newTab });
  };

  const updateQuery = (newQuery: string) => {
    setQuery(newQuery);
    updateURLParams({ q: newQuery || null });
  };

  const updateSelectedDate = (newDate: Date) => {
    setSelectedDate(newDate);
    updateURLParams({ date: format(newDate, 'yyyy-MM-dd') });
    if (typeof window !== 'undefined') {
      localStorage.setItem('matches_date', newDate.toISOString());
    }
  };

  const updateSelectedLeague = (newLeague: string) => {
    setSelectedLeague(newLeague);
    updateURLParams({ league: newLeague || null });
  };

  const updateUseDateInSearch = (enabled: boolean) => {
    setUseDateInSearch(enabled);
    updateURLParams({ useDate: enabled ? "true" : null });
  };

  const leagueOptions = [
    { value: "", label: "All Leagues" },
    ...leagues.map((league) => ({ value: league.code, label: league.name })),
  ];

  const handleRefresh = async () => {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setLoading(true);
    setError(null);
    try {
      if (query.trim().length >= 2) {
        const dateStr = useDateInSearch ? format(selectedDate, 'yyyy-MM-dd') : undefined;
        const data = await searchMatches(query.trim(), dateStr, selectedLeague || undefined, tab);
        setMatches(data.results);
      } else if (tab === "fixtures") {
        const dateStr = format(selectedDate, 'yyyy-MM-dd');
        const data = await getFixtures(dateStr, undefined, 0, 100, selectedLeague || undefined);
        setMatches(data);
      } else if (tab === "live") {
        const data = await getLiveMatches();
        const filtered = selectedLeague ? data.filter(m => m.league.code === selectedLeague) : data;
        setMatches(filtered);
      } else {
        const dateStr = format(selectedDate, 'yyyy-MM-dd');
        const data = await getFinishedMatches(20, 0, selectedLeague || undefined, undefined, dateStr);
        setMatches(data.results);
        setHasMore(data.results.length > 0 && data.count > data.results.length);
      }
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Imeshindikana kupakia mechi.");
    } finally {
      setLoading(false);
      refreshInFlightRef.current = false;
    }
  };

  useEffect(() => {
    getLeagues().then(setLeagues);
  }, []);

  useEffect(() => {
    if (expandedOddsMatchId !== null && !matches.some((match) => match.id === expandedOddsMatchId)) {
      setExpandedOddsMatchId(null);
    }
  }, [expandedOddsMatchId, matches]);

  // Save preferences to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('matches_tab', tab);
    }
  }, [tab]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('matches_useDate', useDateInSearch.toString());
    }
  }, [useDateInSearch]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('matches_league', selectedLeague);
    }
  }, [selectedLeague]);

  useEffect(() => {
    let cancelled = false;

    const loadMatches = async () => {
      setLoading(true);
      setError(null);
      setOffset(0);
      setHasMore(false);
      try {
        if (query.trim().length >= 2) {
          const dateStr = useDateInSearch ? format(selectedDate, 'yyyy-MM-dd') : undefined;
          const data = await searchMatches(query.trim(), dateStr, selectedLeague || undefined, tab);
          if (!cancelled) setMatches(data.results);
          return;
        }

        if (tab === "fixtures") {
          const dateStr = format(selectedDate, 'yyyy-MM-dd');
          const data = await getFixtures(dateStr, undefined, 0, 100, selectedLeague || undefined);
          if (!cancelled) setMatches(data);
        } else if (tab === "live") {
          const data = await getLiveMatches();
          if (!cancelled) setMatches(selectedLeague ? data.filter(m => m.league.code === selectedLeague) : data);
        } else {
          const dateStr = format(selectedDate, 'yyyy-MM-dd');
          const data = await getFinishedMatches(20, 0, selectedLeague || undefined, undefined, dateStr);
          if (!cancelled) {
            setMatches(data.results);
            setHasMore(data.results.length > 0 && data.count > data.results.length);
          }
        }
      } catch (loadError) {
        if (!cancelled) {
          setMatches([]);
          setError(loadError instanceof Error ? loadError.message : "Imeshindikana kupakia mechi.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadMatches();
    return () => { cancelled = true; };
  }, [tab, selectedDate, selectedLeague, query, useDateInSearch]);

  // Poll matches for all tabs
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    const pollMatches = async () => {
      if (query.trim().length >= 2 || refreshInFlightRef.current) return;
      refreshInFlightRef.current = true;
      try {
        if (tab === "fixtures") {
          const dateStr = format(selectedDate, 'yyyy-MM-dd');
          const data = await getFixtures(dateStr, undefined, 0, 100, selectedLeague || undefined);
          setMatches(data);
        } else if (tab === "live") {
          const data = await getLiveMatches();
          const filtered = selectedLeague ? data.filter(m => m.league.code === selectedLeague) : data;
          setMatches(filtered);
        }
      } catch {
        // Keep the current matches visible when a background poll fails.
      } finally {
        refreshInFlightRef.current = false;
      }
    };

    // Only poll for fixtures and live - finished matches don't need polling
    if (tab === "fixtures" || tab === "live") {
      interval = setInterval(() => { void pollMatches(); }, 30000); // Poll every 30 seconds
    }

    // Pause polling when page loses focus
    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (interval) {
          clearInterval(interval);
          interval = null;
        }
      } else {
        if (!interval && (tab === "fixtures" || tab === "live")) {
          interval = setInterval(() => { void pollMatches(); }, 30000);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (interval) clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [tab, selectedDate, selectedLeague, query]);

  async function loadMoreFinished() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const newOffset = offset + 20;
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const data = await getFinishedMatches(20, newOffset, selectedLeague || undefined, undefined, dateStr);
      setMatches((prev) => [...prev, ...data.results]);
      setOffset(newOffset);
      setHasMore(newOffset + data.results.length < data.count);
    } catch (loadMoreError) {
      setError(loadMoreError instanceof Error ? loadMoreError.message : "Imeshindikana kupakia mechi zaidi.");
    } finally {
      setLoadingMore(false);
    }
  }

  function handleSearch(q: string) {
    updateQuery(q);
  }

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="matches-page">
        <header className="matches-header">
          <div className="matches-title-row">
            <button type="button" onClick={() => router.back()} aria-label="Rudi nyuma" className="matches-back-button">
              <ArrowLeft size={20} />
            </button>
            <div>
              <p className="matches-kicker text-[11px] font-bold uppercase tracking-[0.18em]">Bashiri · Football</p>
              <h1 className="matches-page-title">Matches</h1>
            </div>
          </div>

          <div className="matches-search">
            <Search size={17} className="matches-search-icon" />
            <input
              ref={searchInputRef}
              className="bg-transparent outline-none text-sm"
              aria-label="Tafuta timu, ligi, au mechi"
              placeholder="Tafuta timu, ligi, au mechi..."
              value={query}
              onChange={(event) => handleSearch(event.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
            />
            {query && (
              <button
                type="button"
                className="matches-search-clear"
                  onClick={() => { updateQuery(""); setSearchResults(null); setSearchError(null); }}
                aria-label="Futa utafutaji"
              >
                <X size={16} />
              </button>
            )}

            <AnimatePresence>
              {isSearchFocused && (
                <motion.div
                  className="matches-search-dropdown absolute left-0 right-0 top-full z-50 mt-2"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  {query.length < 2 && recentSearches.length > 0 && (
                    <div className="matches-search-section px-2 py-2">
                      <div className="mb-2 flex items-center justify-between px-2">
                        <p className="matches-search-label text-[10px] font-bold uppercase tracking-widest">Recent Searches</p>
                        <button
                          type="button"
                          onClick={() => {
                            setRecentSearches([]);
                            localStorage.removeItem("matches_recent_searches");
                          }}
                          className="min-h-10 rounded-full px-3 text-[10px] font-semibold text-[var(--brand-orange-strong)] hover:bg-[var(--surface-2)]"
                        >
                          Clear
                        </button>
                      </div>
                      {recentSearches.map((search) => (
                        <button
                          key={search}
                          type="button"
                          onClick={() => {
                            updateQuery(search);
                            setIsSearchFocused(false);
                          }}
                          className="matches-search-result flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors"
                        >
                          <Clock size={14} className="matches-muted-icon" />
                          <span className="text-sm">{search}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {query.length >= 2 && (
                    <>
                      {searchLoading && <p className="py-4 text-center text-xs text-[var(--text-3)]">Inatafuta...</p>}
                      {!searchLoading && searchError && (
                        <p role="alert" className="py-4 text-center text-xs text-[var(--status-danger)]">
                          Imeshindikana kutafuta mechi: {searchError}
                        </p>
                      )}
                      {!searchLoading && !searchError && searchResults && (
                        <>
                          {searchResults.teams.length > 0 && (
                            <div className="matches-search-section px-2 py-2">
                              <p className="matches-search-label mb-1 px-2 text-[10px] font-bold uppercase tracking-widest">Timu</p>
                              {searchResults.teams.map((team) => (
                                <button
                                  key={team.id}
                                  type="button"
                                  onClick={() => handleSearchResultClick("team", team.id)}
                                  className="matches-search-result flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors"
                                >
                                  <div className="matches-logo-fallback flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full">
                                    {team.crest_url ? (
                                      <Image
                                        src={team.crest_url}
                                        alt={team.name}
                                        width={40}
                                        height={40}
                                        className="h-full w-full object-contain p-1"
                                        onError={(event) => {
                                          event.currentTarget.style.display = "none";
                                          event.currentTarget.nextElementSibling?.classList.remove("hidden");
                                        }}
                                      />
                                    ) : null}
                                    <Target size={16} className={team.crest_url ? "hidden" : ""} />
                                  </div>
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-medium text-[var(--text-1)]">{team.name}</span>
                                    <span className="block truncate text-xs text-[var(--text-3)]">{team.league?.name || ""}</span>
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}

                          {searchResults.leagues.length > 0 && (
                            <div className="matches-search-section px-2 py-2">
                              <p className="matches-search-label mb-1 px-2 text-[10px] font-bold uppercase tracking-widest">Ligi</p>
                              {searchResults.leagues.map((league) => (
                                <button
                                  key={league.id}
                                  type="button"
                                  onClick={() => handleSearchResultClick("league", league.id, league.code)}
                                  className="matches-search-result flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors"
                                >
                                  <div className="matches-logo-fallback flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full">
                                    {league.logo_url ? (
                                      <Image
                                        src={league.logo_url}
                                        alt={league.name}
                                        width={40}
                                        height={40}
                                        className="h-full w-full object-contain p-1"
                                        onError={(event) => {
                                          event.currentTarget.style.display = "none";
                                          event.currentTarget.nextElementSibling?.classList.remove("hidden");
                                        }}
                                      />
                                    ) : null}
                                    <Target size={16} className={league.logo_url ? "hidden" : ""} />
                                  </div>
                                  <span className="truncate text-sm font-medium text-[var(--text-1)]">{league.name}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {searchResults.matches.length > 0 && (
                            <div className="matches-search-section px-2 py-2">
                              <p className="matches-search-label mb-1 px-2 text-[10px] font-bold uppercase tracking-widest">Mechi</p>
                              {searchResults.matches.map((match) => (
                                <button
                                  key={match.id}
                                  type="button"
                                  onClick={() => handleSearchResultClick("match", match.id)}
                                  className="matches-search-result flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors"
                                >
                                  <div className="flex shrink-0 items-center gap-2">
                                    <div className="matches-logo-fallback flex h-8 w-8 items-center justify-center overflow-hidden rounded-full">
                                      {match.home_team.crest_url ? (
                                        <Image
                                          src={match.home_team.crest_url}
                                          alt={match.home_team.name}
                                          width={32}
                                          height={32}
                                          className="h-full w-full object-contain p-1"
                                          onError={(event) => {
                                            event.currentTarget.style.display = "none";
                                            event.currentTarget.nextElementSibling?.classList.remove("hidden");
                                          }}
                                        />
                                      ) : null}
                                      <Target size={12} className={match.home_team.crest_url ? "hidden" : ""} />
                                    </div>
                                    <span className="text-xs text-[var(--text-3)]">vs</span>
                                    <div className="matches-logo-fallback flex h-8 w-8 items-center justify-center overflow-hidden rounded-full">
                                      {match.away_team.crest_url ? (
                                        <Image
                                          src={match.away_team.crest_url}
                                          alt={match.away_team.name}
                                          width={32}
                                          height={32}
                                          className="h-full w-full object-contain p-1"
                                          onError={(event) => {
                                            event.currentTarget.style.display = "none";
                                            event.currentTarget.nextElementSibling?.classList.remove("hidden");
                                          }}
                                        />
                                      ) : null}
                                      <Target size={12} className={match.away_team.crest_url ? "hidden" : ""} />
                                    </div>
                                  </div>
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-medium text-[var(--text-1)]">
                                      {match.home_team.name} vs {match.away_team.name}
                                    </span>
                                    <span className="block truncate text-xs text-[var(--text-3)]">
                                      {match.league.name} · {formatMatchDate(match.kickoff_at)}
                                      {match.status === "LIVE" ? " · LIVE" : match.status === "FINISHED" ? " · FT" : " · Inakuja"}
                                    </span>
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}

                          {searchResults.matches.length === 0 && searchResults.teams.length === 0 && searchResults.leagues.length === 0 && (
                            <p className="py-4 text-center text-xs text-[var(--text-3)]">Hakuna matokeo.</p>
                          )}
                        </>
                      )}
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {query.trim().length >= 2 && tab !== "live" && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={useDateInSearch}
                onClick={() => updateUseDateInSearch(!useDateInSearch)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition ${useDateInSearch ? "border-[var(--brand-orange)] bg-[var(--brand-orange-soft)] text-[var(--text-1)]" : "border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)] hover:border-[var(--border-gold)]"}`}
              >
                <Calendar size={14} />
                {useDateInSearch ? `Tarehe: ${format(selectedDate, "d MMM yyyy")}` : "Tarehe zote"}
              </button>
              <span className="text-xs text-[var(--text-3)]">{tab === "fixtures" ? "Mechi zijazo, za karibu kwanza" : "Matokeo mapya kwanza"}</span>
            </div>
          )}

          <div className="matches-filters">
            {(tab === "fixtures" || tab === "finished") && (
              <div className="matches-date-filter">
                <DatePicker selectedDate={selectedDate} onDateChange={updateSelectedDate} />
              </div>
            )}

            <div className="matches-league-filter">
              <BrandSelect
                label="Chagua ligi"
                value={selectedLeague}
                options={leagueOptions}
                onChange={updateSelectedLeague}
              />
            </div>
          </div>

          <div className="matches-tabs" role="tablist" aria-label="Aina ya mechi">
            {(["fixtures", "live", "finished"] as const).map((currentTab) => (
              <button
                key={currentTab}
                type="button"
                onClick={() => updateTab(currentTab)}
                role="tab"
                aria-selected={tab === currentTab}
                className="matches-tab px-4 text-sm"
              >
                {currentTab === "fixtures" ? "Fixtures" : currentTab === "live" ? "Live" : "Finished"}
              </button>
            ))}
          </div>
        </header>

        <main className="matches-content">
          <div className="matches-grid">
            {loading ? (
              <div className="matches-loading-state">
                <Loader2 size={30} className="animate-spin" aria-hidden="true" />
                <p className="text-sm font-semibold">Inapakia mechi...</p>
              </div>
            ) : error ? (
              <div className="matches-error-state">
                <p className="text-sm font-semibold">{error}</p>
                <button type="button" onClick={handleRefresh} className="flex items-center gap-2">
                  <RefreshCw size={16} /> Jaribu tena
                </button>
              </div>
            ) : matches.length === 0 ? (
              <div className="matches-empty-state">
                <Calendar size={24} className="mx-auto text-[var(--brand-orange-strong)]" aria-hidden="true" />
                <strong className="mt-3 text-sm">
                  {query.trim().length >= 2
                    ? tab === "fixtures"
                      ? "Hakuna mechi zijazo zinazolingana na utafutaji huu."
                      : tab === "live"
                        ? "Hakuna mechi live zinazolingana na utafutaji huu."
                        : "Hakuna matokeo ya mechi yanayolingana na utafutaji huu."
                    : tab === "live"
                      ? "Hakuna mechi zinazoendelea sasa."
                      : tab === "finished"
                        ? "Hakuna mechi zilizomalizika kwa tarehe hii."
                        : "Hakuna mechi zilizopangwa kwa tarehe hii."}
                </strong>
                <p className="text-xs">Badilisha tarehe, ligi, au utafute timu nyingine.</p>
              </div>
            ) : (
              matches.map((match, index) => (
                <motion.article
                  key={match.id}
                  className="matches-card"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.04, 0.24) }}
                >
                  <button
                    type="button"
                    onClick={() => router.push(`/create/${match.id}/overview`)}
                    className="matches-card-main"
                    aria-label={`Fungua mechi ya ${match.home_team.name} dhidi ya ${match.away_team.name}`}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <Flame size={14} className="shrink-0 text-[var(--brand-orange-strong)]" />
                        <span className="matches-card-meta truncate text-[11px] font-bold uppercase tracking-[0.14em]">
                          {match.league.name}
                        </span>
                      </div>
                      <div className="matches-card-meta flex items-center gap-1.5 text-xs font-semibold">
                        <Calendar size={13} className="shrink-0" />
                        <span>{formatMatchDate(match.kickoff_at)}</span>
                      </div>
                    </div>

                    <div className="mb-3 flex items-center gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <div className="matches-team-crest flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full sm:h-10 sm:w-10">
                          {match.home_team.crest_url ? (
                            <Image
                              src={match.home_team.crest_url}
                              alt={match.home_team.name}
                              width={40}
                              height={40}
                              className="h-full w-full object-contain p-1"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                                event.currentTarget.nextElementSibling?.classList.remove("hidden");
                              }}
                            />
                          ) : null}
                          <Target size={16} className={`text-[var(--brand-orange-strong)] ${match.home_team.crest_url ? "hidden" : ""}`} />
                        </div>
                        <span className="matches-card-team min-w-0 truncate text-sm font-bold">{match.home_team.name}</span>
                      </div>

                      <div className="matches-score-box shrink-0 rounded-xl px-2.5 py-1.5 text-center">
                        {match.status === "LIVE" ? (
                          <span className="text-sm font-black text-[var(--status-success)]">{match.home_score}-{match.away_score}</span>
                        ) : match.status === "FINISHED" ? (
                          <span className="text-sm font-black">{match.home_score}-{match.away_score}</span>
                        ) : (
                          <span className="text-[11px] font-bold tracking-wider">VS</span>
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                        <span className="matches-card-team min-w-0 truncate text-right text-sm font-bold">{match.away_team.name}</span>
                        <div className="matches-team-crest flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full sm:h-10 sm:w-10">
                          {match.away_team.crest_url ? (
                            <Image
                              src={match.away_team.crest_url}
                              alt={match.away_team.name}
                              width={40}
                              height={40}
                              className="h-full w-full object-contain p-1"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                                event.currentTarget.nextElementSibling?.classList.remove("hidden");
                              }}
                            />
                          ) : null}
                          <Target size={16} className={`text-[var(--brand-orange-strong)] ${match.away_team.crest_url ? "hidden" : ""}`} />
                        </div>
                      </div>
                    </div>

                    <div className="matches-card-detail mb-3 flex flex-wrap items-center gap-2 text-xs">
                      {match.matchday && <span className="matches-card-tag rounded-full px-2.5 py-1">Matchday {match.matchday}</span>}
                      {match.status === "LIVE" && <span className="matches-live-tag rounded-full px-2.5 py-1 font-bold">LIVE</span>}
                      {match.status === "FINISHED" && <span className="matches-card-tag rounded-full px-2.5 py-1 font-bold">FT</span>}
                      {match.stage_display && <span className="matches-stage-tag rounded-full px-2.5 py-1">{match.stage_display}</span>}
                      {match.group_name && <span className="matches-card-tag rounded-full px-2.5 py-1">{match.group_name}</span>}
                    </div>
                  </button>

                  <div className="matches-card-actions">
                    <MatchOddsCard
                      matchId={match.id}
                      homeTeam={match.home_team.name}
                      awayTeam={match.away_team.name}
                      matchStatus={match.status}
                      expanded={expandedOddsMatchId === match.id}
                      onExpandedChange={(open) => setExpandedOddsMatchId(open ? match.id : null)}
                      compact
                    />
                    {user && match.status === "SCHEDULED" && (
                      <button
                        type="button"
                        onClick={() => router.push(`/tips/create/${match.id}`)}
                        className="matches-tip-button"
                      >
                        <Plus size={16} />
                        Create Tip
                      </button>
                    )}
                  </div>
                </motion.article>
              ))
            )}
          </div>

          {tab === "finished" && hasMore && !loading && (
            <button
              type="button"
              onClick={loadMoreFinished}
              disabled={loadingMore}
              className="matches-load-more"
            >
              {loadingMore ? <Loader2 size={17} className="animate-spin" /> : <ChevronDown size={17} />}
              Pakia Zaidi
            </button>
          )}
        </main>
      </div>
    </PullToRefresh>
  );
}
