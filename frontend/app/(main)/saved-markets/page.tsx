"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowLeft, CalendarDays, Inbox, Plus, BookmarkCheck, Ticket, Trash2, X } from "lucide-react";
import { useTicketStore, ticketTotals, type TicketPick } from "@/stores/ticket.store";
import { useLiveFixtures, type LiveFixture } from "@/lib/live-fixtures";
import { decodeTicket } from "@/lib/ticket-share";
import { TicketActions } from "@/components/tickets/TicketActions";

const TONES = ["#F2A52F", "#15803D", "#C2410C", "#6D28D9", "#0369A1", "#B86A12"];

const short = (n: string) => n.replace(/\s+(FC|AFC|CF|SC|Calcio)$/i, "").replace(/^(FC|AFC|RC|RCD|SV)\s+/i, "");

function kickoffLabel(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("sw-TZ", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function Crest({ url, name }: { url?: string; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) {
    return <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[11px] font-black text-[var(--text-1)]">{name.charAt(0)}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="h-7 w-7 shrink-0 object-contain" loading="lazy" onError={() => setBroken(true)} />;
}

function TicketLayer({ pick, index, onRemove }: { pick: TicketPick; index: number; onRemove: () => void }) {
  const reduce = useReducedMotion();
  const tone = TONES[index % TONES.length];
  const light = tone === "#F2A52F";
  return (
    <motion.div
      layout
      initial={reduce ? false : { y: -220, opacity: 0, rotate: index % 2 ? 7 : -7 }}
      animate={{ y: 0, opacity: 1, rotate: index % 2 ? 0.6 : -0.6 }}
      exit={{ x: 160, opacity: 0, rotate: 12 }}
      transition={{ type: "spring", stiffness: 520, damping: 26, mass: 0.9 }}
      className="rounded-2xl border-2 border-[var(--brand-blue-strong)] px-4 py-3 shadow-[0_5px_0_0_rgba(28,23,18,0.9)]"
      style={{ background: tone, color: light ? "#1C1712" : "#FFFFFF" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-black">{pick.pickLabel}</p>
          <p className="truncate text-[11px] font-semibold opacity-90">{pick.matchLabel} · {pick.marketLabel}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-black/15 px-2 py-0.5 text-xs font-black tabular-nums">
            {pick.odds ? pick.odds.toFixed(2) : `${Math.round(pick.prob * 100)}%`}
          </span>
          <button type="button" onClick={onRemove} aria-label={`Ondoa ${pick.pickLabel}`} className="flex h-7 w-7 items-center justify-center rounded-full bg-black/15">
            <X size={14} />
          </button>
        </div>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] font-bold opacity-90">
        <span>{pick.source === "soko" ? "Odds za soko" : "Asilimia ya Bashiri"} · {Math.round(pick.prob * 100)}%</span>
        <span className="ml-auto max-w-full text-right">{kickoffLabel(pick.kickoff)}</span>
      </div>
    </motion.div>
  );
}

export default function TicketPage() {
  const router = useRouter();
  const picks = useTicketStore((s) => s.picks);
  const add = useTicketStore((s) => s.add);
  const remove = useTicketStore((s) => s.remove);
  const removeMatch = useTicketStore((s) => s.removeMatch);
  const clear = useTicketStore((s) => s.clear);
  const pruneExpired = useTicketStore((s) => s.pruneExpired);
  const fixtures = useLiveFixtures(30);
  const [hydrated, setHydrated] = useState(false);
  const ticketRef = useRef<HTMLElement>(null);
  const [incoming, setIncoming] = useState<{ picks: TicketPick[]; marketKeys: string[] } | null>(null);
  const [incomingError, setIncomingError] = useState(false);
  const ticketVisible = useInView(ticketRef, { amount: 0.2 });

  // A shared ticket arrives as ?t=<code>
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("t");
    if (!code) return;
    const decoded = decodeTicket(code);
    const t = window.setTimeout(() => {
      if (decoded) setIncoming(decoded);
      else setIncomingError(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const acceptIncoming = () => {
    if (!incoming) return;
    clear();
    incoming.picks.forEach((p, i) => {
      const { id: _id, addedAt: _addedAt, ...rest } = p;
      void _id; void _addedAt;
      add(rest, incoming.marketKeys[i]);
    });
    pruneExpired();
    setIncoming(null);
    window.history.replaceState(null, "", "/saved-markets");
  };

  const dismissIncoming = () => {
    setIncoming(null);
    setIncomingError(false);
    window.history.replaceState(null, "", "/saved-markets");
  };

  useEffect(() => {
    pruneExpired();
    // Ticket lives in localStorage: render it only after mount to avoid a hydration mismatch.
    const t = window.setTimeout(() => setHydrated(true), 0);
    return () => window.clearTimeout(t);
  }, [pruneExpired]);

  const totals = useMemo(() => ticketTotals(picks), [picks]);
  const liveFixtures = (fixtures ?? []).filter((f) => !f.demo);

  const toggleFixturePick = (f: LiveFixture, idx: 0 | 1 | 2) => {
    const key = ["HOME", "DRAW", "AWAY"][idx];
    const existing = picks.find((p) => p.matchId === f.id);
    if (existing && existing.id === `${f.id}:1X2_${key}`) {
      removeMatch(f.id);
      return;
    }
    const pickLabel = idx === 0 ? `${short(f.home.name)} kushinda` : idx === 1 ? "Sare" : `${short(f.away.name)} kushinda`;
    add(
      {
        matchId: f.id,
        matchLabel: `${short(f.home.name)} vs ${short(f.away.name)}`,
        marketLabel: "Matokeo (1X2)",
        pickLabel,
        prob: f.fair[idx],
        odds: f.odds[idx],
        source: "soko",
        kickoff: f.kickoff || null,
      },
      `1X2_${key}`,
    );
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl overflow-x-clip px-3 pb-[calc(11rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pb-28 sm:pt-6">
      <header className="mb-6 flex items-center gap-3">
        <button type="button" onClick={() => router.back()} aria-label="Rudi nyuma" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)]">
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--brand-gold-text)]">Bashiri</p>
          <h1 className="text-2xl font-black tracking-tight text-[var(--brand-blue-strong)] sm:text-3xl">Tiketi yako</h1>
        </div>
      </header>

      {incoming && (
        <div className="mb-6 rounded-[24px] border-2 border-[var(--brand-blue-strong)] bg-[var(--brand-highlight)] p-4 shadow-[0_6px_0_0_#1C1712]">
          <p className="flex items-center gap-2 text-base font-black text-[#1C1712]"><Inbox size={18} /> Umetumiwa tiketi ya Bashiri</p>
          <ul className="mt-3 space-y-1.5">
            {incoming.picks.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#FFFAF1] px-3 py-2 text-sm">
                <span className="min-w-0 truncate"><b className="text-[#1C1712]">{p.pickLabel}</b> <span className="text-[var(--text-2)]">· {p.matchLabel}</span></span>
                <span className="shrink-0 font-black tabular-nums text-[#1C1712]">{p.odds ? p.odds.toFixed(2) : `${Math.round(p.prob * 100)}%`}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-col gap-2 min-[380px]:flex-row">
            <button type="button" onClick={acceptIncoming} className="flex min-h-11 flex-1 items-center justify-center rounded-2xl bg-[#1C1712] text-sm font-black text-[#FFF8EC]">Tumia tiketi hii</button>
            <button type="button" onClick={dismissIncoming} className="flex min-h-11 items-center justify-center rounded-2xl border-2 border-[#1C1712] px-4 text-sm font-black text-[#1C1712]">Hapana</button>
          </div>
          {picks.length > 0 && <p className="mt-2 text-[11px] font-semibold text-[#1C1712]/80">Ukiitumia, itachukua nafasi ya tiketi yako ya sasa. Mechi zilizokwisha anza zitaondolewa.</p>}
        </div>
      )}
      {incomingError && (
        <div className="mb-6 flex items-start justify-between gap-3 rounded-2xl bg-[var(--status-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--status-danger)]">
          <span>Link ya tiketi uliyofungua haisomeki. Muombe aliyekutumia akutumie tena.</span>
          <button type="button" onClick={dismissIncoming} aria-label="Funga"><X size={16} /></button>
        </div>
      )}

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Ticket */}
        <section ref={ticketRef} aria-label="Tiketi" className="bashiri-print-ticket min-w-0 lg:sticky lg:top-6 lg:self-start">
          <div className="min-w-0 overflow-hidden rounded-[28px] border-2 border-[var(--brand-blue-strong)] bg-[var(--surface-1)] p-3 shadow-[0_8px_0_0_#1C1712] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex min-w-0 items-center gap-2 text-base font-black text-[var(--brand-blue-strong)]"><Ticket size={18} className="shrink-0" /> <span className="truncate">Tiketi ya Bashiri</span></p>
              {picks.length > 0 && (
                <button type="button" onClick={clear} className="ml-auto flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold text-[var(--text-1)]">
                  <Trash2 size={13} /> Futa zote
                </button>
              )}
            </div>

            <div className="mt-4 flex min-h-[180px] min-w-0 flex-col-reverse gap-2 overflow-x-clip sm:min-h-[220px]">
              <AnimatePresence>
                {hydrated && picks.length === 0 && (
                  <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-2)] p-4 text-center sm:p-6">
                    <Plus className="mb-2 text-[var(--brand-gold-text)]" />
                    <p className="text-sm font-bold text-[var(--text-1)]">Tiketi yako bado tupu</p>
                    <p className="mt-1 text-xs leading-5 text-[var(--text-2)]">Chagua 1, X au 2 kwenye mechi za chini, au bofya “Ongeza kwenye tiketi” ndani ya prediction ya mechi yoyote.</p>
                  </motion.div>
                )}
                {picks.map((p, i) => (
                  <TicketLayer key={p.id} pick={p} index={i} onRemove={() => remove(p.id)} />
                ))}
              </AnimatePresence>
            </div>

            <div className="-mx-3 mt-5 h-[14px] sm:-mx-5" style={{ background: "radial-gradient(circle at 10px 0, transparent 7px, var(--surface-1) 7.5px) 0 0 / 20px 14px repeat-x" }} />
            <div className="-mx-3 -mb-3 min-w-0 rounded-b-[26px] bg-[var(--brand-blue-strong)] px-3 pb-5 pt-3 text-[#FFF8EC] sm:-mx-5 sm:-mb-5 sm:px-5">
              <div className="grid min-w-0 grid-cols-3 gap-1 text-center sm:gap-2">
                <div className="min-w-0">
                  <p className="break-words text-[9px] font-black uppercase tracking-[0.08em] text-[var(--brand-highlight)] sm:text-[10px] sm:tracking-[0.14em]">Machaguo</p>
                  <p className="mt-1 text-xl font-black tabular-nums sm:text-2xl">{totals.count}</p>
                </div>
                <div className="min-w-0">
                  <p className="break-words text-[9px] font-black uppercase tracking-[0.08em] text-[var(--brand-highlight)] sm:text-[10px] sm:tracking-[0.14em]">Odds jumla</p>
                  <p className="mt-1 text-xl font-black tabular-nums sm:text-2xl">{totals.odds ? totals.odds.toFixed(2) : "—"}</p>
                </div>
                <div className="min-w-0">
                  <p className="break-words text-[9px] font-black uppercase tracking-[0.08em] text-[var(--brand-highlight)] sm:text-[10px] sm:tracking-[0.14em]">Nafasi halisi</p>
                  <p className="mt-1 text-xl font-black tabular-nums sm:text-2xl">{totals.count ? `${(totals.prob * 100).toFixed(1)}%` : "0%"}</p>
                </div>
              </div>
              <p className="mt-3 text-center text-[11px] leading-4 text-[#FFF8EC]/75">
                Nafasi halisi = uwezekano wa machaguo yote kutimia pamoja.
                {totals.count > 0 && !totals.odds ? " Odds jumla zinaonekana pale machaguo yote yanapokuwa na odds za soko." : ""}
              </p>
            </div>
          </div>
          {hydrated && <TicketActions picks={picks} />}
        </section>

        {/* Board */}
        <section aria-label="Mechi zijazo" className="min-w-0">
          <div className="mb-3 flex flex-col items-stretch gap-3 min-[420px]:flex-row min-[420px]:items-end min-[420px]:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-black text-[var(--brand-blue-strong)]">Ongeza kutoka mechi zijazo</h2>
              <p className="text-xs text-[var(--text-2)]">Odds halisi za soko · asilimia = nafasi ya kweli ya kila matokeo</p>
            </div>
            <button type="button" onClick={() => router.push("/matches")} className="flex min-h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] px-3 py-2 text-xs font-bold text-[var(--text-1)] min-[420px]:self-auto">
              <CalendarDays size={14} /> Mechi zote
            </button>
          </div>

          <div className="space-y-3">
            {!fixtures && Array.from({ length: 5 }).map((_, k) => (
              <div key={k} className="h-[92px] animate-pulse rounded-3xl border border-[var(--border-1)] bg-[var(--surface-1)]" />
            ))}
            {fixtures && liveFixtures.length === 0 && (
              <div className="flex items-start gap-3 rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 text-sm text-[var(--text-2)] shadow-[var(--card-shadow)]">
                <BookmarkCheck size={18} className="mt-0.5 shrink-0 text-[var(--brand-gold-text)]" />
                <span>Odds za soko za mechi zijazo bado hazijatoka. Fungua prediction ya mechi yoyote na ubofye <b className="text-[var(--text-1)]">Ongeza kwenye tiketi</b> kutumia asilimia za Bashiri.</span>
              </div>
            )}
            {liveFixtures.map((f) => {
              const chosen = picks.find((p) => p.matchId === f.id);
              return (
                <div key={f.id} className="min-w-0 rounded-3xl border-2 border-[var(--brand-blue-strong)] bg-[var(--surface-1)] p-3 shadow-[0_6px_0_0_#1C1712] sm:p-4">
                  <div className="mb-2 flex min-w-0 items-start justify-between gap-2 text-[10px] font-bold uppercase leading-4 tracking-[0.08em] text-[var(--text-2)] sm:text-[11px] sm:tracking-[0.1em]">
                    <span className="min-w-0 truncate">{f.league}</span>
                    <span className="max-w-[58%] shrink text-right">{kickoffLabel(f.kickoff)}</span>
                  </div>
                  <div className="flex flex-col gap-3 sm:grid sm:grid-cols-[1fr_auto] sm:items-center sm:gap-3">
                    <button type="button" onClick={() => router.push(`/create/${f.id}/predict`)} className="min-w-0 space-y-1 text-left">
                      <span className="flex min-w-0 items-center gap-2"><Crest url={f.home.crest_url} name={f.home.name} /><span className="truncate text-sm font-extrabold text-[var(--text-1)]">{short(f.home.name)}</span></span>
                      <span className="flex min-w-0 items-center gap-2"><Crest url={f.away.crest_url} name={f.away.name} /><span className="truncate text-sm font-extrabold text-[var(--text-1)]">{short(f.away.name)}</span></span>
                    </button>
                    <div className="grid grid-cols-3 gap-1.5 sm:w-[210px] sm:shrink-0">
                      {(["1", "X", "2"] as const).map((tag, i) => {
                        const key = ["HOME", "DRAW", "AWAY"][i];
                        const active = chosen?.id === `${f.id}:1X2_${key}`;
                        return (
                          <motion.button
                            key={tag}
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => toggleFixturePick(f, i as 0 | 1 | 2)}
                            aria-pressed={active}
                            aria-label={`${tag}: odds ${f.odds[i].toFixed(2)}`}
                            className={`flex w-full min-w-0 flex-col items-center rounded-2xl border-2 px-1 py-1.5 transition ${active ? "border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] text-[#FFF8EC]" : "border-[var(--border-2)] bg-white text-[var(--text-1)]"}`}
                          >
                            <span className={`text-[10px] font-black ${active ? "text-[var(--brand-highlight)]" : "text-[var(--brand-gold-text)]"}`}>{tag}</span>
                            <span className="text-sm font-black tabular-nums">{f.odds[i].toFixed(2)}</span>
                            <span className={`text-[10px] font-bold tabular-nums ${active ? "text-[#FFF8EC]/80" : "text-[var(--status-success)]"}`}>{Math.round(f.fair[i] * 100)}%</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Mobile summary bar */}
      {hydrated && picks.length > 0 && !ticketVisible && (
        <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}
          className="fixed inset-x-3 bottom-[calc(7.5rem+env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-2 rounded-full border-2 border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] px-3 py-3 text-xs font-black text-[#FFF8EC] shadow-[0_6px_0_0_rgba(0,0,0,0.5)] min-[420px]:inset-x-4 min-[420px]:px-4 min-[420px]:text-sm lg:hidden">
          <span className="flex min-w-0 items-center gap-2"><Ticket size={16} className="shrink-0 text-[var(--brand-highlight)]" /> Tiketi: {totals.count}</span>
          <span className="tabular-nums">{totals.odds ? `${totals.odds.toFixed(2)} · ` : ""}<span className="text-[var(--brand-highlight)]">{(totals.prob * 100).toFixed(1)}%</span></span>
        </a>
      )}
    </div>
  );
}
