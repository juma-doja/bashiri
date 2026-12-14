"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Download, Printer, Share2, X } from "lucide-react";
import type { TicketPick } from "@/stores/ticket.store";
import { renderTicketImage, ticketShareUrl } from "@/lib/ticket-share";

export function TicketActions({ picks }: { picks: TicketPick[] }) {
  const [shareOpen, setShareOpen] = useState(false);
  const [busy, setBusy] = useState<"image" | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = picks.length ? ticketShareUrl(picks) : "";

  async function downloadImage() {
    setBusy("image");
    setError(null);
    try {
      const blob = await renderTicketImage(picks);
      const file = new File([blob], "bashiri-tiketi.png", { type: "image/png" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindwa kupakua picha.");
    } finally {
      setBusy(null);
    }
  }

  async function shareNative() {
    setError(null);
    try {
      const blob = await renderTicketImage(picks);
      const file = new File([blob], "bashiri-tiketi.png", { type: "image/png" });
      const data: ShareData = { title: "Tiketi ya Bashiri", text: "Angalia tiketi yangu ya Bashiri 👇", url };
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ ...data, files: [file] });
      else if (navigator.share) await navigator.share(data);
      else setShareOpen(true);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setShareOpen(true);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Imeshindwa kunakili. Bonyeza link kwa muda mrefu kuinakili.");
    }
  }

  if (!picks.length) return null;

  const btn = "flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-2xl border-2 border-[var(--brand-blue-strong)] px-2 text-xs font-black transition active:translate-y-0.5 min-[420px]:px-3 min-[420px]:text-sm";

  return (
    <div className="print:hidden">
      <div className="mt-6 grid grid-cols-2 gap-2 min-[420px]:grid-cols-3">
        <button type="button" onClick={() => void downloadImage()} disabled={busy === "image"} className={`${btn} bg-[var(--surface-1)] text-[var(--text-1)] shadow-[0_4px_0_0_#1C1712] disabled:opacity-60`}>
          <Download size={16} /> {busy === "image" ? "Inaandaa…" : "Pakua"}
        </button>
        <button type="button" onClick={() => window.print()} className={`${btn} bg-[var(--surface-1)] text-[var(--text-1)] shadow-[0_4px_0_0_#1C1712]`}>
          <Printer size={16} /> Print
        </button>
        <button type="button" onClick={() => setShareOpen(true)} className={`${btn} col-span-2 bg-[var(--brand-highlight)] text-[#1C1712] shadow-[0_4px_0_0_#1C1712] min-[420px]:col-span-1`}>
          <Share2 size={16} /> Shiriki
        </button>
      </div>
      {error && <p role="alert" className="mt-2 rounded-xl bg-[var(--status-danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--status-danger)]">{error}</p>}

      <AnimatePresence>
        {shareOpen && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-black/55 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center sm:py-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setShareOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Shiriki tiketi"
              initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="my-auto max-h-[calc(100dvh-1.5rem-env(safe-area-inset-bottom))] w-full max-w-sm overflow-y-auto rounded-[28px] border-2 border-[var(--brand-blue-strong)] bg-[var(--surface-1)] p-4 shadow-[0_8px_0_0_#1C1712] sm:p-5"
              style={{ marginBottom: "env(safe-area-inset-bottom)" }}
            >
              <div className="flex items-center justify-between">
                <p className="text-lg font-black text-[var(--brand-blue-strong)]">Shiriki tiketi</p>
                <button type="button" onClick={() => setShareOpen(false)} aria-label="Funga" className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]"><X size={16} /></button>
              </div>
              <p className="mt-1 text-xs leading-5 text-[var(--text-2)]">Mtu akifungua link hii au akiskani QR, ataona tiketi yako na anaweza kuitumia kama yake.</p>

              <div className="mx-auto mt-4 w-full max-w-[224px] rounded-2xl border-2 border-[var(--brand-blue-strong)] bg-white p-3">
                <QRCodeSVG value={url} size={200} level="L" fgColor="#1C1712" bgColor="#FFFFFF" className="h-auto w-full" />
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[var(--border-2)] bg-white px-3 py-2">
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--text-2)]">{url}</span>
                <button type="button" onClick={() => void copyLink()} className="flex shrink-0 items-center gap-1 rounded-xl bg-[var(--brand-blue-strong)] px-3 py-1.5 text-xs font-black text-[#FFF8EC]">
                  {copied ? <><Check size={13} /> Imenakiliwa</> : <><Copy size={13} /> Nakili</>}
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Angalia tiketi yangu ya Bashiri 👇\n${url}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center justify-center rounded-2xl bg-[#1FA855] text-sm font-black text-white"
                >
                  WhatsApp
                </a>
                <button type="button" onClick={() => void shareNative()} className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border-2 border-[var(--brand-blue-strong)] text-sm font-black text-[var(--text-1)]">
                  <Share2 size={15} /> Zaidi…
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
