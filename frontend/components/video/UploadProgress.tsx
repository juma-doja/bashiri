"use client";

import { CheckCircle, CloudUpload, Loader2, XCircle } from "lucide-react";

interface UploadProgressProps {
  progress: number;
  status: "uploading" | "processing" | "completed" | "error";
  error?: string;
  onClose?: () => void;
}

const STATUS_COPY = {
  uploading: { title: "Inapakia video...", detail: "Tafadhali subiri, usifunge programu.", color: "var(--brand-blue)" },
  processing: { title: "Inashughulikia video...", detail: "Video yako inapokewa na kuhifadhiwa.", color: "var(--brand-blue)" },
  completed: { title: "Imefanikiwa!", detail: "Video yako imeshapakiwa kikamilifu.", color: "var(--status-success)" },
  error: { title: "Imeshindwa kupakia", detail: "Angalia ujumbe hapa chini kisha ujaribu tena.", color: "var(--status-danger)" },
};

export function UploadProgress({ progress, status, error, onClose }: UploadProgressProps) {
  const statusCopy = STATUS_COPY[status];
  const safeProgress = Math.min(100, Math.max(0, progress));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 pt-safe backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="mic-upload-status"
        aria-live="polite"
        className="w-full max-w-sm rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-6 text-[var(--text-1)] sm:p-8 shadow-[var(--card-shadow)]"
      >
        <div className="mb-5 flex justify-center">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-full"
            style={{ background: `color-mix(in srgb, ${statusCopy.color} 12%, var(--surface-1))`, color: statusCopy.color }}
          >
            {status === "uploading" || status === "processing" ? (
              <CloudUpload size={30} />
            ) : status === "completed" ? (
              <CheckCircle size={30} />
            ) : (
              <XCircle size={30} />
            )}
          </div>
        </div>

        <div className="mb-5 text-center">
          <h2 id="mic-upload-status" className="text-lg font-black sm:text-xl" style={{ color: statusCopy.color }}>
            {statusCopy.title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--text-2)]">{statusCopy.detail}</p>
          {error && <p role="alert" className="mt-3 rounded-xl bg-[var(--status-danger-soft)] px-3 py-2 text-sm font-semibold text-[var(--status-danger)]">{error}</p>}
        </div>

        {(status === "uploading" || status === "processing") && (
          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-2)]">
              <span>{status === "uploading" ? "Maendeleo" : "Inahifadhi"}</span>
              <span>{Math.round(safeProgress)}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Maendeleo ya kupakia video"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(safeProgress)}
              className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]"
            >
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{ width: `${safeProgress}%`, background: statusCopy.color }}
              />
            </div>
            {status === "processing" && <Loader2 size={16} className="mx-auto mt-4 animate-spin text-[var(--brand-blue)]" aria-hidden="true" />}
          </div>
        )}

        {status === "error" && (
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full rounded-2xl bg-[var(--brand-blue-strong)] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-blue)]"
          >
            Sawa, jaribu tena
          </button>
        )}
      </section>
    </div>
  );
}
