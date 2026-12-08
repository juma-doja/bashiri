"use client";

import { Pause, Play, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { loveStory } from "@/data/love";

export default function MusicPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => setIsPlaying(false);
    audio.addEventListener("ended", handleEnded);
    return () => audio.removeEventListener("ended", handleEnded);
  }, []);

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      <div className="flex items-center gap-3 rounded-full border border-white/15 bg-[#120b0d]/80 px-3 py-2 shadow-[0_18px_45px_rgba(0,0,0,0.38)] backdrop-blur-xl">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-rose-400 to-pink-500 text-white shadow-[0_12px_25px_rgba(251,113,133,0.45)]">
          <Volume2 size={16} />
        </div>

        <div className="min-w-0">
          <p className="truncate text-[10px] uppercase tracking-[0.28em] text-white/60">Our song</p>
          <p className="text-sm font-medium text-white">{loveStory.name}</p>
        </div>

        <button
          type="button"
          onClick={togglePlayback}
          aria-label={isPlaying ? "Pause music" : "Play music"}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#150d11] transition hover:scale-[1.02]"
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
        </button>
      </div>

      <audio ref={audioRef} preload="auto" src={loveStory.songUrl} />
    </div>
  );
}
