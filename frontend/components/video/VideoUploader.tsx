"use client";

import { useRef, useState } from "react";
import { Check, Film, Loader2, Upload, X } from "lucide-react";
import { inspectVideoDuration } from "@/lib/api/mic";

const MAX_DURATION_SECONDS = 60;
const MIN_DURATION_SECONDS = 1;
const MOBILE_MAX_FILE_SIZE_MB = 20;
const DESKTOP_MAX_FILE_SIZE_MB = 50;

interface VideoUploaderProps {
  selectedFile: File | null;
  duration: number;
  previewUrl: string | null;
  onVideoSelected: (file: File, duration: number) => void;
  onClearSelection: () => void;
  onShowTrimmer?: () => void;
  onPost?: () => void;
}

function getMaxFileSizeMB() {
  const isMobile = typeof navigator !== "undefined" && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  return isMobile ? MOBILE_MAX_FILE_SIZE_MB : DESKTOP_MAX_FILE_SIZE_MB;
}

export function VideoUploader({
  selectedFile,
  duration,
  previewUrl,
  onVideoSelected,
  onClearSelection,
  onShowTrimmer,
  onPost,
}: VideoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [inspecting, setInspecting] = useState(false);
  const [loadedPreviewUrl, setLoadedPreviewUrl] = useState<string | null>(null);
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setError("");
    const maxFileSizeMB = getMaxFileSizeMB();
    if (file.size > maxFileSizeMB * 1024 * 1024) {
      setError(`Faili ni kubwa sana. Ukubwa wa juu ni ${maxFileSizeMB}MB kwa kifaa hiki.`);
      input.value = "";
      return;
    }

    if (!file.type.startsWith("video/")) {
      setError("Tafadhali chagua faili la video.");
      input.value = "";
      return;
    }

    setInspecting(true);
    try {
      const fileDuration = await inspectVideoDuration(file);
      if (!Number.isFinite(fileDuration) || fileDuration < MIN_DURATION_SECONDS) {
        setError(`Video lazima iwe na urefu wa angalau sekunde ${MIN_DURATION_SECONDS}.`);
        input.value = "";
        return;
      }
      onVideoSelected(file, fileDuration);
    } catch (loadError) {
      console.error("Failed to inspect selected Mic video:", loadError);
      setError(loadError instanceof Error ? loadError.message : "Imeshindwa kusoma video hii.");
      input.value = "";
    } finally {
      setInspecting(false);
    }
  }

  function handleReplaceVideo() {
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    onClearSelection();
  }

  const previewReady = previewUrl !== null && loadedPreviewUrl === previewUrl;
  const previewFailed = previewUrl !== null && failedPreviewUrl === previewUrl;

  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-8 sm:px-5">
      <div className="overflow-hidden rounded-3xl border border-[var(--border-2)] bg-[var(--surface-1)] shadow-[var(--shadow-surface)]">
        <div className="relative min-h-56 bg-black">
          {previewUrl ? (
            <>
              <video
                key={previewUrl}
                src={previewUrl}
                muted
                playsInline
                preload="metadata"
                controls
                aria-label={selectedFile ? `Hakiki video ${selectedFile.name}` : "Hakiki video uliyochagua"}
                className="aspect-video max-h-[65vh] w-full bg-black object-contain"
                onLoadedData={() => setLoadedPreviewUrl(previewUrl)}
                onError={() => setFailedPreviewUrl(previewUrl)}
              />
              {!previewReady && !previewFailed && (
                <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-9 w-9 animate-spin rounded-full border-4 border-white/35 border-t-white" />
                </div>
              )}
              {previewFailed && (
                <p role="alert" className="absolute inset-x-4 bottom-4 rounded-xl bg-black/75 px-3 py-2 text-center text-xs font-medium text-white">
                  Video imeshindwa kuonyeshwa hapa. Unaweza kuchagua faili jingine.
                </p>
              )}
              <span className="absolute right-3 top-3 rounded-full bg-black/75 px-3 py-1.5 text-xs font-bold text-white">
                {duration.toFixed(1)}s / {MAX_DURATION_SECONDS}s
              </span>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={inspecting}
              className="flex aspect-video w-full flex-col items-center justify-center bg-[var(--surface-1)] px-6 text-center transition-colors hover:bg-[var(--surface-2)]"
            >
              <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]">
                <Upload size={28} />
              </span>
              <span className="text-base font-bold text-[var(--text-1)] sm:text-lg">Chagua video ya mechi</span>
              <span className="mt-2 text-sm text-[var(--text-2)]">Video ya sekunde {MIN_DURATION_SECONDS}–{MAX_DURATION_SECONDS} inahitajika</span>
              <span className="mt-1 text-xs text-[var(--text-3)]">Hadi 20MB kwenye simu au 50MB kwenye kompyuta</span>
            </button>
          )}
        </div>

        <div className="space-y-4 p-4 sm:p-6">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            disabled={inspecting}
            onChange={handleFileSelect}
            className="hidden"
          />

          {selectedFile && (
            <div className="flex items-center gap-3 rounded-2xl bg-[var(--surface-2)] p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]">
                <Film size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[var(--text-1)]">{selectedFile.name}</p>
                <p className="text-xs text-[var(--text-3)]">
                  {duration.toFixed(1)} sekunde · {(selectedFile.size / (1024 * 1024)).toFixed(1)}MB
                </p>
              </div>
            </div>
          )}

          {duration > MAX_DURATION_SECONDS && (
            <div className="rounded-2xl border border-[var(--status-warning-soft)] bg-[var(--status-warning-soft)] px-4 py-3">
              <p className="text-center text-xs font-bold text-[var(--status-warning)]">
                Video yako ni sekunde {duration.toFixed(1)}. Chagua sehemu ya sekunde {MAX_DURATION_SECONDS} utakayoshiriki.
              </p>
            </div>
          )}

          {error && <p role="alert" className="rounded-xl bg-[var(--status-danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--status-danger)]">{error}</p>}
          {inspecting && <p role="status" className="flex items-center justify-center gap-2 text-xs font-semibold text-[var(--text-2)]"><Loader2 size={15} className="animate-spin text-[var(--brand-blue)]" /> Inasoma muda wa video...</p>}

          {selectedFile ? (
            <div className="space-y-3">
              {duration > MAX_DURATION_SECONDS ? (
                <button
                  type="button"
                  onClick={onShowTrimmer}
                  disabled={inspecting}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--status-warning)] px-4 py-3 font-bold text-white transition-opacity hover:opacity-90"
                >
                  <Film size={18} />
                  <span>Kata video hadi sekunde {MAX_DURATION_SECONDS}</span>
                </button>
              ) : (
                onPost && (
                  <button
                    type="button"
                    onClick={onPost}
                    disabled={inspecting}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-blue-strong)] px-4 py-3 font-bold text-white transition-colors hover:bg-[var(--brand-blue)]"
                  >
                    <Check size={18} />
                    <span>Post video</span>
                  </button>
                )
              )}
              <button
                type="button"
                onClick={handleReplaceVideo}
                disabled={inspecting}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-2)] bg-[var(--surface-1)] px-4 py-3 font-semibold text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]"
              >
                <X size={17} />
                <span>Badilisha video</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={inspecting}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-blue-strong)] px-4 py-3 font-bold text-white transition-colors hover:bg-[var(--brand-blue)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Upload size={18} />
              <span>Chagua video</span>
            </button>
          )}

          <p className="text-center text-xs text-[var(--text-3)]">
            Video za sekunde {MIN_DURATION_SECONDS}–{MAX_DURATION_SECONDS}; faili hadi 20MB kwenye simu au 50MB kwenye kompyuta.
          </p>
        </div>
      </div>
    </section>
  );
}
