"use client";
import { useState, useRef, useEffect } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import { AlertCircle, Loader2, Pause, Play, Scissors, X } from "lucide-react";

const MIN_DURATION_SECONDS = 1;

interface VideoTrimmerProps {
  videoFile: File;
  videoUrl: string;
  originalDuration: number;
  maxDuration: number;
  onTrimComplete: (trimmedFile: File, durationSeconds: number) => void;
  onCancel: () => void;
  onTrimError?: (message: string) => void;
}

async function loadFFmpegEngine(onProgress: (progress: number) => void): Promise<FFmpeg> {
  const ffmpeg = new FFmpeg();
  ffmpeg.on("log", ({ message }) => console.debug("[FFmpeg]", message));
  ffmpeg.on("progress", ({ progress }) => onProgress(Math.round(progress * 100)));

  const cdnURLs = [
    "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm",
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm",
    "https://unpkg.com/@ffmpeg/core@0.11.0/dist/esm",
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.11.0/dist/esm",
  ];
  let lastError: unknown = null;

  for (const baseURL of cdnURLs) {
    try {
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
      });
      return ffmpeg;
    } catch (error) {
      console.warn(`Failed to load FFmpeg from ${baseURL}:`, error);
      lastError = error;
    }
  }

  ffmpeg.terminate();
  const reason = lastError instanceof Error ? lastError.message : "unknown error";
  throw new Error(`Failed to load FFmpeg from all CDN sources. Last error: ${reason}`);
}

export function VideoTrimmer({
  videoFile,
  videoUrl,
  originalDuration,
  maxDuration,
  onTrimComplete,
  onCancel,
  onTrimError,
}: VideoTrimmerProps) {
  const isMobile = typeof navigator !== "undefined" && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(Math.min(maxDuration, originalDuration));
  const [isTrimming, setIsTrimming] = useState(false);
  const [trimProgress, setTrimProgress] = useState(0);
  const [ffmpegLoaded, setFfmpegLoaded] = useState(false);
  const [loadingFfmpeg, setLoadingFfmpeg] = useState(true);
  const [ffmpegLoadError, setFfmpegLoadError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [previewTime, setPreviewTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (isMobile) return;
    let active = true;
    let loadedEngine: FFmpeg | null = null;

    void loadFFmpegEngine(setTrimProgress)
      .then((ffmpeg) => {
        loadedEngine = ffmpeg;
        if (!active) {
          ffmpeg.terminate();
          return;
        }
        ffmpegRef.current = ffmpeg;
        setFfmpegLoaded(true);
        setFfmpegLoadError(null);
      })
      .catch((error: unknown) => {
        console.error("Failed to load FFmpeg:", error);
        if (active) {
          setFfmpegLoaded(false);
          setFfmpegLoadError(error instanceof Error ? error.message : "Imeshindwa kupakia kihariri cha video.");
        }
      })
      .finally(() => {
        if (active) setLoadingFfmpeg(false);
      });

    return () => {
      active = false;
      loadedEngine?.terminate();
      if (ffmpegRef.current === loadedEngine) ffmpegRef.current = null;
    };
  }, [isMobile, retryToken]);

  const handleTrim = async () => {
    if (!ffmpegRef.current || !ffmpegLoaded) {
      console.error("FFmpeg not loaded");
      return;
    }

    try {
      setIsTrimming(true);
      setTrimProgress(0);

      const ffmpeg = ffmpegRef.current;
      
      // Write input file
      await ffmpeg.writeFile("input.mp4", await fetchFile(videoFile));

      // Trim video using ffmpeg
      const duration = endTime - startTime;
      await ffmpeg.exec([
        "-i",
        "input.mp4",
        "-ss",
        startTime.toString(),
        "-t",
        duration.toString(),
        "-c",
        "copy",
        "output.mp4",
      ]);

      // Read output file
      const data = await ffmpeg.readFile("output.mp4");
      if (typeof data === "string") throw new Error("Kihariri kilitoa faili lisilosomeka.");
      const outputBytes = new Uint8Array(data.byteLength);
      outputBytes.set(data);
      const blob = new Blob([outputBytes.buffer], { type: "video/mp4" });
      const trimmedFile = new File([blob], videoFile.name, { type: "video/mp4" });

      // Clean up
      await ffmpeg.deleteFile("input.mp4");
      await ffmpeg.deleteFile("output.mp4");

      onTrimComplete(trimmedFile, duration);
    } catch (error) {
      console.error("Trim failed:", error);
      onTrimError?.("Imeshindwa kukata video. Tafadhali jaribu tena au tumia video fupi zaidi.");
    } finally {
      setIsTrimming(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handlePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch((error: unknown) => {
        console.error("Failed to play video preview:", error);
        setPlaybackError("Imeshindwa kucheza video hii. Chagua faili jingine au jaribu tena.");
      });
    } else {
      video.pause();
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setPreviewTime(videoRef.current.currentTime);
      
      // Auto-pause if we reach the end time
      if (videoRef.current.currentTime >= endTime) {
        videoRef.current.pause();
        setIsPlaying(false);
        videoRef.current.currentTime = startTime;
      }
    }
  };

  const handleSeek = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setPreviewTime(time);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-trimmer-title"
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[var(--border-2)] bg-[var(--surface-1)] p-4 text-[var(--text-1)] shadow-[var(--shadow-surface)] sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-3 sm:mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]">
              <Scissors size={18} />
            </div>
            <div>
              <h2 id="video-trimmer-title" className="text-base font-black text-[var(--text-1)] sm:text-lg">Kata video</h2>
              <p className="text-xs text-[var(--text-2)]">Chagua sehemu ya sekunde {maxDuration}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Funga video editor"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text-2)] transition-colors hover:bg-[var(--border-2)]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative mb-4 aspect-video overflow-hidden rounded-2xl border border-[var(--border-2)] bg-black">
          <video
            ref={videoRef}
            src={videoUrl}
            aria-label="Hakiki sehemu ya video"
            className="h-full w-full object-contain"
            onTimeUpdate={handleTimeUpdate}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
          />
          
          <button
            type="button"
            onClick={handlePlayPause}
            aria-label={isPlaying ? "Sitisha hakiki" : "Cheza hakiki"}
            className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors hover:bg-black/35"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
              {isPlaying ? <Pause size={24} /> : <Play size={24} />}
            </span>
          </button>

          <div className="absolute bottom-3 left-3 right-3 flex justify-between">
            <span className="rounded bg-black/65 px-2 py-1 text-xs font-bold text-white">
              {formatTime(previewTime)}
            </span>
            <span className="rounded bg-black/65 px-2 py-1 text-xs font-bold text-white">
              {formatTime(originalDuration)}
            </span>
          </div>
        </div>
        {playbackError && <p role="alert" className="mb-4 rounded-xl bg-[var(--status-danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--status-danger)]">{playbackError}</p>}

        <div className="mb-4 space-y-3 sm:mb-6">
          <div className="flex justify-between text-xs font-semibold text-[var(--text-2)]">
            <span>Mwanzo: {formatTime(startTime)}</span>
            <span>Mwisho: {formatTime(endTime)}</span>
          </div>

          <div className="relative h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="absolute inset-y-0 rounded-full bg-[var(--brand-blue)]"
              style={{
                left: `${(startTime / originalDuration) * 100}%`,
                width: `${((endTime - startTime) / originalDuration) * 100}%`,
              }}
            />
          </div>

          <label className="block text-xs font-semibold text-[var(--text-2)]">
            Mwanzo wa sehemu
            <input
              type="range"
              min={0}
              max={Math.max(0, endTime - MIN_DURATION_SECONDS)}
              step="0.1"
              value={startTime}
              onChange={(event) => {
                const nextStart = Number(event.target.value);
                setStartTime(nextStart);
                if (videoRef.current) videoRef.current.currentTime = nextStart;
              }}
              className="mt-2 min-h-8 w-full accent-[var(--brand-blue)]"
            />
          </label>
          <label className="block text-xs font-semibold text-[var(--text-2)]">
            Mwisho wa sehemu
            <input
              type="range"
              min={Math.min(originalDuration, startTime + MIN_DURATION_SECONDS)}
              max={originalDuration}
              step="0.1"
              value={endTime}
              onChange={(event) => {
                const nextEnd = Number(event.target.value);
                setEndTime(nextEnd);
                if (videoRef.current) videoRef.current.currentTime = nextEnd;
              }}
              className="mt-2 min-h-8 w-full accent-[var(--brand-blue)]"
            />
          </label>

          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => handleSeek(startTime)}
              className="min-h-10 rounded-xl border border-[var(--border-2)] bg-[var(--surface-1)] px-3 py-2 text-xs font-semibold text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]"
            >
              Rukia mwanzo
            </button>
            <button
              type="button"
              onClick={() => handleSeek(endTime)}
              className="min-h-10 rounded-xl border border-[var(--border-2)] bg-[var(--surface-1)] px-3 py-2 text-xs font-semibold text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]"
            >
              Rukia mwisho
            </button>
          </div>
        </div>

        {endTime - startTime > maxDuration && (
          <div className="mb-4 rounded-xl border border-[var(--status-warning-soft)] bg-[var(--status-warning-soft)] p-3">
            <p className="text-center text-xs font-semibold text-[var(--status-warning)]">
              Sehemu iliyochaguliwa ni sekunde {Math.round(endTime - startTime)}. Kikomo ni sekunde {maxDuration}.
            </p>
          </div>
        )}

        {loadingFfmpeg && !isMobile && (
          <div role="status" className="mb-4 rounded-xl border border-[var(--border-2)] bg-[var(--surface-2)] p-4">
            <div className="mb-3 flex items-center justify-center gap-3">
              <Loader2 size={20} className="animate-spin text-[var(--brand-blue)]" />
              <span className="text-sm font-semibold text-[var(--text-1)]">Inafungua kihariri cha video...</span>
            </div>
            <p className="text-center text-xs text-[var(--text-2)]">
              Hii inaweza kuchukua sekunde chache.
            </p>
          </div>
        )}

        {(isMobile || (!ffmpegLoaded && !loadingFfmpeg)) && (
          <div className="mb-4 rounded-xl border border-[var(--status-danger-soft)] bg-[var(--status-danger-soft)] p-4">
            <div className="mb-3 flex items-center justify-center gap-2">
              <AlertCircle size={16} className="shrink-0 text-[var(--status-danger)]" />
              <p className="text-center text-xs text-[var(--status-danger)]" role="alert">
                {isMobile
                  ? "Kukata video ndefu hakupatikani kwenye simu kwa sasa. Chagua video ya sekunde 60 au fupi."
                  : ffmpegLoadError ?? "Imeshindwa kupakia kihariri cha video. Jaribu tena au chagua video fupi."}
              </p>
            </div>
            {!isMobile && (
              <button
                type="button"
                onClick={() => {
                  setLoadingFfmpeg(true);
                  setFfmpegLoaded(false);
                  setFfmpegLoadError(null);
                  setRetryToken((token) => token + 1);
                }}
                className="min-h-10 w-full rounded-lg bg-[var(--status-danger)] px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                Jaribu Tena
              </button>
            )}
          </div>
        )}

        {isTrimming && (
          <div className="mb-4 rounded-xl border border-[var(--border-2)] bg-[var(--surface-2)] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--text-2)]">Inakata video...</span>
              <span className="text-sm font-bold text-[var(--text-1)]">{trimProgress}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Maendeleo ya kukata video"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={trimProgress}
              className="h-2 overflow-hidden rounded-full bg-[var(--surface-1)]"
            >
              <div
                className="h-full rounded-full bg-[var(--status-success)] transition-all duration-300"
                style={{ width: `${trimProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={handleTrim}
            disabled={!ffmpegLoaded || isTrimming || endTime - startTime > maxDuration}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-blue-strong)] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-blue)] disabled:cursor-not-allowed disabled:opacity-50 sm:py-4 sm:text-base"
          >
            {isTrimming ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Inakata...</span>
              </>
            ) : (
              <>
                <Scissors size={18} />
                <span>Kata na endelea</span>
              </>
            )}
          </button>
          
          <button
            type="button"
            onClick={onCancel}
            disabled={isTrimming}
            className="min-h-11 w-full rounded-2xl border border-[var(--border-2)] bg-[var(--surface-1)] px-4 py-3 text-sm font-semibold text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)] disabled:opacity-50 sm:text-base"
          >
            Ghairi
          </button>
        </div>
      </div>
    </div>
  );
}
