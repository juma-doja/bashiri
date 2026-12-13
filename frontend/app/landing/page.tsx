"use client";

import "./landing.css";
import { CrossRibbons, LiveArena, PhoneShowcase, StickerCta } from "./LiveSections";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  motion,
  AnimatePresence,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Brain,
  Check,
  LineChart,
  Mic2,
  Radio,
  ShieldCheck,
  CheckCircle2,
  Target,
  Trophy,
  Users,
  Zap,
} from "lucide-react";

/* Palette (materu-inspired): espresso ink, amber accent, warm cream */
const INK = "#1C1712";
const AMBER = "#F2A52F";
const AMBER_2 = "#E38E2C";
const CREAM_TEXT = "#FFF8EC";
const MUTED = "#4A3D33";
const LINE = "#E6DCCA";

/* ────────────────────────────────────────────────────────────────────────────
   Content — real product facts only (no invented stats or testimonials)
   ──────────────────────────────────────────────────────────────────────────── */

/** Illustrative fixtures for the hero animation (labelled "Mfano"). */
const DEMO = [
  { home: "Arsenal", away: "Chelsea", p: [52, 25, 23], pick: "Arsenal kushinda" },
  { home: "Real Madrid", away: "Sevilla", p: [64, 20, 16], pick: "Over 1.5 magoli" },
  { home: "Inter", away: "Napoli", p: [41, 31, 28], pick: "BTTS: Ndiyo" },
  { home: "Bayern", away: "Dortmund", p: [58, 21, 21], pick: "Bayern kushinda" },
];

const STEPS = [
  { icon: <LineChart />, title: "Tunasoma", text: "Matokeo ya misimu mingi, form ya timu, magoli na jinsi kila timu inavyocheza nyumbani na ugenini." },
  { icon: <Brain />, title: "Tunachambua", text: "Bashiri inapima nguvu ya kila timu na kukadiria kila matokeo yanayowezekana ya mechi." },
  { icon: <Target />, title: "Tunalinganisha", text: "Tunaangalia soko linasema nini, na kukuonyesha nafasi ya kweli — sio hisia wala ushabiki." },
  { icon: <CheckCircle2 />, title: "Unachagua", text: "Bashiri Pick: chaguo lenye nafasi kubwa zaidi, likiwa na asilimia wazi unazoweza kuamini." },
]

const FEATURES = [
  { icon: <Brain />, title: "Tabiri za AI", text: "Asilimia za ushindi, sare, magoli, timu zote kufunga na matokeo kamili — kwa kila mechi.", tone: AMBER, ink: INK, span: "md:col-span-2" },
  { icon: <ShieldCheck />, title: "High Confidence", text: "Mechi zenye ishara kali zaidi, zimepangwa kwa nguvu ya uwezekano.", tone: "#15803D", ink: "#FFFFFF", span: "" },
  { icon: <Users />, title: "Soko la Vidokezo", text: "Tipsters halisi, rekodi zao wazi, na vidokezo unavyoweza kufuatilia.", tone: "#B86A12", ink: "#FFFFFF", span: "" },
  { icon: <Mic2 />, title: "Bashiri Mic", text: "Video za mashabiki kwa kila mechi — sauti ya uwanja ndani ya app.", tone: "#C2410C", ink: "#FFFFFF", span: "" },
  { icon: <Radio />, title: "Pulse & Match Rooms", text: "Mazungumzo ya moja kwa moja, mijadala na hisia za mashabiki wakati wa mechi.", tone: "#6D28D9", ink: "#FFFFFF", span: "" },
  { icon: <Trophy />, title: "Track Record", text: "Kila pick inahifadhiwa kabla ya mechi na kupimwa baadaye. Hakuna kuficha.", tone: CREAM_TEXT, ink: INK, span: "md:col-span-2" },
];

const PLANS = [
  { name: "Bure", price: "TZS 0", note: "milele", cta: "Anza Bure", href: "/login?tab=register", featured: false,
    features: ["Tabiri za mechi za kila siku", "Ishara za AI za msingi", "Form ya timu", "Rekodi ya ufuatiliaji"] },
  { name: "Wiki 1", price: "TZS 1,500", note: "kwa wiki", cta: "Chagua Wiki", href: "/subscribe?plan=weekly", featured: true,
    features: ["Kila kitu cha Bure", "Masoko yote 9", "Uelewa kamili wa mechi", "Bashiri Pick kamili"] },
  { name: "Mwezi 1", price: "TZS 6,000", note: "kwa mwezi", cta: "Chagua Mwezi", href: "/subscribe?plan=monthly", featured: false,
    features: ["Kila kitu cha Wiki", "Ufikiaji kamili wa mwezi", "Vipaumbele siku ya mechi", "Bashiri PRO kamili"] },
];

/* ────────────────────────────────────────────────────────────────────────────
   Motion helpers
   ──────────────────────────────────────────────────────────────────────────── */

function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 28, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

function KineticWord({ word, delay = 0, className = "" }: { word: string; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={`inline-block whitespace-nowrap ${className}`} aria-label={word}>
      {word.split("").map((ch, i) => (
        <motion.span
          key={`${ch}-${i}`}
          aria-hidden
          className="inline-block"
          initial={reduce ? false : { y: "0.9em", opacity: 0, rotate: 8 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 22, delay: delay + i * 0.035 }}
        >
          {ch === " " ? " " : ch}
        </motion.span>
      ))}
    </span>
  );
}

function Magnetic({ children, className = "", href }: { children: ReactNode; className?: string; href: string }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 18 });
  const sy = useSpring(y, { stiffness: 260, damping: 18 });
  return (
    <motion.a
      href={href}
      style={{ x: sx, y: sy }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * 0.25);
        y.set((e.clientY - (r.top + r.height / 2)) * 0.35);
      }}
      onMouseLeave={() => { x.set(0); y.set(0); }}
      whileTap={{ scale: 0.97 }}
      className={`relative isolate ${className}`}
    >
      {children}
    </motion.a>
  );
}

function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 1200);
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to]);
  return <span ref={ref} className="tabular-nums">{v}{suffix}</span>;
}

function spotlight(e: React.MouseEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
}

/* ────────────────────────────────────────────────────────────────────────────
   Hero visual — the Probability Pitch
   The pitch draws itself, data signals stream toward goal and a live 1·X·2
   bar re-weights fixture after fixture.
   ──────────────────────────────────────────────────────────────────────────── */

function ProbabilityPitch() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % DEMO.length), 3600);
    return () => clearInterval(t);
  }, [reduce]);
  const fx = DEMO[i];

  const lines = [
    "M20 20 H380 V240 H20 Z", "M200 20 V240", "M20 85 H75 V175 H20", "M380 85 H325 V175 H380",
    "M20 110 H40 V150 H20", "M380 110 H360 V150 H380",
  ];
  const signals = [
    "M60 60 C150 40 250 120 372 130", "M70 210 C160 230 260 150 372 130",
    "M120 130 C200 70 290 90 372 130", "M90 170 C190 200 300 170 372 130",
    "M50 120 C140 150 260 60 372 130",
  ];

  return (
    <div className="relative w-full max-w-[560px]">
      <div className="absolute -left-4 -top-7 z-20 hidden h-24 w-24 sm:block">
        <svg viewBox="0 0 100 100" className="bl-spin-slow h-full w-full">
          <defs><path id="bl-circle" d="M50 50 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" /></defs>
          <text fontSize="10.5" fontWeight="800" letterSpacing="2.6" fill={INK}>
            <textPath href="#bl-circle">AI · SOKO · DATA · BASHIRI ·</textPath>
          </text>
        </svg>
        <span className="absolute inset-0 m-auto flex h-10 w-10 items-center justify-center rounded-full shadow-lg" style={{ background: AMBER, color: INK }}>
          <Zap size={18} className="fill-current" />
        </span>
      </div>

      <div className="relative overflow-hidden rounded-[28px] border border-white/10 p-4 shadow-[0_40px_120px_-30px_rgba(36,29,24,0.6)] sm:p-5" style={{ background: INK }}>
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-40 blur-3xl" style={{ background: AMBER_2 }} />
        <div className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-[#15803D] opacity-25 blur-3xl" />

        <div className="relative mb-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: "rgba(255,248,236,0.75)" }}>
          <span className="flex items-center gap-2"><span className="bl-live-dot h-2 w-2 rounded-full bg-[#22C55E]" /> Injini inachambua</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] tracking-[0.14em]" style={{ color: CREAM_TEXT }}>Mfano</span>
        </div>

        <svg viewBox="0 0 400 260" className="relative w-full" aria-hidden>
          <defs>
            <linearGradient id="bl-pitch" x1="0" x2="1">
              <stop offset="0" stopColor="#1E3A26" />
              <stop offset="1" stopColor="#25472F" />
            </linearGradient>
            <linearGradient id="bl-signal" x1="0" x2="1">
              <stop offset="0" stopColor={AMBER} stopOpacity="0" />
              <stop offset="1" stopColor={AMBER} />
            </linearGradient>
          </defs>
          <rect x="10" y="10" width="380" height="240" rx="14" fill="url(#bl-pitch)" />
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <rect key={k} x={20 + k * 60} y="20" width="30" height="220" fill="white" opacity="0.03" />
          ))}
          {lines.map((d, k) => (
            <motion.path key={d} d={d} fill="none" stroke="white" strokeOpacity="0.6" strokeWidth="1.6"
              initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }}
              transition={{ duration: 1.4, delay: 0.2 + k * 0.12, ease: "easeInOut" }} />
          ))}
          <motion.circle cx="200" cy="130" r="30" fill="none" stroke="white" strokeOpacity="0.6" strokeWidth="1.6"
            initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, delay: 0.5 }} />
          {signals.map((d, k) => (
            <g key={d}>
              <path d={d} fill="none" stroke="url(#bl-signal)" strokeWidth="1.2" strokeOpacity="0.4" strokeDasharray="3 5" />
              {!reduce && (
                <circle r="3.2" fill={AMBER}>
                  <animateMotion dur={`${2.6 + k * 0.45}s`} repeatCount="indefinite" path={d} begin={`${k * 0.5}s`} />
                </circle>
              )}
            </g>
          ))}
          <motion.circle cx="372" cy="130" r="9" fill={AMBER} fillOpacity="0.3"
            animate={reduce ? undefined : { r: [9, 16, 9], fillOpacity: [0.4, 0, 0.4] }}
            transition={{ duration: 2, repeat: Infinity }} />
          <circle cx="372" cy="130" r="4.5" fill={AMBER} />
        </svg>

        <div className="relative mt-4 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
          <AnimatePresence mode="wait">
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35 }}>
              <div className="flex items-center justify-between gap-3 text-sm font-extrabold" style={{ color: CREAM_TEXT }}>
                <span className="truncate">{fx.home}</span>
                <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold tracking-[0.14em]" style={{ color: "rgba(255,248,236,0.75)" }}>VS</span>
                <span className="truncate text-right">{fx.away}</span>
              </div>
            </motion.div>
          </AnimatePresence>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-white/10">
            {fx.p.map((p, k) => (
              <motion.div key={k} className="h-full" animate={{ width: `${p}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }}
                style={{ background: [AMBER, "#8C7F72", CREAM_TEXT][k] }} />
            ))}
          </div>
          <div className="mt-2 grid grid-cols-3 text-[11px] font-bold" style={{ color: "rgba(255,248,236,0.8)" }}>
            {["1", "X", "2"].map((l, k) => (
              <span key={l} className={k === 1 ? "text-center" : k === 2 ? "text-right" : ""}>
                {l} · <motion.span key={`${i}-${k}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="tabular-nums" style={{ color: CREAM_TEXT }}>{fx.p[k]}%</motion.span>
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2" style={{ background: AMBER, color: INK }}>
            <span className="text-[10px] font-black uppercase tracking-[0.16em]">Bashiri Pick</span>
            <AnimatePresence mode="wait">
              <motion.span key={fx.pick} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="truncate text-sm font-black">
                {fx.pick}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <motion.div
        className="bl-float absolute -bottom-5 -right-2 z-20 rounded-2xl border bg-[#FFFAF1] px-4 py-3 shadow-xl sm:-right-6"
        style={{ borderColor: LINE }}
        initial={reduce ? false : { opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.2 }}
      >
        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#15803D]">Soko vs Model</p>
        <p className="text-sm font-extrabold" style={{ color: INK }}>Nafasi ya kweli ya kila matokeo</p>
      </motion.div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   Sections
   ──────────────────────────────────────────────────────────────────────────── */

function Nav() {
  const { scrollY } = useScroll();
  const [solid, setSolid] = useState(false);
  useEffect(() => scrollY.on("change", (v) => setSolid(v > 24)), [scrollY]);
  return (
    <div className="fixed inset-x-0 top-3 z-50 px-3 sm:top-5">
      <nav
        className={`mx-auto flex max-w-6xl items-center justify-between rounded-full border px-3 py-2 transition-all duration-300 sm:px-4 ${solid ? "shadow-[0_18px_50px_-20px_rgba(36,29,24,0.7)] backdrop-blur-xl" : ""}`}
        style={{ background: solid ? "rgba(28,23,18,0.92)" : INK, borderColor: "rgba(255,248,236,0.08)" }}
      >
        <a href="#top" className="flex items-center gap-2 pl-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/bashiri-mark-gold.svg" alt="" className="h-7 w-7" />
          <span className="text-base font-black tracking-tight" style={{ color: CREAM_TEXT }}>Bashiri</span>
        </a>
        <div className="hidden items-center gap-1 md:flex">
          {[["#live", "Tiketi"], ["#injini", "Injini"], ["#vipengele", "Vipengele"], ["#bei", "Bei"]].map(([h, l]) => (
            <a key={h} href={h} className="rounded-full px-3.5 py-1.5 text-sm font-semibold transition hover:bg-white/10" style={{ color: "rgba(255,248,236,0.8)" }}>{l}</a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <a href="/login" className="hidden rounded-full px-3 py-1.5 text-sm font-bold sm:block" style={{ color: CREAM_TEXT }}>Ingia</a>
          <a href="/login?tab=register" className="rounded-full px-4 py-2 text-sm font-black transition hover:brightness-95" style={{ background: AMBER, color: INK }}>Jisajili</a>
        </div>
      </nav>
    </div>
  );
}

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, 80]);
  const chips = [
    { k: "pick", top: "24%", right: "6%", delay: 1.1, label: "Bashiri Pick", value: "Over 1.5 · 77%", tone: AMBER, ink: INK },
    { k: "odds", top: "46%", right: "30%", delay: 1.35, label: "Odds za soko", value: "1 · 2.22  X · 3.48", tone: "rgba(255,248,236,0.92)", ink: INK },
    { k: "live", top: "66%", right: "8%", delay: 1.6, label: "Nafasi ya kweli", value: "42% · 27% · 31%", tone: "#15803D", ink: "#FFFFFF" },
  ];
  return (
    <section ref={ref} id="top" className="relative isolate flex min-h-[100svh] items-end overflow-hidden pb-20 pt-32 sm:items-center sm:pb-24" style={{ background: INK }}>
      {/* Photo with slow Ken-Burns zoom + parallax */}
      <motion.div style={{ y: imgY }} className="absolute inset-0 -z-20">
        <motion.picture
          initial={reduce ? false : { scale: 1.18 }}
          animate={{ scale: 1.02 }}
          transition={{ duration: 9, ease: [0.16, 1, 0.3, 1] }}
          className="block h-full w-full"
        >
          <source media="(max-width: 640px)" srcSet="/landing/hero-fans-sm.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/hero-fans.webp" alt="Mashabiki wa Bashiri wakishangilia uwanjani" className="h-full w-full object-cover object-[62%_18%] sm:object-[70%_22%]" fetchPriority="high" />
        </motion.picture>
      </motion.div>
      {/* Ink veils so text always reads (mobile: bottom-up, desktop: left-to-right) */}
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(28,23,18,0.25)_0%,rgba(28,23,18,0.35)_35%,rgba(28,23,18,0.92)_68%,#1C1712_100%)] sm:bg-[linear-gradient(90deg,#1C1712_0%,rgba(28,23,18,0.9)_32%,rgba(28,23,18,0.35)_62%,rgba(28,23,18,0.05)_100%)]" />
      <div className="bl-grain pointer-events-none absolute inset-0 -z-10" />
      <div className="pointer-events-none absolute -left-24 bottom-0 -z-10 h-[420px] w-[420px] rounded-full opacity-30 blur-3xl" style={{ background: AMBER_2 }} />

      {/* Floating glass chips over the photo (desktop) */}
      {chips.map((c) => (
        <motion.div
          key={c.k}
          initial={reduce ? false : { opacity: 0, y: 24, scale: 0.85 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18, delay: c.delay }}
          className="absolute z-10 hidden lg:block"
          style={{ top: c.top, right: c.right }}
        >
          <div className="bl-float rounded-2xl border-2 px-4 py-2.5 shadow-[0_8px_0_0_rgba(0,0,0,0.45)] backdrop-blur" style={{ background: c.tone, color: c.ink, borderColor: INK }}>
            <p className="text-[10px] font-black uppercase tracking-[0.16em] opacity-80">{c.label}</p>
            <p className="text-base font-black tabular-nums">{c.value}</p>
          </div>
        </motion.div>
      ))}

      <motion.div style={{ y: textY }} className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold backdrop-blur" style={{ color: CREAM_TEXT }}>
            <span className="bl-live-dot h-2 w-2 rounded-full bg-[#22C55E]" /> AI ya soka · Imetengenezwa Tanzania
          </motion.div>
          <h1 className="text-[clamp(46px,8vw,104px)] font-black leading-[0.9] tracking-[-0.055em] drop-shadow-[0_6px_24px_rgba(0,0,0,0.45)]" style={{ color: CREAM_TEXT }}>
            <KineticWord word="Acha" /> <KineticWord word="kukisia." delay={0.15} />
            <br />
            <span className="relative inline-block pb-2">
              <KineticWord word="Anza kujua." delay={0.45} className="bl-amber-gradient" />
            </span>
          </h1>
          <Reveal delay={0.7}>
            <p className="mt-6 max-w-xl text-lg leading-8" style={{ color: "rgba(255,248,236,0.88)" }}>
              Bashiri inageuza takwimu za soka na odds halisi za soko kuwa <b className="font-extrabold" style={{ color: AMBER }}>asilimia wazi</b> kwa kila mechi — kisha inakupa chaguo moja lenye nguvu zaidi.
            </p>
          </Reveal>
          <Reveal delay={0.85}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Magnetic href="/login?tab=register" className="group inline-flex min-h-14 items-center justify-center gap-3 rounded-full px-7 text-base font-extrabold shadow-[0_20px_50px_-15px_rgba(242,165,47,0.6)]">
                <span className="absolute inset-0 -z-10 rounded-full" style={{ background: AMBER }} />
                <span style={{ color: INK }}>Anza bure sasa</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full transition-transform group-hover:rotate-[-45deg]" style={{ background: INK, color: AMBER }}><ArrowRight size={16} /></span>
              </Magnetic>
              <a href="#live" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full border-2 border-white/30 bg-white/5 px-7 text-base font-bold backdrop-blur transition hover:bg-white/15" style={{ color: CREAM_TEXT }}>
                Jenga tiketi yako
              </a>
            </div>
          </Reveal>
          <Reveal delay={1}>
            <div className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-white/15 pt-6">
              {[{ n: 9, s: "", l: "masoko kwa mechi" }, { n: 6, s: "×", l: "odds kwa siku" }, { n: 10, s: "+", l: "ligi kuu" }].map((st) => (
                <div key={st.l}>
                  <p className="text-3xl font-black" style={{ color: AMBER }}><CountUp to={st.n} suffix={st.s} /></p>
                  <p className="text-xs font-semibold leading-4" style={{ color: "rgba(255,248,236,0.75)" }}>{st.l}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </motion.div>
    </section>
  );
}

function Engine() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const line = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });
  const [active, setActive] = useState(-1);
  useEffect(() => scrollYProgress.on("change", (v) => setActive(Math.min(3, Math.floor(v * 4.2)))), [scrollYProgress]);

  return (
    <section ref={ref} id="injini" className="relative mx-auto max-w-6xl scroll-mt-28 px-5 py-24 sm:px-8 sm:py-32">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1fr]">
        <Reveal>
          <p className="text-xs font-black uppercase tracking-[0.24em] text-[#8A4B0B]">Injini ya Bashiri</p>
          <h2 className="mt-3 max-w-3xl text-[clamp(34px,5vw,60px)] font-black leading-[0.98] tracking-[-0.045em]" style={{ color: INK }}>
            Hatua nne kutoka takwimu mpaka <span className="bl-ink-gradient">chaguo lako.</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-7" style={{ color: MUTED }}>
            Kila sekunde Bashiri inapitia mechi, inalinganisha na soko, na kukuletea chaguo lenye nafasi kubwa zaidi — kama hivi.
          </p>
        </Reveal>
        <div className="flex justify-center lg:justify-end">
          <ProbabilityPitch />
        </div>
      </div>

      <div className="relative mt-16">
        <div className="absolute left-[22px] top-0 h-full w-[3px] rounded-full bg-[#1C1712]/10 md:left-0 md:top-[22px] md:h-[3px] md:w-full" />
        <motion.div style={{ scaleY: line, background: `linear-gradient(${INK}, ${AMBER_2}, ${AMBER})` }} className="absolute left-[22px] top-0 h-full w-[3px] origin-top rounded-full md:hidden" />
        <motion.div style={{ scaleX: line, background: `linear-gradient(90deg, ${INK}, ${AMBER_2}, ${AMBER})` }} className="absolute left-0 top-[22px] hidden h-[3px] w-full origin-left rounded-full md:block" />

        <div className="grid gap-10 md:grid-cols-4 md:gap-6">
          {STEPS.map((s, k) => {
            const on = active >= k;
            return (
              <div key={s.title} className="relative pl-16 md:pl-0 md:pt-16">
                <motion.div
                  animate={{ scale: on ? 1 : 0.85, backgroundColor: on ? INK : "#FFFAF1", color: on ? AMBER : INK }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  className="absolute left-0 top-0 flex h-[47px] w-[47px] items-center justify-center rounded-2xl border-2 shadow-lg [&_svg]:h-5 [&_svg]:w-5"
                  style={{ borderColor: INK }}
                >
                  {s.icon}
                </motion.div>
                <p className="text-xs font-black tracking-[0.2em]" style={{ color: "rgba(28,23,18,0.45)" }}>0{k + 1}</p>
                <h3 className="mt-1 text-2xl font-black tracking-tight" style={{ color: INK }}>{s.title}</h3>
                <p className="mt-2 text-sm leading-6" style={{ color: MUTED }}>{s.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Features() {
  return (
    <section id="vipengele" className="scroll-mt-28 py-24 sm:py-32" style={{ background: INK, color: CREAM_TEXT }}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h2 className="max-w-2xl text-[clamp(34px,5vw,60px)] font-black leading-[0.98] tracking-[-0.045em]">
              Kila kitu cha siku ya mechi, <span style={{ color: AMBER }}>sehemu moja.</span>
            </h2>
            <p className="max-w-sm text-base leading-7" style={{ color: "rgba(255,248,236,0.78)" }}>Tabiri, tipsters, mashabiki na rekodi wazi — vimeunganishwa ndani ya app moja.</p>
          </div>
        </Reveal>
        <div className="mt-14 grid gap-4 md:grid-cols-4">
          {FEATURES.map((f, k) => (
            <Reveal key={f.title} delay={k * 0.06} className={f.span}>
              <motion.div
                onMouseMove={spotlight}
                whileHover={{ y: -6 }}
                transition={{ type: "spring", stiffness: 300, damping: 22 }}
                className="bl-spot group h-full rounded-3xl border border-white/10 bg-white/[0.04] p-6"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg [&_svg]:h-6 [&_svg]:w-6" style={{ background: f.tone, color: f.ink }}>{f.icon}</span>
                <h3 className="mt-6 text-xl font-black tracking-tight" style={{ color: CREAM_TEXT }}>{f.title}</h3>
                <p className="mt-2 text-sm leading-6" style={{ color: "rgba(255,248,236,0.78)" }}>{f.text}</p>
                <span className="mt-6 inline-flex items-center gap-1 text-xs font-bold opacity-0 transition group-hover:opacity-100" style={{ color: AMBER }}>Gundua <ArrowUpRight size={14} /></span>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="bei" className="scroll-mt-28 px-5 pb-24 sm:px-8 sm:pb-32">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="text-center">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-[#166534]">Bei rahisi</p>
            <h2 className="mt-3 text-[clamp(34px,5vw,56px)] font-black leading-[0.98] tracking-[-0.045em]" style={{ color: INK }}>Anza bure. Panda ukiwa tayari.</h2>
          </div>
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {PLANS.map((p, k) => (
            <Reveal key={p.name} delay={k * 0.08}>
              <div className={`relative h-full rounded-[28px] p-[2px] ${p.featured ? "bl-ring" : ""}`} style={p.featured ? undefined : { background: LINE }}>
                <div className="flex h-full flex-col rounded-[26px] p-7" style={p.featured ? { background: INK, color: CREAM_TEXT } : { background: "#FFFAF1", color: INK }}>
                  {p.featured && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.16em]" style={{ background: AMBER, color: INK }}>Maarufu</span>}
                  <p className="text-sm font-black" style={{ color: p.featured ? AMBER : "#8A4B0B" }}>{p.name}</p>
                  <p className="mt-3 text-4xl font-black tracking-[-0.04em]">{p.price}</p>
                  <p className="text-xs font-semibold" style={{ color: p.featured ? "rgba(255,248,236,0.72)" : MUTED }}>{p.note}</p>
                  <ul className="mt-6 flex-1 space-y-3">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-center gap-2.5 text-sm font-semibold">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full" style={p.featured ? { background: AMBER, color: INK } : { background: "#15803D", color: "#FFFFFF" }}><Check size={12} /></span>{f}
                      </li>
                    ))}
                  </ul>
                  <a href={p.href} className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full text-sm font-black transition hover:brightness-95"
                    style={p.featured ? { background: AMBER, color: INK } : { background: INK, color: CREAM_TEXT }}>
                    {p.cta} <ArrowRight size={16} />
                  </a>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t px-5 py-10 sm:px-8" style={{ borderColor: "rgba(28,23,18,0.1)" }}>
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/bashiri-mark-gold.svg" alt="" className="h-7 w-7" />
          <span className="text-lg font-black" style={{ color: INK }}>Bashiri</span>
          <span className="text-sm" style={{ color: MUTED }}>· Uelewa wa soka unaoendeshwa na AI</span>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold" style={{ color: MUTED }}>
          <a href="#injini" className="hover:underline">Injini</a>
          <a href="#bei" className="hover:underline">Bei</a>
          <a href="/contact" className="hover:underline">Mawasiliano</a>
          <a href="/login" className="hover:underline">Ingia</a>
        </div>
      </div>
      <p className="mx-auto mt-6 max-w-6xl text-xs leading-5" style={{ color: MUTED }}>
        Bashiri ni zana ya uchambuzi wa soka. Asilimia ni makadirio ya uwezekano, si uhakika wa matokeo. Cheza kwa uwajibikaji, 18+.
      </p>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <main className="bl-root min-h-dvh overflow-x-clip">
      <Nav />
      <Hero />
      <CrossRibbons />
      <LiveArena />
      <Engine />
      <PhoneShowcase />
      <Features />
      <Pricing />
      <StickerCta />
      <Footer />
    </main>
  );
}
