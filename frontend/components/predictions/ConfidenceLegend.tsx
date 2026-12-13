import { CONFIDENCE_TIERS } from "@/lib/confidence-tiers";

export function ConfidenceLegend() {
  return (
    <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--surface-1)] p-4 shadow-[var(--shadow-surface)]">
      <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--text-3)]">
        Jinsi ya Kusoma Asilimia
      </p>
      <div className="space-y-2">
        {CONFIDENCE_TIERS.map((tier) => (
          <div key={tier.label} className="flex items-center gap-3">
            <span className="w-11 text-xs font-bold" style={{ color: tier.color }}>
              {tier.max === 100 ? `${tier.min}%+` : `${tier.min}-${tier.max}%`}
            </span>
            <span className="text-xs text-[var(--text-2)]">
              {tier.emoji} {tier.label}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[10px] text-[var(--text-3)]">
        Asilimia ni probability inayokadiriwa kwa chaguo hilo. Si uhakika wa matokeo, wala ushahidi wa faida; usahihi wake hutegemea calibration ya model.
      </p>
    </div>
  );
}
