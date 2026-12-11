"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Mic, X } from "lucide-react";
import { MoodSelector } from "@/components/mic/MoodSelector";
import { UploadProgress } from "@/components/video/UploadProgress";
import { VideoTrimmer } from "@/components/video/VideoTrimmer";
import { VideoUploader } from "@/components/video/VideoUploader";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import {
  canPost,
  createMicReaction,
  getUploadSignature,
  uploadVideoResilient,
  type MicTeamSide,
} from "@/lib/api/mic";

const MAX_DURATION_SECONDS = 60;
const MIN_DURATION_SECONDS = 1;

const MOOD_DETAILS: Record<string, { emoji: string; label: string }> = {
  FUNNY: { emoji: "😂", label: "Funny" },
  FIRE: { emoji: "🔥", label: "Fire" },
  ANGRY: { emoji: "😡", label: "Angry" },
  RESPECT: { emoji: "👏", label: "Respect" },
  SHOCK: { emoji: "🤯", label: "Shock" },
  PAIN: { emoji: "💔", label: "Pain" },
};

const TEAM_SIDE_OPTIONS: Array<{ value: MicTeamSide; label: string; description: string }> = [
  { value: "HOME", label: "Home fans", description: "Mashabiki wa timu ya nyumbani" },
  { value: "AWAY", label: "Away fans", description: "Mashabiki wa timu ya ugenini" },
  { value: "NEUTRAL", label: "Neutral", description: "Huna upande maalum" },
];

type UploadStatus = "idle" | "uploading" | "processing" | "completed" | "error";

export default function MicRecordPage() {
  const searchParams = useSearchParams();
  const queryTeamSide = searchParams.get("team_side");
  const initialTeamSide: MicTeamSide | null =
    queryTeamSide === "HOME" || queryTeamSide === "AWAY" ? queryTeamSide : null;

  return <MicRecordFlow key={initialTeamSide ?? "none"} initialTeamSide={initialTeamSide} />;
}

function MicRecordFlow({ initialTeamSide }: { initialTeamSide: MicTeamSide | null }) {
  const router = useRouter();
  const params = useParams();
  const matchId = Number(params.matchId);
  const { requireAuth } = useRequireAuth();

  const [mood, setMood] = useState("");
  const [teamSide, setTeamSide] = useState<MicTeamSide | null>(initialTeamSide);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showTrimmer, setShowTrimmer] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>("idle");
  const [uploadError, setUploadError] = useState("");
  const [trimError, setTrimError] = useState("");
  const objectUrlRef = useRef<string | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const postingRef = useRef(false);

  const handleVideoSelected = useCallback((file: File, fileDuration: number) => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setSelectedFile(file);
    setDuration(fileDuration);
    setPreviewUrl(url);
  }, []);

  const handleClearVideo = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setSelectedFile(null);
    setDuration(0);
    setPreviewUrl(null);
  }, []);

  const handleVideoTrimmed = useCallback((trimmedFile: File, trimmedDuration: number) => {
    handleVideoSelected(trimmedFile, trimmedDuration);
    setShowTrimmer(false);
  }, [handleVideoSelected]);

  const handleTrimFailure = useCallback((message: string) => {
    setTrimError(message);
    setShowTrimmer(false);
  }, []);

  function handleShowTrimmer() {
    if (selectedFile && previewUrl && duration > MAX_DURATION_SECONDS) setShowTrimmer(true);
  }

  async function handlePost() {
    if (!selectedFile || postingRef.current) return;
    if (!requireAuth("Ingia ili kushiriki video yako ya Bashiri Mic.")) return;
    if (!Number.isSafeInteger(matchId) || matchId < 1) {
      setUploadStatus("error");
      setUploadError("Mechi haijatambuliwa. Rudi kwenye ukurasa wa mechi ujaribu tena.");
      return;
    }
    if (!mood) {
      setUploadStatus("error");
      setUploadError("Chagua mood kabla ya kupost video.");
      return;
    }
    if (!teamSide) {
      setUploadStatus("error");
      setUploadError("Chagua upande wa mashabiki kabla ya kupost video.");
      return;
    }
    if (!Number.isFinite(duration) || duration < MIN_DURATION_SECONDS || duration > MAX_DURATION_SECONDS) {
      setUploadStatus("error");
      setUploadError(`Video lazima iwe kati ya sekunde ${MIN_DURATION_SECONDS} na ${MAX_DURATION_SECONDS}.`);
      return;
    }

    postingRef.current = true;
    setUploadStatus("uploading");
    setUploadProgress(0);
    setUploadError("");

    try {
      const eligibility = await canPost(matchId);
      if (!eligibility.can_post) {
        setUploadStatus("error");
        setUploadError(eligibility.reason || "Mechi bado haijaisha. Subiri kabla ya kupost video.");
        return;
      }

      const signature = await getUploadSignature();
      if (!signature) throw new Error("Ingia kwenye akaunti yako ili kupakia video.");

      const upload = await uploadVideoResilient(selectedFile, signature, setUploadProgress);
      const uploadedDuration = upload.duration || Math.round(duration);
      if (uploadedDuration < MIN_DURATION_SECONDS || uploadedDuration > MAX_DURATION_SECONDS) {
        throw new Error(`Video iliyopakiwa lazima iwe kati ya sekunde ${MIN_DURATION_SECONDS} na ${MAX_DURATION_SECONDS}. Kata video kisha ujaribu tena.`);
      }

      setUploadProgress(100);
      setUploadStatus("processing");
      await createMicReaction({
        match: matchId,
        video_url: upload.secure_url,
        duration_seconds: uploadedDuration,
        mood,
        team_side: teamSide,
        bytes: upload.bytes,
      });

      setUploadStatus("completed");
      redirectTimerRef.current = setTimeout(() => {
        router.push(`/match/${matchId}/mic`);
      }, 1500);
    } catch (error: unknown) {
      console.error("Failed to upload Mic reaction:", error);
      setUploadStatus("error");
      setUploadError(error instanceof Error ? error.message : "Imeshindwa kupakia video. Jaribu tena.");
    } finally {
      postingRef.current = false;
    }
  }

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const selectedMood = MOOD_DETAILS[mood];

  return (
    <main className="create-flow-page min-h-dvh pb-8">
      <header className="mx-auto flex w-full max-w-4xl items-center gap-3 px-4 pt-safe pt-6 pb-5 sm:px-5">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Rudi nyuma"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)]"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-blue-strong)] text-white">
          <Mic size={19} />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-[var(--brand-blue)]">Bashiri Mic</p>
          <h1 className="truncate text-lg font-black text-[var(--brand-blue-strong)] sm:text-xl">
            {!mood ? "Chagua mood yako" : teamSide ? "Shiriki video ya mechi" : "Chagua upande wako"}
          </h1>
        </div>
      </header>

      {!mood ? (
        <section className="mx-auto w-full max-w-4xl px-4 sm:px-5">
          <div className="mb-5 rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-5 sm:p-6 shadow-[var(--card-shadow)]">
            <p className="mb-2 text-xs font-bold text-[var(--brand-blue)]">HATUA YA 1 KATI YA 3</p>
            <h2 className="text-xl font-black text-[var(--brand-blue-strong)] sm:text-2xl">Chagua Mood Yako</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-2)]">
              Kabla ya kuongeza video, tuambie unahisije kuhusu mechi hii.
            </p>
          </div>
          <MoodSelector selected={mood} onSelect={setMood} />
        </section>
      ) : (
        <>
          <section className="mx-auto mb-4 flex w-full max-w-4xl items-center justify-between gap-3 px-4 sm:px-5">
            <div className="flex min-w-0 items-center gap-3 rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] px-4 py-3 shadow-[var(--card-shadow)]">
              <span className="text-2xl" aria-hidden="true">{selectedMood?.emoji ?? "🎥"}</span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-3)]">Mood iliyochaguliwa</p>
                <p className="truncate text-sm font-bold text-[var(--text-1)]">{selectedMood?.label ?? mood}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMood("");
                setTeamSide(null);
              }}
              className="min-h-11 shrink-0 rounded-xl border border-[var(--border-2)] bg-[var(--surface-1)] px-3 text-xs font-bold text-[var(--brand-blue)]"
            >
              Badilisha mood
            </button>
          </section>

          {teamSide === null ? (
            <section className="mx-auto w-full max-w-4xl px-4 pb-8 sm:px-5">
              <div className="mb-4 rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-5 sm:p-6 shadow-[var(--card-shadow)]">
                <p className="mb-2 text-xs font-bold text-[var(--brand-blue)]">HATUA YA 2 KATI YA 3</p>
                <h2 className="text-xl font-black text-[var(--brand-blue-strong)] sm:text-2xl">Unaunga mkono upande gani?</h2>
                <p className="mt-2 text-sm leading-6 text-[var(--text-2)]">
                  Chaguo hili huweka video yako kwenye kichujio sahihi cha Bashiri Mic.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {TEAM_SIDE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTeamSide(option.value)}
                    className="min-h-24 rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 text-left transition-colors hover:border-[var(--brand-blue)] hover:bg-[var(--surface-2)] shadow-[var(--card-shadow)]"
                  >
                    <span className="block text-sm font-black text-[var(--brand-blue)]">{option.label}</span>
                    <span className="mt-1 block text-xs leading-5 text-[var(--text-2)]">{option.description}</span>
                    {option.value === "NEUTRAL" && (
                      <span className="mt-2 block text-[11px] font-semibold text-[var(--text-3)]">
                        Itaonekana kwenye kichujio Wote.
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <>
              <section className="mx-auto mb-4 flex w-full max-w-4xl items-center justify-between gap-3 px-4 sm:px-5">
                <div className="min-w-0 rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] px-4 py-3 shadow-[var(--card-shadow)]">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-3)]">HATUA YA 3 KATI YA 3 · UPANDE</p>
                  <p className="text-sm font-bold text-[var(--text-1)]">
                    {TEAM_SIDE_OPTIONS.find((option) => option.value === teamSide)?.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTeamSide(null)}
                  className="min-h-11 shrink-0 rounded-xl border border-[var(--border-2)] bg-[var(--surface-1)] px-3 text-xs font-bold text-[var(--brand-blue)]"
                >
                  Badilisha upande
                </button>
              </section>
              <VideoUploader
                selectedFile={selectedFile}
                duration={duration}
                previewUrl={previewUrl}
                onVideoSelected={handleVideoSelected}
                onClearSelection={handleClearVideo}
                onShowTrimmer={handleShowTrimmer}
                onPost={handlePost}
              />
            </>
          )}
        </>
      )}

      {showTrimmer && selectedFile && previewUrl && (
        <VideoTrimmer
          videoFile={selectedFile}
          videoUrl={previewUrl}
          originalDuration={duration}
          maxDuration={MAX_DURATION_SECONDS}
          onTrimComplete={handleVideoTrimmed}
          onCancel={() => setShowTrimmer(false)}
          onTrimError={handleTrimFailure}
        />
      )}

      <AnimatePresence>
        {trimError && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-5 backdrop-blur-sm"
            onClick={() => setTrimError("")}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="mic-trim-error-title"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-6 text-[var(--text-1)] shadow-[var(--card-shadow)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 id="mic-trim-error-title" className="text-xl font-black">Imeshindikana</h2>
                <button
                  type="button"
                  onClick={() => setTrimError("")}
                  aria-label="Funga ujumbe wa hitilafu"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text-2)]"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="mb-6 flex flex-col items-center text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#D97706] text-white">
                  <span className="text-2xl" aria-hidden="true">⚠️</span>
                </div>
                <p role="alert" className="text-sm leading-6 text-[var(--text-2)]">{trimError}</p>
              </div>
              <button
                type="button"
                onClick={() => setTrimError("")}
                className="min-h-12 w-full rounded-2xl bg-[var(--brand-blue-strong)] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-blue)]"
              >
                Sawa
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {uploadStatus !== "idle" && (
        <UploadProgress
          progress={uploadProgress}
          status={uploadStatus}
          error={uploadError}
          onClose={() => {
            setUploadStatus("idle");
            setUploadProgress(0);
            setUploadError("");
          }}
        />
      )}
    </main>
  );
}
