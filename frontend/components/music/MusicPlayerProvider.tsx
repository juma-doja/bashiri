"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ListMusic, Music2, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/stores/auth.store";
import { DraggableFloatingActions } from "@/components/navigation/DraggableFloatingActions";
import { getMyMusicTracks, MusicTrack } from "@/lib/api/music";

export type Track = {
  id: string;
  title: string;
  artist: string;
  genre: string;
  duration: string;
  src: string;
  accent: string;
  ownerTrackId?: number;
};

const EMPTY_TRACKS: Track[] = [];

export const TRACKS: Track[] = [
  { id: "matchday-energy", title: "Matchday Energy", artist: "Bashiri Sounds", genre: "Matchday", duration: "03:42", src: "/music/matchday-energy.mp3", accent: "#D4AF37" },
  { id: "golden-hour", title: "Golden Hour", artist: "Bashiri Sounds", genre: "Chill", duration: "04:08", src: "/music/golden-hour.mp3", accent: "#F59E0B" },
  { id: "stadium-lights", title: "Stadium Lights", artist: "Bashiri Sounds", genre: "Focus", duration: "02:56", src: "/music/stadium-lights.mp3", accent: "#22C55E" },
  { id: "last-whistle", title: "Last Whistle", artist: "Bashiri Sounds", genre: "Late Night", duration: "03:31", src: "/music/last-whistle.mp3", accent: "#38BDF8" },
];

type MusicPlayerContextValue = {
  currentTrack: Track;
  currentId: string;
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  selectTrack: (track: Track) => void;
  togglePlay: () => void;
  stepTrack: (direction: 1 | -1) => void;
  setProgress: (value: number) => void;
  setVolume: (value: number) => void;
  tracks: Track[];
  addUploadedTrack: (track: MusicTrack) => void;
  removeUploadedTrack: (trackId: number) => void;
};

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

function toTrack(track: MusicTrack): Track {
  return {
    id: `user-${track.id}`,
    ownerTrackId: track.id,
    title: track.title,
    artist: track.artist || track.owner_name || "Your library",
    genre: track.genre_label,
    duration: `${Math.floor(track.duration_seconds / 60).toString().padStart(2, "0")}:${(track.duration_seconds % 60).toString().padStart(2, "0")}`,
    src: track.audio_url,
    accent: "#38BDF8",
  };
}

export function useMusicPlayer() {
  const context = useContext(MusicPlayerContext);
  if (!context) throw new Error("useMusicPlayer must be used inside MusicPlayerProvider");
  return context;
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return "00:00";
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
}

function GlobalMiniPlayer() {
  const { currentTrack, isPlaying, progress, duration, volume, togglePlay, stepTrack, setProgress, setVolume } = useMusicPlayer();
  const [isVisible, setIsVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);

  if (!isVisible) {
    return (
      <DraggableFloatingActions
        storageKey="bashiri:music-player-position:v1"
        defaultCorner="right"
        ariaLabel="Music player inayohamishika. Buruta kuisogeza; tumia mishale au Home kwa keyboard."
      >
        <button
          onClick={() => setIsVisible(true)}
          aria-label="Onyesha music player"
          className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--brand-highlight)] bg-[var(--brand-orange)] text-[var(--brand-on-primary)] transition hover:scale-110"
          style={{ boxShadow: "0 0 20px color-mix(in srgb, var(--brand-blue) 30%, transparent)" }}
        >
          <Music2 size={16} className={isPlaying ? "animate-pulse" : ""} />
          {isPlaying && <span className="absolute inset-0 rounded-full border border-[var(--brand-orange)]" />}
        </button>
      </DraggableFloatingActions>
    );
  }

  return (
    <DraggableFloatingActions
      storageKey="bashiri:music-player-position:v1"
      defaultCorner="right"
      ariaLabel="Music player inayohamishika. Buruta sehemu ya jina la wimbo; tumia mishale au Home kwa keyboard."
      dragHandleSelector=".music-player-drag-handle"
    >
    <div className="w-[min(27rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--surface-1)] p-3 shadow-[var(--shadow-surface)] sm:p-4">
      <div className="flex items-center gap-3">
        <button onClick={() => setExpanded((value) => !value)} className="music-player-drag-handle flex min-h-10 min-w-0 flex-1 touch-none cursor-grab items-center gap-3 text-left active:cursor-grabbing" aria-label="Fungua controls au buruta music player">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-blue)]">
            <Music2 size={18} className="text-[var(--brand-on-primary)]" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-extrabold text-[var(--text-1)]">{currentTrack.title}</span>
            <span className="block truncate text-[10px] text-[var(--text-3)]">{currentTrack.artist}</span>
          </span>
        </button>
        <button onClick={() => stepTrack(-1)} aria-label="Wimbo uliopita" className="flex min-h-10 min-w-10 items-center justify-center text-[var(--text-2)] hover:text-[var(--brand-orange-strong)]"><SkipBack size={16} fill="currentColor" /></button>
        <button onClick={togglePlay} aria-label={isPlaying ? "Pause" : "Play"} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand-orange)] text-[var(--brand-on-primary)]">
          {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
        </button>
        <button onClick={() => stepTrack(1)} aria-label="Wimbo unaofuata" className="flex min-h-10 min-w-10 items-center justify-center text-[var(--text-2)] hover:text-[var(--brand-orange-strong)]"><SkipForward size={16} fill="currentColor" /></button>
        <button onClick={() => setExpanded((value) => !value)} aria-label="Playlist" className="hidden min-h-10 min-w-10 items-center justify-center text-[var(--text-2)] hover:text-[var(--brand-orange-strong)] sm:flex"><ListMusic size={16} /></button>
        <button onClick={() => setIsVisible(false)} aria-label="Ficha music player" className="flex min-h-10 min-w-10 items-center justify-center text-[var(--text-2)] transition hover:text-[var(--brand-orange-strong)]"><ChevronDown size={17} /></button>
      </div>
      <div className="mt-2 flex items-center gap-2 text-[9px] tabular-nums text-[var(--text-3)]">
        <span>{formatTime(progress)}</span>
        <input aria-label="Song progress" type="range" min="0" max={duration || 1} step="0.1" value={progress} onChange={(event) => setProgress(Number(event.target.value))} className="h-1 flex-1 accent-[var(--brand-orange)]" />
        <span>{duration ? formatTime(duration) : currentTrack.duration}</span>
      </div>
      {expanded && (
        <div className="mt-2 flex items-center gap-2 border-t border-[var(--border-1)] pt-2">
          <button onClick={() => setVolume(volume ? 0 : 0.8)} aria-label={volume ? "Mute" : "Unmute"} className="flex min-h-10 min-w-10 items-center justify-center text-[var(--text-2)]">{volume ? <Volume2 size={15} /> : <VolumeX size={15} />}</button>
          <input aria-label="Volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="w-full accent-[var(--brand-orange)]" />
        </div>
      )}
    </div>
    </DraggableFloatingActions>
  );
}

export function MusicPlayerProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isMatchRoomPage = /^\/match\/[^/]+\/room$/.test(pathname);
  const isMicFullView = /^\/match\/[^/]+\/mic$/.test(pathname) && searchParams.get("mode") === "full";
  const shouldShowMiniPlayer = pathname !== "/ai" && !isMatchRoomPage && !isMicFullView;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const access = useAuthStore((state) => state.access);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [uploadedTracksState, setUploadedTracksState] = useState<{ userId: number; tracks: Track[] } | null>(null);
  const uploadedTracks = access && uploadedTracksState?.userId === userId
    ? uploadedTracksState.tracks
    : EMPTY_TRACKS;
  const [currentId, setCurrentId] = useState(TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgressState] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const tracks = useMemo(() => [...TRACKS, ...uploadedTracks], [uploadedTracks]);
  const currentTrack = useMemo(() => tracks.find((track) => track.id === currentId) ?? tracks[0], [currentId, tracks]);

  useEffect(() => {
    if (!access || userId === null) return;

    let active = true;
    getMyMusicTracks()
      .then((items) => {
        if (active) setUploadedTracksState({ userId, tracks: items.map(toTrack) });
      })
      .catch((error: unknown) => {
        if (active) {
          console.error("Failed to load uploaded music tracks:", error);
          setUploadedTracksState({ userId, tracks: [] });
        }
      });

    return () => {
      active = false;
    };
  }, [access, userId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = currentTrack.src;
    audio.load();
    setProgressState(0);
    setDuration(0);
  }, [currentTrack.src]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [currentTrack.src, isPlaying]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  };

  const selectTrack = (track: Track) => {
    if (track.id === currentId && !isPlaying) {
      audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      return;
    }
    setCurrentId(track.id);
    setIsPlaying(true);
  };

  const stepTrack = (direction: 1 | -1) => {
    const index = tracks.findIndex((track) => track.id === currentId);
    selectTrack(tracks[(index + direction + tracks.length) % tracks.length]);
  };

  const setProgress = (value: number) => {
    setProgressState(value);
    if (audioRef.current) audioRef.current.currentTime = value;
  };

  function updateUploadedTracks(update: (tracks: Track[]) => Track[]) {
    if (!access || userId === null) {
      console.error("Cannot update uploaded music tracks without an authenticated user.");
      return;
    }

    setUploadedTracksState((current) => ({
      userId,
      tracks: update(current?.userId === userId ? current.tracks : []),
    }));
  }

  const addUploadedTrack = (track: MusicTrack) => {
    updateUploadedTracks((items) => [toTrack(track), ...items]);
  };
  const removeUploadedTrack = (trackId: number) => {
    updateUploadedTracks((items) => items.filter((track) => track.ownerTrackId !== trackId));
    if (currentId === `user-${trackId}`) {
      setCurrentId(TRACKS[0].id);
      setIsPlaying(false);
    }
  };
  const contextValue = { currentTrack, currentId, isPlaying, progress, duration, volume, selectTrack, togglePlay, stepTrack, setProgress, setVolume, tracks, addUploadedTrack, removeUploadedTrack };

  return (
    <MusicPlayerContext.Provider value={contextValue}>
      {children}
      <audio ref={audioRef} onTimeUpdate={(event) => setProgressState(event.currentTarget.currentTime)} onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)} onEnded={() => stepTrack(1)} />
      {shouldShowMiniPlayer && <GlobalMiniPlayer />}
    </MusicPlayerContext.Provider>
  );
}
