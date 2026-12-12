"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowRight, Plus, Ticket, X } from "lucide-react";

const INK = "#1C1712";
const AMBER = "#F2A52F";
const CREAM_TEXT = "#FFF8EC";
const MUTED = "#4A3D33";
const LINE = "#E6DCCA";

/* ────────────────────────────────────────────────────────────────────────────
   1. Crossing ribbons (Crave-style), Bashiri words
   ──────────────────────────────────────────────────────────────────────────── */

const RIBBON_A = ["Odds halisi", "Asilimia wazi", "Bashiri Pick", "Over 2.5", "BTTS", "1 · X · 2", "Correct score"];
const RIBBON_B = ["Premier League", "LaLiga", "Bundesliga", "Serie A", "Ligue 1", "Championship", "Champions League"];

export function CrossRibbons() {
  const a = [...RIBBON_A, ...RIBBON_A, ...RIBBON_A];
  const b = [...RIBBON_B, ...RIBBON_B, ...RIBBON_B];
  return (
    <section aria-hidden className="relative z-10 -my-2 h-[150px] overflow-hidden sm:h-[170px]">
      <div className="absolute left-[-5%] top-[34px] w-[110%] -rotate-[3deg] border-y-[3px] py-3 shadow-[0_12px_30px_-12px_rgba(28,23,18,0.45)]" style={{ background: INK, borderColor: INK }}>
        <div className="flex w-max bl-marquee">
          {a.map((t, k) => (
            <span key={k} className="flex items-center gap-5 px-5 text-xl font-black italic tracking-tight sm:text-2xl" style={{ color: AMBER }}>
              {t} <span style={{ color: CREAM_TEXT }}>✦</span>
            </span>
          ))}
        </div>
      </div>
      <div className="absolute left-[-5%] top-[70px] w-[110%] rotate-[2.5deg] border-y-[3px] py-3" style={{ background: AMBER, borderColor: INK }}>
        <div className="flex w-max bl-marquee-r">
          {b.map((t, k) => (
            <span key={k} className="flex items-center gap-5 px-5 text-xl font-black uppercase tracking-tight sm:text-2xl" style={{ color: INK }}>
              {t} <span>⚽</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   2. Live data: upcoming fixtures with real market odds
   ──────────────────────────────────────────────────────────────────────────── */

import { useLiveFixtures, type LiveFixture, type Team } from "@/lib/live-fixtures";

function kickoffLabel(iso: string) {
  if (!iso) return "Mfano";
  const d = new Date(iso);
  return d.toLocaleString("sw-TZ", { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

function Crest({ team }: { team: Team }) {
  const [broken, setBroken] = useState(false);
  if (!team.crest_url || broken) {
    return <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black" style={{ background: "#F7F0E2", color: INK }}>{team.name.charAt(0)}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={team.crest_url} alt="" className="h-7 w-7 shrink-0 object-contain" loading="lazy" onError={() => setBroken(true)} />;
}

const short = (n: string) => n.replace(/\s+(FC|AFC|CF|SC|Calcio)$/i, "").replace(/^(FC|AFC|RC|RCD|SV)\s+/i, "");

/* Flip-digit number (Crave "flip" counters) */
function Flip({ value }: { value: string }) {
  return (
    <span className="inline-flex tabular-nums">
      {value.split("").map((ch, i) => (
        <span key={i} className="relative inline-block overflow-hidden" style={{ height: "1.05em", width: ch === "." || ch === "," ? "0.35em" : "0.62em" }}>
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={`${i}-${ch}`}
              initial={{ y: "100%", rotateX: -70, opacity: 0 }}
              animate={{ y: "0%", rotateX: 0, opacity: 1 }}
              exit={{ y: "-100%", rotateX: 70, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              className="absolute inset-0 text-center"
            >
              {ch}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

type Pick = { fixtureId: number; idx: 0 | 1 | 2; label: string; odds: number; prob: number; tone: string };
const PICK_TONES = ["#F2A52F", "#15803D", "#C2410C", "#6D28D9", "#0369A1", "#B86A12"];

/* ────────────────────────────────────────────────────────────────────────────
   3. Live board + "Jenga Tiketi Yako" (layers drop and stack like a burger)
   ──────────────────────────────────────────────────────────────────────────── */

export function LiveArena() {
  const fixtures = useLiveFixtures();
  const reduce = useReducedMotion();
  const [picks, setPicks] = useState<Pick[]>([]);
  const isDemo = !!fixtures?.[0]?.demo;
  const sectionRef = useRef<HTMLElement>(null);
  const ticketRef = useRef<HTMLDivElement>(null);
  const inSection = useInView(sectionRef, { margin: "-20% 0px -20% 0px" });
  const ticketVisible = useInView(ticketRef, { amount: 0.3 });

  const toggle = (f: LiveFixture, idx: 0 | 1 | 2) => {
    setPicks((cur) => {
      const existing = cur.find((p) => p.fixtureId === f.id);
      const label = idx === 0 ? `${short(f.home.name)} kushinda` : idx === 1 ? `Sare: ${short(f.home.name)} – ${short(f.away.name)}` : `${short(f.away.name)} kushinda`;
      if (existing && existing.idx === idx) return cur.filter((p) => p.fixtureId !== f.id);
      const next = cur.filter((p) => p.fixtureId !== f.id);
      if (next.length >= 6) return next;
      return [...next, { fixtureId: f.id, idx, label, odds: f.odds[idx], prob: f.fair[idx], tone: PICK_TONES[next.length % PICK_TONES.length] }];
    });
  };

  const combined = useMemo(() => {
    if (!picks.length) return { prob: 0, odds: 0 };
    return { prob: picks.reduce((a, p) => a * p.prob, 1), odds: picks.reduce((a, p) => a * p.odds, 1) };
  }, [picks]);

  return (
    <section ref={sectionRef} id="live" className="relative scroll-mt-28 overflow-hidden py-24 sm:py-28">
      <div className="bl-pattern pointer-events-none absolute inset-0 -z-10 opacity-70" />
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.24em] text-[#166534]">
              <span className="bl-live-dot h-2 w-2 rounded-full bg-[#15803D]" /> {isDemo ? "Mfano wa ubao" : "Data hai · moja kwa moja kutoka Bashiri"}
            </p>
            <h2 className="mt-3 max-w-3xl text-[clamp(40px,7vw,96px)] font-black uppercase leading-[0.86] tracking-[-0.05em]" style={{ color: INK }}>
              Jenga<br /><span className="text-transparent [-webkit-text-stroke:2px_#1C1712]">tiketi</span> <span style={{ color: "#B86A12" }}>yako.</span>
            </h2>
          </div>
          <p className="max-w-sm text-base leading-7" style={{ color: MUTED }}>
            Bofya <b style={{ color: INK }}>1 · X · 2</b> kwenye mechi. Kila chaguo linaanguka kwenye tiketi yako, na Bashiri inakuonyesha papo hapo nafasi ya kweli ya tiketi nzima kushinda.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
          {/* Board */}
          <div className="space-y-3">
            {!fixtures && Array.from({ length: 4 }).map((_, k) => (
              <div key={k} className="h-[92px] animate-pulse rounded-3xl border" style={{ borderColor: LINE, background: "#FFFAF1" }} />
            ))}
            {fixtures?.map((f, k) => {
              const chosen = picks.find((p) => p.fixtureId === f.id);
              return (
                <motion.div
                  key={f.id}
                  initial={reduce ? false : { opacity: 0, x: -30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ type: "spring", stiffness: 260, damping: 24, delay: k * 0.05 }}
                  className="rounded-3xl border-2 bg-[#FFFAF1] p-3 shadow-[0_8px_0_0_#1C1712] sm:p-4"
                  style={{ borderColor: INK }}
                >
                  <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: MUTED }}>
                    <span className="truncate">{f.league}</span>
                    <span className="shrink-0">{kickoffLabel(f.kickoff)}</span>
                  </div>
                  <div className="flex flex-col gap-3 sm:grid sm:grid-cols-[1fr_auto] sm:items-center sm:gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex min-w-0 items-center gap-2"><Crest team={f.home} /><span className="truncate text-sm font-extrabold" style={{ color: INK }}>{short(f.home.name)}</span></div>
                      <div className="flex min-w-0 items-center gap-2"><Crest team={f.away} /><span className="truncate text-sm font-extrabold" style={{ color: INK }}>{short(f.away.name)}</span></div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 sm:w-[204px] sm:shrink-0">
                      {(["1", "X", "2"] as const).map((tag, i) => {
                        const active = chosen?.idx === i;
                        return (
                          <motion.button
                            key={tag}
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => toggle(f, i as 0 | 1 | 2)}
                            aria-pressed={!!active}
                            className="flex w-full min-w-0 flex-col items-center rounded-2xl border-2 px-1 py-1.5 transition"
                            style={active ? { background: INK, borderColor: INK, color: CREAM_TEXT } : { background: "#FFFFFF", borderColor: LINE, color: INK }}
                          >
                            <span className="text-[10px] font-black" style={{ color: active ? AMBER : "#8A4B0B" }}>{tag}</span>
                            <span className="text-sm font-black tabular-nums">{f.odds[i].toFixed(2)}</span>
                            <span className="text-[10px] font-bold tabular-nums" style={{ color: active ? "rgba(255,248,236,0.8)" : "#166534" }}>{Math.round(f.fair[i] * 100)}%</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Mobile: floating ticket summary so the stack is never out of sight */}
          <AnimatePresence>
            {picks.length > 0 && inSection && !ticketVisible && (
              <motion.a
                href="#bashiri-ticket"
                initial={{ y: 80, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 80, opacity: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
                className="fixed inset-x-4 bottom-4 z-40 flex items-center justify-between gap-3 rounded-full border-2 px-4 py-3 text-sm font-black shadow-[0_6px_0_0_rgba(0,0,0,0.55)] lg:hidden"
                style={{ background: INK, borderColor: INK, color: CREAM_TEXT }}
              >
                <span className="flex items-center gap-2"><Ticket size={16} style={{ color: AMBER }} /> Tiketi: {picks.length}</span>
                <span className="tabular-nums">{combined.odds.toFixed(2)} · <span style={{ color: AMBER }}>{(combined.prob * 100).toFixed(1)}%</span></span>
                <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs" style={{ background: AMBER, color: INK }}>Ona <ArrowRight size={12} /></span>
              </motion.a>
            )}
          </AnimatePresence>

          {/* Ticket stack */}
          <div ref={ticketRef} id="bashiri-ticket" className="scroll-mt-24 lg:sticky lg:top-28 lg:self-start">
            <div className="relative rounded-[28px] border-2 p-5 shadow-[0_10px_0_0_#1C1712]" style={{ background: "#FFFAF1", borderColor: INK }}>
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-base font-black" style={{ color: INK }}><Ticket size={18} /> Tiketi ya Bashiri</p>
                {picks.length > 0 && (
                  <button type="button" onClick={() => setPicks([])} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: "#F7F0E2", color: INK }}>
                    <X size={12} /> Futa
                  </button>
                )}
              </div>

              <div className="mt-4 flex min-h-[260px] flex-col-reverse justify-start gap-2 overflow-x-clip">
                <AnimatePresence>
                  {picks.length === 0 && (
                    <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center text-sm font-semibold" style={{ borderColor: LINE, color: MUTED }}>
                      <Plus className="mb-2" />
                      Chagua 1, X au 2 kwenye mechi — tiketi yako itajengeka hapa, safu kwa safu.
                    </motion.div>
                  )}
                  {picks.map((p, k) => (
                    <motion.div
                      key={`${p.fixtureId}-${p.label}`}
                      layout
                      initial={reduce ? false : { y: -260, opacity: 0, rotate: k % 2 ? 7 : -7 }}
                      animate={{ y: 0, opacity: 1, rotate: k % 2 ? 0.8 : -0.8 }}
                      exit={{ x: 140, opacity: 0, rotate: 12 }}
                      transition={{ type: "spring", stiffness: 520, damping: 26, mass: 0.9 }}
                      className="flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 shadow-[0_5px_0_0_rgba(28,23,18,0.9)]"
                      style={{ background: p.tone, borderColor: INK, color: p.tone === "#F2A52F" ? INK : "#FFFFFF" }}
                    >
                      <span className="min-w-0 truncate text-sm font-black">{p.label}</span>
                      <span className="shrink-0 rounded-full bg-black/15 px-2 py-0.5 text-xs font-black tabular-nums">{p.odds.toFixed(2)}</span>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              <div className="bl-ticket-edge mt-5 h-[14px] -mx-5" />
              <div className="-mx-5 -mb-5 rounded-b-[26px] px-5 pb-5 pt-3" style={{ background: INK, color: CREAM_TEXT }}>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: AMBER }}>Machaguo</p>
                    <p className="mt-1 text-2xl font-black"><Flip value={String(picks.length)} /></p>
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: AMBER }}>Odds jumla</p>
                    <p className="mt-1 text-2xl font-black"><Flip value={combined.odds ? combined.odds.toFixed(2) : "0.00"} /></p>
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: AMBER }}>Nafasi halisi</p>
                    <p className="mt-1 text-2xl font-black"><Flip value={combined.prob ? `${(combined.prob * 100).toFixed(1)}%` : "0%"} /></p>
                  </div>
                </div>
                <p className="mt-3 text-center text-[11px] leading-4" style={{ color: "rgba(255,248,236,0.72)" }}>
                  Nafasi halisi = uwezekano wa machaguo yote kutimia pamoja. Kadri tiketi inavyorefuka, nafasi inashuka — Bashiri inakuambia ukweli huo bila kuficha.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   4. Real app screenshots in phones that fan out on scroll, rays behind
   ──────────────────────────────────────────────────────────────────────────── */

const SHOTS = [
  { src: "/landing/app-matches.webp", label: "Mechi na odds za soko" },
  { src: "/landing/app-prediction.webp", label: "Bashiri Pick na asilimia" },
  { src: "/landing/app-confidence.webp", label: "High Confidence" },
];

function Phone({ src, label, className = "", style }: { src: string; label: string; className?: string; style?: React.ComponentProps<typeof motion.div>["style"] }) {
  return (
    <motion.div style={style} className={`absolute w-[44%] max-w-[250px] ${className}`}>
      <div className="rounded-[34px] p-[7px] shadow-[0_40px_80px_-30px_rgba(28,23,18,0.7)]" style={{ background: INK }}>
        <div className="relative overflow-hidden rounded-[28px]" style={{ aspectRatio: "9 / 19.5", background: "#F2ECDF" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={label} className="h-full w-full object-cover object-top" loading="lazy" />
          <span className="absolute left-1/2 top-2 h-4 w-16 -translate-x-1/2 rounded-full" style={{ background: INK }} />
        </div>
      </div>
      <p className="mt-3 text-center text-xs font-black" style={{ color: INK }}>{label}</p>
    </motion.div>
  );
}

export function PhoneShowcase() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const p = useSpring(scrollYProgress, { stiffness: 80, damping: 20 });
  const leftX = useTransform(p, [0, 1], ["0%", "-62%"]);
  const rightX = useTransform(p, [0, 1], ["0%", "62%"]);
  const leftR = useTransform(p, [0, 1], [0, -9]);
  const rightR = useTransform(p, [0, 1], [0, 9]);
  const sideY = useTransform(p, [0, 1], [0, 34]);
  const centerY = useTransform(p, [0, 1], [60, 0]);

  return (
    <section ref={ref} className="relative overflow-hidden py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 text-center sm:px-8">
        <p className="text-xs font-black uppercase tracking-[0.24em] text-[#8A4B0B]">Ndani ya app</p>
        <h2 className="mx-auto mt-3 max-w-3xl text-[clamp(34px,5.5vw,68px)] font-black leading-[0.95] tracking-[-0.045em]" style={{ color: INK }}>
          Hivi ndivyo Bashiri <span className="bl-ink-gradient">inavyoonekana.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7" style={{ color: MUTED }}>Picha halisi kutoka kwenye app — mechi, odds za soko, Bashiri Pick na picks zenye uhakika mkubwa.</p>
      </div>
      <div className="relative mx-auto mt-14 h-[520px] max-w-4xl sm:h-[640px]">
        <div className="bl-rays absolute left-1/2 top-1/2 h-[760px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full" />
        <Phone src={SHOTS[0].src} label={SHOTS[0].label} className="left-1/2 top-6 -ml-[22%] sm:-ml-[125px]" style={{ x: leftX, rotate: leftR, y: sideY }} />
        <Phone src={SHOTS[2].src} label={SHOTS[2].label} className="left-1/2 top-6 -ml-[22%] sm:-ml-[125px]" style={{ x: rightX, rotate: rightR, y: sideY }} />
        <Phone src={SHOTS[1].src} label={SHOTS[1].label} className="left-1/2 top-0 z-10 -ml-[22%] sm:-ml-[125px]" style={{ y: centerY }} />
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   5. Final CTA with draggable stickers
   ──────────────────────────────────────────────────────────────────────────── */

const STICKERS = [
  { t: "⚽ Over 2.5", bg: AMBER, fg: INK, x: "6%", y: "12%", r: -10 },
  { t: "🎯 77.5%", bg: "#15803D", fg: "#FFFFFF", x: "74%", y: "8%", r: 8 },
  { t: "🔥 Bashiri Pick", bg: "#C2410C", fg: "#FFFFFF", x: "70%", y: "72%", r: -6 },
  { t: "BTTS ✓", bg: CREAM_TEXT, fg: INK, x: "8%", y: "70%", r: 7 },
  { t: "1 · X · 2", bg: "#6D28D9", fg: "#FFFFFF", x: "40%", y: "84%", r: -4 },
];

export function StickerCta() {
  const area = useRef<HTMLDivElement>(null);
  return (
    <section className="px-5 pb-16 sm:px-8">
      <div ref={area} className="bl-grain relative mx-auto max-w-6xl overflow-hidden rounded-[36px] border-2 px-6 py-20 text-center sm:px-12 sm:py-28" style={{ background: INK, color: CREAM_TEXT, borderColor: INK }}>
        <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full opacity-30 blur-3xl" style={{ background: AMBER }} />
        {STICKERS.map((s) => (
          <motion.div
            key={s.t}
            drag
            dragConstraints={area}
            dragElastic={0.25}
            whileDrag={{ scale: 1.12, rotate: 0, zIndex: 30 }}
            whileHover={{ scale: 1.06 }}
            initial={{ rotate: s.r }}
            className="absolute z-20 hidden cursor-grab select-none rounded-2xl border-2 px-4 py-2 text-sm font-black shadow-[0_6px_0_0_rgba(0,0,0,0.6)] active:cursor-grabbing sm:block"
            style={{ left: s.x, top: s.y, background: s.bg, color: s.fg, borderColor: INK }}
          >
            {s.t}
          </motion.div>
        ))}
        <p className="relative text-xs font-black uppercase tracking-[0.28em]" style={{ color: AMBER }}>Mechi inayofuata inakusubiri</p>
        <h2 className="relative mx-auto mt-4 max-w-3xl text-[clamp(36px,6.5vw,80px)] font-black uppercase leading-[0.9] tracking-[-0.05em]">
          Data juu.<br /><span style={{ color: AMBER }}>Bahati chini.</span>
        </h2>
        <p className="relative mx-auto mt-5 max-w-md text-base leading-7" style={{ color: "rgba(255,248,236,0.78)" }}>Fungua akaunti bure kwa sekunde chache na uone asilimia halisi za kila mechi ya leo.</p>
        <div className="relative mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a href="/login?tab=register" className="inline-flex min-h-14 items-center gap-3 rounded-full px-8 text-base font-black shadow-[0_6px_0_0_rgba(0,0,0,0.6)] transition hover:-translate-y-0.5" style={{ background: AMBER, color: INK }}>
            Fungua akaunti bure <ArrowRight size={18} />
          </a>
          <a href="/login" className="inline-flex min-h-14 items-center rounded-full border-2 border-white/30 px-8 text-base font-bold transition hover:bg-white/10" style={{ color: CREAM_TEXT }}>Ingia</a>
        </div>
        <p className="relative mt-8 hidden text-xs font-bold sm:block" style={{ color: "rgba(255,248,236,0.6)" }}>✦ Vuta stickers zilizo pembeni ✦</p>
      </div>
    </section>
  );
}

