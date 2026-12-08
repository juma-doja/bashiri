export function ProgressBar({ value, color = "#7C3AED", height = 6, isHighConfidence = false, trackColor }: { value: number; color?: string; height?: number; isHighConfidence?: boolean; trackColor?: string }) {
  return (
    <div className="w-full rounded-full overflow-hidden" style={{ height, background: trackColor ?? "rgba(255,255,255,0.06)" }}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${isHighConfidence ? 'progress-bar-pulse' : ''}`}
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%`, background: color }}
      />
    </div>
  );
}