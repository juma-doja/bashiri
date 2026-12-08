import { Heart } from "lucide-react";

export default function Navbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
        <div className="flex items-center gap-3 rounded-full border border-white/10 bg-black/20 px-3 py-2 backdrop-blur-md">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-rose-300">
            <Heart size={16} fill="currentColor" />
          </span>
          <div>
            <p className="text-[10px] uppercase tracking-[0.28em] text-white/60">Jackie</p>
            <p className="text-sm font-semibold text-white">My Forever</p>
          </div>
        </div>

        <div className="hidden items-center gap-8 text-sm text-white/75 md:flex">
          <a href="#home" className="transition hover:text-white">Home</a>
          <a href="#memories" className="transition hover:text-white">Memories</a>
          <a href="#reasons" className="transition hover:text-white">Reasons</a>
          <a href="#letter" className="transition hover:text-white">Letter</a>
        </div>
      </nav>
    </header>
  );
}
