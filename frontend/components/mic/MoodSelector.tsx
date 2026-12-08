"use client";

const MOODS = [
  { key: "FUNNY", emoji: "😂", label: "Funny", color: "var(--status-warning)", softColor: "var(--status-warning-soft)" },
  { key: "FIRE", emoji: "🔥", label: "Fire", color: "var(--status-danger)", softColor: "var(--status-danger-soft)" },
  { key: "ANGRY", emoji: "😡", label: "Angry", color: "var(--status-danger)", softColor: "var(--status-danger-soft)" },
  { key: "RESPECT", emoji: "👏", label: "Respect", color: "var(--status-success)", softColor: "var(--status-success-soft)" },
  { key: "SHOCK", emoji: "🤯", label: "Shock", color: "var(--status-info)", softColor: "var(--status-info-soft)" },
  { key: "PAIN", emoji: "💔", label: "Pain", color: "var(--status-danger)", softColor: "var(--status-danger-soft)" },
];

export function MoodSelector({ selected, onSelect }: { selected: string; onSelect: (mood: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {MOODS.map((mood) => {
        const isSelected = selected === mood.key;
        return (
          <button
            key={mood.key}
            type="button"
            onClick={() => onSelect(mood.key)}
            aria-pressed={isSelected}
            className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border p-4 text-center transition-colors"
            style={{
              background: isSelected ? "var(--brand-blue-strong)" : "var(--surface-1)",
              borderColor: isSelected ? "var(--brand-blue-strong)" : "var(--border-2)",
              color: isSelected ? "white" : "var(--text-1)",
            }}
          >
            <span
              aria-hidden="true"
              className="flex h-11 w-11 items-center justify-center rounded-full text-2xl"
              style={{ background: isSelected ? "rgba(255,255,255,0.16)" : mood.softColor }}
            >
              {mood.emoji}
            </span>
            <span className="text-sm font-bold">{mood.label}</span>
            <span className="text-[10px] font-semibold" style={{ color: isSelected ? "rgba(255,255,255,0.75)" : mood.color }}>
              {isSelected ? "Imechaguliwa" : "Chagua mood"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
