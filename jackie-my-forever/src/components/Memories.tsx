import { loveStory } from "@/data/love";

export default function Memories() {
  return (
    <section id="memories" className="px-5 py-20 sm:px-8 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 max-w-2xl">
          <p className="mb-4 text-[10px] font-medium uppercase tracking-[0.35em] text-rose-300/80">02 — Our memories</p>
          <h2 className="text-4xl font-semibold tracking-[-0.05em] text-white sm:text-5xl">Little moments, forever treasured.</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {loveStory.memories.map((memory, index) => (
            <article
              key={memory.title}
              className="group overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 shadow-[0_24px_80px_rgba(0,0,0,0.25)] backdrop-blur-sm"
            >
              <div className="relative h-80 overflow-hidden">
                <img
                  src={memory.image}
                  alt={memory.title}
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#10070b]/80 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <p className="text-[10px] uppercase tracking-[0.28em] text-rose-200/80">{memory.date}</p>
                </div>
              </div>

              <div className="space-y-3 p-5">
                <h3 className="text-2xl font-semibold text-white">{memory.title}</h3>
                <p className="text-base leading-7 text-white/70">{memory.caption}</p>
              </div>

              {index === 1 && <div className="px-5 pb-5 text-xs uppercase tracking-[0.25em] text-rose-200/80">Our favorite place</div>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
