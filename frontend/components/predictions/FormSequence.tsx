export type FormResult = "W" | "D" | "L";

const resultStyles: Record<FormResult, { text: string; badge: string; label: string; color: string }> = {
  W: {
    text: "text-[var(--status-success)]",
    badge: "border-[var(--status-success-soft)] bg-[var(--status-success-soft)] text-[var(--status-success)]",
    label: "Win",
    color: "var(--status-success)",
  },
  D: {
    text: "text-[var(--status-info)]",
    badge: "border-[var(--status-info-soft)] bg-[var(--status-info-soft)] text-[var(--status-info)]",
    label: "Draw",
    color: "var(--status-info)",
  },
  L: {
    text: "text-[var(--status-danger)]",
    badge: "border-[var(--status-danger-soft)] bg-[var(--status-danger-soft)] text-[var(--status-danger)]",
    label: "Loss",
    color: "var(--status-danger)",
  },
};

function isFormResult(value: string): value is FormResult {
  return value === "W" || value === "D" || value === "L";
}

export function getFormResultCardStyle(result: string) {
  const color = isFormResult(result) ? resultStyles[result].color : null;

  return {
    background: color
      ? `color-mix(in srgb, ${color} 18%, var(--surface-1))`
      : "var(--surface-1)",
    borderColor: color
      ? `color-mix(in srgb, ${color} 32%, var(--surface-1))`
      : "var(--border-1)",
  };
}

export function FormSequence({ sequence, className = "" }: { sequence: string; className?: string }) {
  const results = Array.from(sequence);
  if (results.length === 0) return <span className={`text-[var(--text-3)] ${className}`}>—</span>;

  const accessibleLabel = results
    .map((result) => (isFormResult(result) ? resultStyles[result].label : result))
    .join(", ");

  return (
    <span role="img" aria-label={`Recent form: ${accessibleLabel}`} className={`inline-flex flex-wrap ${className}`}>
      {results.map((result, index) => (
        <span key={`${index}-${result}`} className={isFormResult(result) ? resultStyles[result].text : "text-[var(--text-3)]"}>
          {result}
        </span>
      ))}
    </span>
  );
}

export function FormResultBadge({ result, size = "compact" }: { result: string; size?: "compact" | "large" }) {
  const isKnownResult = isFormResult(result);
  const styles = isKnownResult ? resultStyles[result].badge : "border-[var(--border-2)] bg-[var(--surface-3)] text-[var(--text-2)]";
  const dimensions = size === "large"
    ? "h-10 min-w-10 rounded-lg text-sm"
    : "h-6 min-w-6 rounded px-1 text-[11px]";
  return (
    <span
      role="img"
      aria-label={isKnownResult ? resultStyles[result].label : `Matokeo: ${result}`}
      className={`inline-flex items-center justify-center font-bold ${dimensions} ${styles}`}
    >
      {result}
    </span>
  );
}
