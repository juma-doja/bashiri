import { loveStory } from "@/data/love";

export default function LoveReasons() {
  return (
    <section id="reasons" className="px-5 py-20 sm:px-8 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 max-w-2xl">
          <p className="mb-4 text-[10px] font-medium uppercase tracking-[0.35em] text-rose-300/80">03 — Reasons I love you</p>
          <h2 className="text-4xl font-semibold tracking-[-0.05em] text-white sm:text-5xl">There are a thousand little reasons, and each one matters.</h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {loveStory.reasons.map((reason, index) => (
            <article
              key={reason.title}
              className="rounded-[1.75rem] border border-white/10 bg-gradient-to-br from-white/8 to-transparent p-6 shadow-[0_18px_50px_rgba(0,0,0,0.18)]"
            >
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-lg font-semibold text-rose-200 ring-1 ring-rose-300/30">
                0{index + 1}
              </div>
              <h3 className="mb-3 text-2xl font-semibold text-white">{reason.title}</h3>
              <p className="text-base leading-7 text-white/70">{reason.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
