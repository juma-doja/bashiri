import { FormSequence } from "@/components/predictions/FormSequence";

export function StatCard({ data }: { data: any }) {
  const { match, home_form, away_form } = data;
  return (
    <div className="rounded-3xl border border-[var(--border-gold)] bg-[var(--surface-1)] p-5 shadow-[var(--shadow-surface)] transition-all duration-300 hover:scale-[1.02] hover:shadow-lg">
      <span className="mb-3 block text-[10px] font-medium uppercase tracking-wider text-[var(--brand-orange-strong)]">
        Stat Insight
      </span>
      <p className="mb-3 text-sm font-semibold text-[var(--text-1)]">{match.home_team} vs {match.away_team}</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="mb-1 text-xs text-[var(--text-2)]">{match.home_team}</p>
          <FormSequence sequence={home_form.sequence || ""} className="text-lg font-semibold tracking-wider" />
          <p className="text-xs text-[var(--text-3)]">Avg goals: {home_form.avg_goals_scored}</p>
        </div>
        <div>
          <p className="mb-1 text-xs text-[var(--text-2)]">{match.away_team}</p>
          <FormSequence sequence={away_form.sequence || ""} className="text-lg font-semibold tracking-wider" />
          <p className="text-xs text-[var(--text-3)]">Avg goals: {away_form.avg_goals_scored}</p>
        </div>
      </div>
    </div>
  );
}