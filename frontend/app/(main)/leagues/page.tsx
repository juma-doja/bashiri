"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  ChevronDown,
  Copy,
  Crown,
  LoaderCircle,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  UsersRound,
} from "lucide-react";
import {
  createLeaguePick,
  createPredictionLeague,
  getLeagueMarkets,
  getPredictionLeague,
  getPredictionLeagues,
  joinPredictionLeague,
  LeaguePick,
  PredictionLeague,
  PredictionLeagueDetail,
} from "@/lib/api/gamification";
import { getFixtures, Match } from "@/lib/api/predictions";
import { MarketDefinition } from "@/lib/types/tips";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useAuthStore } from "@/stores/auth.store";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("sw-TZ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Avatar({ src, name }: { src: string; name: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} className="h-10 w-10 rounded-full border border-[var(--border-1)] object-cover" />
  ) : (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-200 to-amber-600 text-sm font-black text-black">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

function LeaguePickForm({
  inviteCode,
  picks,
  onCreated,
}: {
  inviteCode: string;
  picks: LeaguePick[];
  onCreated: () => void;
}) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [markets, setMarkets] = useState<MarketDefinition[]>([]);
  const [matchId, setMatchId] = useState("");
  const [marketKey, setMarketKey] = useState("");
  const [selectionKey, setSelectionKey] = useState("");
  const [correctScore, setCorrectScore] = useState("1-0");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      getFixtures(undefined, "this_week", 0, 100),
      getLeagueMarkets(),
    ]).then(([fixtureData, marketData]) => {
      setMatches(fixtureData.filter((match) => match.status === "SCHEDULED"));
      const availableMarkets = marketData.markets.filter((market) => market.available);
      setMarkets(availableMarkets);
      setMarketKey(availableMarkets[0]?.key || "");
      setSelectionKey(availableMarkets[0]?.selections[0]?.key || "");
    }).catch((loadError) => {
      setError(loadError instanceof Error ? loadError.message : "Mechi au markets hazikupatikana.");
    }).finally(() => setLoading(false));
  }, []);

  const selectedMarket = markets.find((market) => market.key === marketKey);
  const usedMatches = new Set(picks.map((pick) => pick.match.id));
  const availableMatches = matches.filter((match) => !usedMatches.has(match.id));

  function changeMarket(key: string) {
    setMarketKey(key);
    const market = markets.find((item) => item.key === key);
    setSelectionKey(market?.selections[0]?.key || "");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!matchId || !marketKey || !(selectionKey || (marketKey === "CORRECT_SCORE" && correctScore))) {
      setError("Chagua mechi, market na pick yako.");
      return;
    }
    setSaving(true);
    try {
      await createLeaguePick(inviteCode, {
        match: Number(matchId),
        market_key: marketKey,
        selection_key: marketKey === "CORRECT_SCORE" ? correctScore : selectionKey,
      });
      setMatchId("");
      onCreated();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Pick haikuhifadhiwa.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="flex justify-center py-8"><LoaderCircle className="animate-spin text-[var(--brand-gold-text)]" /></div>;

  return (
    <form onSubmit={submit} className="rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 sm:p-5 shadow-[var(--card-shadow)]">
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--brand-highlight)] text-[var(--brand-charcoal)]"><Target size={19} /></span>
        <div><h3 className="font-black text-[var(--brand-blue-strong)]">Weka prediction yako</h3><p className="text-xs text-[var(--text-3)]">Lazima iwe kabla ya kickoff · pick moja kwa mechi</p></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold text-[var(--text-3)]">Mechi inayokuja</span>
          <span className="relative block">
            <select value={matchId} onChange={(event) => setMatchId(event.target.value)} className="w-full appearance-none rounded-xl border border-[var(--border-1)] bg-[var(--surface-1)] px-3 py-3 pr-9 text-xs text-[var(--text-1)] outline-none focus:border-amber-300/40">
              <option value="">Chagua mechi</option>
              {availableMatches.map((match) => <option key={match.id} value={match.id}>{match.home_team.name} vs {match.away_team.name} · {match.league.name}</option>)}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute right-3 top-3.5 text-[var(--text-3)]" />
          </span>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold text-[var(--text-3)]">Market</span>
          <span className="relative block">
            <select value={marketKey} onChange={(event) => changeMarket(event.target.value)} className="w-full appearance-none rounded-xl border border-[var(--border-1)] bg-[var(--surface-1)] px-3 py-3 pr-9 text-xs text-[var(--text-1)] outline-none focus:border-amber-300/40">
              {markets.map((market) => <option key={market.key} value={market.key}>{market.label}</option>)}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute right-3 top-3.5 text-[var(--text-3)]" />
          </span>
        </label>
        {selectedMarket?.key === "CORRECT_SCORE" ? (
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-semibold text-[var(--text-3)]">Score unayotabiri (home-away)</span>
            <select value={correctScore} onChange={(event) => setCorrectScore(event.target.value)} className="w-full rounded-xl border border-[var(--border-1)] bg-[var(--surface-1)] px-3 py-3 text-xs text-[var(--text-1)] outline-none focus:border-amber-300/40">
              {Array.from({ length: 36 }, (_, index) => `${Math.floor(index / 6)}-${index % 6}`).map((score) => <option key={score} value={score}>{score}</option>)}
            </select>
          </label>
        ) : (
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-semibold text-[var(--text-3)]">Chaguo lako</span>
            <span className="relative block">
              <select value={selectionKey} onChange={(event) => setSelectionKey(event.target.value)} className="w-full appearance-none rounded-xl border border-[var(--border-1)] bg-[var(--surface-1)] px-3 py-3 pr-9 text-xs text-[var(--text-1)] outline-none focus:border-amber-300/40">
                {selectedMarket?.selections.map((selection) => <option key={selection.key} value={selection.key}>{selection.label}</option>)}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute right-3 top-3.5 text-[var(--text-3)]" />
            </span>
          </label>
        )}
      </div>
      {availableMatches.length === 0 && <p className="mt-3 text-xs text-[var(--brand-gold-text)]/70">Hakuna mechi nyingine ya wiki hii unayoweza kuchagua. Kila mshiriki ana pick moja kwa mechi.</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-[var(--status-danger-soft)] px-3 py-2 text-xs text-[var(--status-danger)]">{error}</p>}
      <button type="submit" disabled={saving || availableMatches.length === 0} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-600 px-4 text-sm font-black text-black disabled:cursor-not-allowed disabled:opacity-50">
        {saving ? <><LoaderCircle size={16} className="animate-spin" /> Inahifadhi pick…</> : <><Target size={16} /> Funga pick yako</>}
      </button>
    </form>
  );
}

export default function PredictionLeaguesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { requireAuth } = useRequireAuth();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const isAuthed = useAuthStore((state) => !!state.access);
  const [leagues, setLeagues] = useState<PredictionLeague[]>([]);
  const [selected, setSelected] = useState<PredictionLeague | null>(null);
  const [detail, setDetail] = useState<PredictionLeagueDetail | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState<7 | 30 | 90>(7);
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadLeagues = useCallback(async () => {
    const data = await getPredictionLeagues();
    return data.results;
  }, []);

  const loadDetail = useCallback(async (league: PredictionLeague) => {
    setSelected(league);
    setError("");
    try {
      const data = await getPredictionLeague(league.invite_code);
      setDetail(data);
      setSelected(data.league);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Ligi haikupatikana.");
    }
  }, []);

  const refreshLeagues = useCallback(async () => {
    setError("");
    try {
      const items = await loadLeagues();
      setLeagues(items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Ligi hazikupatikana.");
    }
  }, [loadLeagues]);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!isAuthed) return;
    let active = true;
    loadLeagues().then((items) => {
      if (!active) return;
      setLeagues(items);
      const invite = searchParams.get("join");
      const initial = items.find((item) => item.invite_code === invite);
      if (initial) return loadDetail(initial);
      if (invite) {
        return joinPredictionLeague(invite)
          .then(({ league }) => loadLeagues().then((updatedItems) => {
            setLeagues(updatedItems);
            return loadDetail(league);
          }))
          .then(() => setNotice("Umejiunga na ligi ya mwaliko!"));
      }
      if (items[0]) return loadDetail(items[0]);
      return undefined;
    }).catch((loadError) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "Ligi hazikupatikana.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [hasHydrated, isAuthed, loadDetail, loadLeagues, searchParams]);

  useEffect(() => {
    if (!selected) return;
    const timer = window.setInterval(() => {
      void loadDetail(selected);
      void refreshLeagues();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [loadDetail, refreshLeagues, selected]);

  const myPicks = useMemo(() => detail?.picks.filter((pick) => pick.user_id === user?.id) || [], [detail, user?.id]);

  async function submitCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!requireAuth("Ingia ili kuunda ligi.")) return;
    setBusy(true);
    setError("");
    try {
      const league = await createPredictionLeague({ name: name.trim(), description: description.trim(), duration_days: duration });
      const items = await loadLeagues();
      setLeagues(items);
      setCreateOpen(false);
      setName("");
      setDescription("");
      await loadDetail(league);
      setNotice("Ligi yako imetengenezwa. Share invite link uwaite marafiki!");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Ligi haikutengenezwa.");
    } finally {
      setBusy(false);
    }
  }

  async function submitJoin(event: React.FormEvent) {
    event.preventDefault();
    if (!requireAuth("Ingia ili kujiunga na ligi.")) return;
    setBusy(true);
    setError("");
    try {
      const response = await joinPredictionLeague(inviteCode.trim());
      const items = await loadLeagues();
      setLeagues(items);
      setInviteCode("");
      await loadDetail(response.league);
      setNotice(response.joined ? "Umejiunga na ligi!" : "Ulikuwa tayari ni mshiriki wa ligi hii.");
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Imeshindikana kujiunga na ligi.");
    } finally {
      setBusy(false);
    }
  }

  async function shareInvite(league: PredictionLeague) {
    const url = `${window.location.origin}/leagues?join=${league.invite_code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Jiunge na ${league.name} · Bashiri Leagues`, text: league.description || "Tushindane kwa ubashiri sahihi wa mechi.", url });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice("Invite link imenakiliwa—itume kwa group la marafiki.");
      }
    } catch (shareError) {
      if (!(shareError instanceof DOMException && shareError.name === "AbortError")) {
        setError(shareError instanceof Error ? shareError.message : "Imeshindikana kushare invite.");
      }
    }
  }

  if (!hasHydrated) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[var(--surface-0)] pb-24 text-[var(--brand-gold-text)]">
        <LoaderCircle className="animate-spin" size={28} />
      </main>
    );
  }

  if (!isAuthed) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[var(--surface-0)] px-5 pb-24 text-[var(--text-1)]">
        <div className="max-w-sm text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-[var(--brand-highlight)] text-[var(--brand-charcoal)]"><Trophy size={28} /></span>
          <h1 className="mt-5 text-2xl font-black">Ingia kuanza ligi</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-3)]">Prediction Leagues ni za wanachama. Ingia au jisajili kisha urudi kushindana na marafiki.</p>
          <button type="button" onClick={() => requireAuth("Ingia ili kuunda au kujiunga na Prediction League.", `${window.location.pathname}${window.location.search}`)} className="mt-5 min-h-11 rounded-full bg-amber-300 px-5 text-sm font-black text-black">Ingia / Jisajili</button>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[var(--surface-0)] pb-24 text-[var(--brand-gold-text)]">
        <LoaderCircle className="animate-spin" size={28} />
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[var(--surface-0)] pb-28 text-[var(--text-1)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-1)] bg-[var(--surface-1)] px-4 pb-3 pt-safe backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center gap-3 pt-3">
          <button type="button" aria-label="Rudi nyuma" onClick={() => router.back()} className="rounded-full bg-[var(--surface-1)] p-2 text-[var(--text-2)]"><ArrowLeft size={18} /></button>
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--brand-highlight)] text-[var(--brand-charcoal)]"><Trophy size={20} /></span>
          <div className="min-w-0 flex-1"><h1 className="text-lg font-black">Bashiri Leagues</h1><p className="text-[10px] uppercase tracking-[0.16em] text-[var(--text-3)]">Ujuzi wako dhidi ya marafiki</p></div>
          <button type="button" onClick={() => { setCreateOpen((open) => !open); setError(""); }} className="flex min-h-10 items-center gap-2 rounded-full bg-gradient-to-r from-amber-300 to-yellow-600 px-3.5 text-xs font-black text-black"><Plus size={16} /><span className="hidden sm:inline">Tengeneza ligi</span></button>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-7 lg:py-8">
        <aside className="space-y-4">
          <section className="rounded-3xl border border-amber-200/10 bg-gradient-to-br from-amber-300/[0.09] to-transparent p-4 sm:p-5">
            <div className="flex items-start gap-3"><Sparkles size={19} className="mt-0.5 shrink-0 text-[var(--brand-gold-text)]" /><div><h2 className="font-black">Challenge marafiki</h2><p className="mt-1 text-xs leading-relaxed text-[var(--text-2)]">Tengeneza ligi, share code, weka pick kabla ya kickoff na ushinde kwa usahihi.</p></div></div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[var(--surface-2)] p-2"><p className="text-sm font-black text-[var(--brand-gold-text)]">+3</p><p className="text-[9px] text-[var(--text-3)]">sahihi</p></div>
              <div className="rounded-xl bg-[var(--surface-2)] p-2"><p className="text-sm font-black">0</p><p className="text-[9px] text-[var(--text-3)]">isiyo sahihi</p></div>
              <div className="rounded-xl bg-[var(--surface-2)] p-2"><p className="text-sm font-black">0</p><p className="text-[9px] text-[var(--text-3)]">VOID</p></div>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-[var(--text-3)]">Pick moja kwa mechi, haiwezi kubadilishwa baada ya kutuma, na inafungwa kickoff ikifika.</p>
          </section>

          <form onSubmit={submitJoin} className="rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 shadow-[var(--card-shadow)]">
            <div className="mb-3 flex items-center gap-2"><UsersRound size={16} className="text-[var(--brand-blue-strong)]" /><h2 className="text-sm font-black">Jiunge na ligi</h2></div>
            <input value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} placeholder="Bandika invite code" className="w-full rounded-xl border border-[var(--border-1)] bg-[var(--surface-2)] px-3 py-3 text-xs text-[var(--text-1)] outline-none placeholder:text-[var(--text-3)] focus:border-amber-300/40" />
            <button disabled={busy || !inviteCode.trim()} className="mt-2 min-h-10 w-full rounded-xl border border-[var(--border-1)] text-xs font-bold text-[var(--text-1)] disabled:opacity-60">Jiunge na marafiki</button>
          </form>

          <section className="rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 shadow-[var(--card-shadow)]">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-black">Ligi zangu</h2><button type="button" aria-label="Refresh ligi" onClick={() => void refreshLeagues()} className="rounded-full p-1.5 text-[var(--text-3)] hover:bg-[var(--surface-1)]"><RefreshCw size={14} /></button></div>
            {loading ? <div className="flex justify-center py-5"><LoaderCircle className="animate-spin text-[var(--brand-gold-text)]" /></div>
              : leagues.length === 0 ? <p className="py-3 text-xs leading-relaxed text-[var(--text-3)]">Bado hujajiunga na ligi. Tengeneza ya kwanza au bandika invite code ya rafiki.</p>
                : <div className="space-y-2">{leagues.map((league) => <button key={league.id} type="button" onClick={() => void loadDetail(league)} className={`w-full rounded-2xl border p-3 text-left transition-colors ${selected?.invite_code === league.invite_code ? "border-[var(--brand-blue-strong)] bg-[var(--brand-blue-soft)]" : "border-[var(--border-2)] bg-white/70 hover:bg-white"}`}>
                  <div className="flex items-center justify-between gap-2"><span className="truncate text-xs font-bold text-[var(--text-1)]">{league.name}</span><span className="text-[10px] font-black text-[var(--brand-gold-text)]">{league.my_points} pts</span></div>
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--text-3)]"><span>{league.member_count} washiriki</span><span>·</span><span>{league.my_picks_count} picks</span></div>
                </button>)}</div>}
          </section>
        </aside>

        <section className="min-w-0 space-y-5">
          {createOpen && (
            <form onSubmit={submitCreate} className="rounded-3xl border border-amber-200/15 bg-[var(--surface-1)] p-4 sm:p-5">
              <div className="mb-4 flex items-center gap-2"><Trophy size={17} className="text-[var(--brand-gold-text)]" /><h2 className="font-black">Tengeneza ligi yako</h2></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required placeholder="Jina, mfano: EPL Office League" className="rounded-xl border border-[var(--border-1)] bg-[var(--surface-2)] px-3 py-3 text-sm text-[var(--text-1)] outline-none placeholder:text-[var(--text-3)] focus:border-amber-300/40" />
                <select value={duration} onChange={(event) => setDuration(Number(event.target.value) as 7 | 30 | 90)} className="rounded-xl border border-[var(--border-1)] bg-[var(--surface-1)] px-3 py-3 text-sm text-[var(--text-1)] outline-none"><option value={7}>Ligi ya siku 7</option><option value={30}>Ligi ya siku 30</option><option value={90}>Ligi ya siku 90</option></select>
              </div>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={280} rows={2} placeholder="Maelezo mafupi (hiari)" className="mt-3 w-full resize-none rounded-xl border border-[var(--border-1)] bg-[var(--surface-2)] px-3 py-3 text-sm text-[var(--text-1)] outline-none placeholder:text-[var(--text-3)] focus:border-amber-300/40" />
              <div className="mt-3 flex gap-2"><button disabled={busy} className="min-h-10 flex-1 rounded-xl bg-amber-300 text-xs font-black text-black disabled:opacity-50">{busy ? "Inatengeneza…" : "Tengeneza na uanze"}</button><button type="button" onClick={() => setCreateOpen(false)} className="min-h-10 rounded-xl border border-[var(--border-1)] px-4 text-xs font-bold text-[var(--text-2)]">Ghairi</button></div>
            </form>
          )}

          {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-red-300/15 bg-red-500/[0.06] px-4 py-3 text-xs text-[var(--status-danger)]"><span>{error}</span><button type="button" onClick={() => setError("")}>×</button></div>}

          {!selected || !detail ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-[var(--card-edge)] bg-[var(--surface-1)] px-6 text-center shadow-[var(--card-shadow)]">
              <span className="grid h-16 w-16 place-items-center rounded-3xl bg-[var(--brand-highlight)] text-[var(--brand-charcoal)]"><Trophy size={28} /></span>
              <h2 className="mt-5 text-xl font-black">Ligi yako, ushindani wako</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--text-3)]">Tengeneza ligi ya marafiki kisha share invite. Kila mtu anaweka pick kabla ya kickoff; backend hutumia score ya mechi na soko lilelile la uthibitishaji.</p>
              <button type="button" onClick={() => setCreateOpen(true)} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-amber-300 px-5 text-sm font-black text-black"><Plus size={17} /> Tengeneza ligi</button>
            </div>
          ) : (
            <>
              <section className="overflow-hidden rounded-[28px] border border-[var(--border-1)] bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.13),transparent_40%),#111218] p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0"><div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/15 bg-emerald-400/[0.06] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-[var(--status-success)]"><ShieldCheck size={12} /> {detail.is_open ? "Ligi inashindaniwa" : "Muda wa ligi umeisha"}</div><h2 className="text-2xl font-black sm:text-3xl">{detail.league.name}</h2><p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--text-3)]">{detail.league.description || "Ligi ya ubashiri wa marafiki."}</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--text-3)]"><span className="inline-flex items-center gap-1"><UsersRound size={12} /> {detail.league.member_count} washiriki</span><span className="inline-flex items-center gap-1"><CalendarClock size={12} /> Inaisha {formatDate(detail.league.ends_at)}</span><span>Inasimamiwa na @{detail.league.owner_name}</span></div></div>
                  <button type="button" onClick={() => void shareInvite(detail.league)} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-amber-200/20 bg-amber-200/[0.07] px-4 text-xs font-bold text-[var(--brand-gold-text)]"><Share2 size={14} /> Alika marafiki</button>
                </div>
                <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-[var(--border-1)] bg-[var(--surface-2)] p-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--text-3)]">Invite code</p><p className="mt-1 break-all font-mono text-xs text-[var(--brand-gold-text)]/80">{detail.league.invite_code}</p></div><button type="button" onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/leagues?join=${detail.league.invite_code}`).then(() => setNotice("Invite link imenakiliwa."))} className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--surface-1)] px-3 text-[11px] font-bold text-[var(--text-2)]"><Copy size={13} /> Copy link</button></div>
              </section>

              {detail.is_open && <LeaguePickForm inviteCode={detail.league.invite_code} picks={myPicks} onCreated={() => { void loadDetail(detail.league); void refreshLeagues(); setNotice("Pick imefungwa. Baada ya kickoff huwezi kuibadilisha."); }} />}

              <section className="overflow-hidden rounded-3xl border border-[var(--border-1)] bg-[var(--surface-1)]">
                <div className="flex items-center justify-between border-b border-[var(--border-1)] px-4 py-4 sm:px-5"><div><h3 className="font-black">Leaderboard</h3><p className="mt-0.5 text-[10px] text-[var(--text-3)]">3 pointi kwa sahihi · 0 kwa isiyo sahihi au VOID</p></div><Crown size={18} className="text-[var(--brand-gold-text)]" /></div>
                {detail.standings.length === 0 ? <p className="p-6 text-sm text-[var(--text-3)]">Hakuna washiriki bado.</p> : (
                  <div className="divide-y divide-[var(--border-1)]">{detail.standings.map((member, index) => <div key={member.user_id} className={`grid grid-cols-[32px_minmax(0,1fr)_58px_55px] items-center gap-2 px-3 py-3 sm:grid-cols-[40px_minmax(0,1fr)_72px_72px_75px] sm:px-5 ${member.user_id === detail.league.owner_id ? "bg-amber-200/[0.025]" : ""}`}>
                    <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-black ${index === 0 ? "bg-amber-300 text-black" : "bg-[var(--surface-1)] text-[var(--text-2)]"}`}>{index === 0 && member.picks_count > 0 ? <Crown size={14} /> : index + 1}</span>
                    <div className="flex min-w-0 items-center gap-2.5"><Avatar src={member.avatar_url} name={member.username} /><div className="min-w-0"><p className="truncate text-xs font-bold text-[var(--text-1)]">@{member.username}{member.user_id === detail.league.owner_id ? <span className="ml-1 text-[9px] text-[var(--brand-gold-text)]">HOST</span> : ""}</p><p className="text-[10px] text-[var(--text-3)]">{member.correct_count} sahihi · {member.pending_count} pending</p></div></div>
                    <div className="text-right"><p className="text-sm font-black text-[var(--brand-gold-text)]">{member.points}</p><p className="text-[9px] text-[var(--text-3)]">pointi</p></div>
                    <div className="hidden text-right sm:block"><p className="text-xs font-bold text-[var(--text-1)]">{member.accuracy === null ? "—" : `${member.accuracy}%`}</p><p className="text-[9px] text-[var(--text-3)]">usahihi</p></div>
                    <div className="text-right"><p className="text-xs font-bold text-[var(--text-1)]">{member.picks_count}</p><p className="text-[9px] text-[var(--text-3)]">picks</p></div>
                  </div>)}</div>
                )}
              </section>

              <section className="overflow-hidden rounded-3xl border border-[var(--border-1)] bg-[var(--surface-1)]">
                <div className="border-b border-[var(--border-1)] px-4 py-4 sm:px-5"><h3 className="font-black">Picks za ligi</h3><p className="mt-0.5 text-[10px] text-[var(--text-3)]">Matokeo yanathibitishwa na score ya mechi iliyomalizika.</p></div>
                {detail.picks.length === 0 ? <p className="p-6 text-sm text-[var(--text-3)]">Picks zitaonekana hapa baada ya washiriki kuweka ubashiri wao.</p> : <div className="divide-y divide-[var(--border-1)]">{detail.picks.map((pick) => <div key={pick.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                  <Avatar src={pick.avatar_url} name={pick.username} />
                  <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-[var(--text-1)]">@{pick.username} · {pick.match.home_team} vs {pick.match.away_team}</p><p className="mt-1 truncate text-[10px] text-[var(--text-3)]">{pick.market_label}: {pick.selection_label} · kickoff {formatDate(pick.match.kickoff_at)}</p></div>
                  <span className={`rounded-full px-2.5 py-1 text-[9px] font-black ${pick.status === "CORRECT" ? "bg-[var(--status-success-soft)] text-[var(--status-success)]" : pick.status === "INCORRECT" ? "bg-[var(--status-danger-soft)] text-[var(--status-danger)]" : pick.status === "VOID" ? "bg-[var(--surface-1)] text-[var(--text-3)]" : "bg-amber-300/10 text-[var(--brand-gold-text)]"}`}>{pick.status === "PENDING" ? "Inasubiri" : pick.status === "CORRECT" ? "Sahihi" : pick.status === "INCORRECT" ? "Haikupatia" : "VOID"}</span>
                  <span className="w-12 text-right text-xs font-black text-[var(--brand-gold-text)]">{pick.points} pts</span>
                </div>)}</div>}
              </section>
            </>
          )}
        </section>
      </div>

      {notice && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="fixed bottom-24 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--border-1)] bg-[var(--surface-1)] px-4 py-3 text-xs font-semibold text-[var(--text-1)] shadow-2xl" role="status"><Check size={14} className="shrink-0 text-[var(--status-success)]" /><span>{notice}</span><button type="button" onClick={() => setNotice("")}>×</button></motion.div>}
    </main>
  );
}
