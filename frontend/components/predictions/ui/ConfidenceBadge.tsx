"use client";
import { clsx } from "clsx";

interface ConfidenceBadgeProps {
  confidence: number;
  showLabel?: boolean;
  size?: "sm" | "md" | "lg";
}

export function getConfidenceColor(confidence: number): { bg: string; text: string; border: string } {
  // AI Confidence uses brand-accent, not success colors
  // Confidence represents AI certainty, not a successful outcome
  if (confidence >= 90) {
    return {
      bg: "rgba(207, 175, 123, 0.15)",
      text: "var(--brand-accent)",
      border: "rgba(207, 175, 123, 0.3)"
    };
  }
  if (confidence >= 80) {
    return {
      bg: "rgba(59, 130, 246, 0.15)",
      text: "var(--info)",
      border: "rgba(59, 130, 246, 0.3)"
    };
  }
  if (confidence >= 60) {
    return {
      bg: "var(--status-warning-soft)",
      text: "var(--warning)",
      border: "rgba(245, 158, 11, 0.3)"
    };
  }
  if (confidence >= 40) {
    return {
      bg: "rgba(249, 115, 22, 0.15)",
      text: "#F97316",
      border: "rgba(249, 115, 22, 0.3)"
    };
  }
  return {
    bg: "var(--status-danger-soft)",
    text: "var(--danger)",
    border: "rgba(239, 68, 68, 0.3)"
  };
}

export function getConfidenceLabel(confidence: number): string {
  if (confidence >= 90) return "VERY HIGH ESTIMATE";
  if (confidence >= 80) return "HIGH ESTIMATE";
  if (confidence >= 60) return "MID-RANGE ESTIMATE";
  if (confidence >= 40) return "LOWER ESTIMATE";
  return "LOW ESTIMATE";
}

export function getConfidenceMicrocopy(confidence: number): string {
  if (confidence >= 90) return "High model-estimated probability";
  if (confidence >= 80) return "Higher model-estimated probability";
  if (confidence >= 60) return "Model-estimated probability";
  if (confidence >= 40) return "Lower model-estimated probability";
  return "Low model-estimated probability";
}

export function ConfidenceBadge({ confidence, showLabel = true, size = "md" }: ConfidenceBadgeProps) {
  const colors = getConfidenceColor(confidence);
  const label = getConfidenceLabel(confidence);
  
  const sizeStyles = {
    sm: "text-[10px] px-2 py-0.5",
    md: "text-xs px-2.5 py-1",
    lg: "text-sm px-3 py-1.5"
  };

  return (
    <div
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full font-bold border",
        sizeStyles[size]
      )}
      style={{
        background: colors.bg,
        color: colors.text,
        borderColor: colors.border
      }}
    >
      {showLabel && <span>{label}</span>}
      <span>{confidence.toFixed(1)}%</span>
    </div>
  );
}
