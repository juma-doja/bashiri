import type { TicketPick } from "@/stores/ticket.store";
import { ticketTotals } from "@/stores/ticket.store";

/* ────────────────────────────────────────────────────────────────────────────
   Share code: the ticket travels inside the link itself (no server needed).
   ──────────────────────────────────────────────────────────────────────────── */

type Wire = { m: number; k: string; ml: string; mk: string; l: string; p: number; o: number | null; s: "s" | "b"; t: string | null };

function toBase64Url(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(code: string) {
  const b64 = code.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((code.length + 3) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeTicket(picks: TicketPick[]): string {
  const wire: Wire[] = picks.map((p) => ({
    m: p.matchId,
    k: p.id.split(":").slice(1).join(":"),
    ml: p.matchLabel,
    mk: p.marketLabel,
    l: p.pickLabel,
    p: Math.round(p.prob * 1000) / 1000,
    o: p.odds ? Math.round(p.odds * 100) / 100 : null,
    s: p.source === "soko" ? "s" : "b",
    t: p.kickoff,
  }));
  return toBase64Url(JSON.stringify({ v: 1, w: wire }));
}

/** Returns null for anything that is not a valid Bashiri ticket code. */
export function decodeTicket(code: string): { picks: TicketPick[]; marketKeys: string[] } | null {
  try {
    const data = JSON.parse(fromBase64Url(code.trim()));
    if (data?.v !== 1 || !Array.isArray(data.w)) return null;
    const picks: TicketPick[] = [];
    const marketKeys: string[] = [];
    for (const w of data.w.slice(0, 12) as Wire[]) {
      if (typeof w.m !== "number" || typeof w.k !== "string" || typeof w.p !== "number" || w.p <= 0 || w.p > 1) continue;
      picks.push({
        id: `${w.m}:${w.k}`,
        matchId: w.m,
        matchLabel: String(w.ml ?? "").slice(0, 80),
        marketLabel: String(w.mk ?? "").slice(0, 60),
        pickLabel: String(w.l ?? "").slice(0, 60),
        prob: w.p,
        odds: typeof w.o === "number" && w.o > 1 ? w.o : null,
        source: w.s === "s" ? "soko" : "bashiri",
        kickoff: typeof w.t === "string" ? w.t : null,
        addedAt: Date.now(),
      });
      marketKeys.push(w.k);
    }
    return picks.length ? { picks, marketKeys } : null;
  } catch {
    return null;
  }
}

export function ticketShareUrl(picks: TicketPick[]) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/saved-markets?t=${encodeTicket(picks)}`;
}

/* ────────────────────────────────────────────────────────────────────────────
   Ticket image (PNG) drawn on a canvas in Bashiri colours
   ──────────────────────────────────────────────────────────────────────────── */

const TONES = ["#F2A52F", "#15803D", "#C2410C", "#6D28D9", "#0369A1", "#B86A12"];
const INK = "#1C1712";
const CREAM = "#FFF8EC";
const CARD = "#FFFAF1";

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

export async function renderTicketImage(picks: TicketPick[]): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) await document.fonts.ready;
  const font = '"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
  const W = 1080;
  const rowH = 150;
  const H = 360 + picks.length * (rowH + 22) + 420;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas haipatikani kwenye kifaa hiki.");

  // page
  ctx.fillStyle = "#F2ECDF";
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.8, 0, 40, W * 0.8, 0, 700);
  glow.addColorStop(0, "rgba(242,165,47,0.35)");
  glow.addColorStop(1, "rgba(242,165,47,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // card
  const cx = 60, cy = 70, cw = W - 120, ch = H - 140;
  ctx.fillStyle = INK;
  roundRect(ctx, cx, cy + 14, cw, ch, 56);
  ctx.fill();
  ctx.fillStyle = CARD;
  roundRect(ctx, cx, cy, cw, ch, 56);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // header
  ctx.fillStyle = "#8A4B0B";
  ctx.font = `800 30px ${font}`;
  ctx.fillText("BASHIRI", cx + 60, cy + 95);
  ctx.fillStyle = INK;
  ctx.font = `900 64px ${font}`;
  ctx.fillText("Tiketi ya Bashiri", cx + 60, cy + 170);
  ctx.fillStyle = "#4A3D33";
  ctx.font = `600 28px ${font}`;
  ctx.fillText(new Date().toLocaleString("sw-TZ", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }), cx + 60, cy + 220);

  // picks
  let y = cy + 270;
  picks.forEach((p, i) => {
    const tone = TONES[i % TONES.length];
    const light = tone === "#F2A52F";
    ctx.fillStyle = "rgba(28,23,18,0.9)";
    roundRect(ctx, cx + 50, y + 10, cw - 100, rowH, 34);
    ctx.fill();
    ctx.fillStyle = tone;
    roundRect(ctx, cx + 50, y, cw - 100, rowH, 34);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = light ? INK : "#FFFFFF";
    ctx.font = `900 40px ${font}`;
    ctx.fillText(fit(ctx, p.pickLabel, cw - 400), cx + 90, y + 62);
    ctx.font = `600 26px ${font}`;
    ctx.fillText(fit(ctx, `${p.matchLabel} · ${p.marketLabel}`, cw - 400), cx + 90, y + 110);
    const badge = p.odds ? p.odds.toFixed(2) : `${Math.round(p.prob * 100)}%`;
    ctx.font = `900 40px ${font}`;
    const bw = ctx.measureText(badge).width + 48;
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    roundRect(ctx, cx + cw - 90 - bw, y + 42, bw, 66, 33);
    ctx.fill();
    ctx.fillStyle = light ? INK : "#FFFFFF";
    ctx.fillText(badge, cx + cw - 90 - bw + 24, y + 90);
    y += rowH + 22;
  });

  // totals footer
  const t = ticketTotals(picks);
  const fy = y + 30;
  ctx.fillStyle = INK;
  roundRect(ctx, cx, fy, cw, cy + ch - fy, 56);
  ctx.fill();
  ctx.fillRect(cx, fy, cw, 60);
  const cols = [
    ["MACHAGUO", String(t.count)],
    ["ODDS JUMLA", t.odds ? t.odds.toFixed(2) : "—"],
    ["NAFASI HALISI", `${(t.prob * 100).toFixed(1)}%`],
  ];
  cols.forEach(([label, value], k) => {
    const colX = cx + (cw / 3) * k + cw / 6;
    ctx.textAlign = "center";
    ctx.fillStyle = "#F2A52F";
    ctx.font = `900 24px ${font}`;
    ctx.fillText(label, colX, fy + 80);
    ctx.fillStyle = CREAM;
    ctx.font = `900 72px ${font}`;
    ctx.fillText(value, colX, fy + 165);
  });
  ctx.fillStyle = "rgba(255,248,236,0.72)";
  ctx.font = `600 24px ${font}`;
  ctx.fillText("Nafasi halisi = uwezekano wa machaguo yote kutimia pamoja.", W / 2, fy + 225);
  ctx.fillStyle = "#F2A52F";
  ctx.font = `800 26px ${font}`;
  ctx.fillText("Tengeneza yako kwenye app ya Bashiri", W / 2, fy + 280);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Imeshindwa kutengeneza picha."))), "image/png"));
}
