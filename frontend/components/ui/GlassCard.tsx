import { clsx } from "clsx";
import { ReactNode } from "react";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  glow?: boolean;
  texture?: boolean;
  variant?: "default" | "brand";
}

export function GlassCard({ children, className, hover = false, glow = false, texture = false, variant = "default" }: GlassCardProps) {
  const isBrand = variant === "brand";

  return (
    <div
      className={clsx(
        "relative rounded-3xl",
        hover && "hover:scale-[1.02] hover:shadow-[0_16px_38px_rgba(32,33,31,0.12)] transition-all duration-300",
        glow && "shadow-[0_0_30px_rgba(207,175,123,0.1)]",
        isBrand && "create-match-card",
        className
      )}
      style={{
        background: isBrand
          ? "var(--surface-1)"
          : texture
          ? "radial-gradient(circle, rgba(32,33,31,0.05) 1px, transparent 1px), var(--surface-1)"
          : "var(--surface-1)",
        backgroundSize: !isBrand && texture ? "16px 16px, 100% 100%" : "100% 100%",
        boxShadow: "var(--shadow-surface)",
        border: isBrand ? "1px solid var(--border-gold)" : "1px solid var(--border-1)",
      }}
    >
      {isBrand ? (
        <div className="create-match-card-edge" aria-hidden="true" />
      ) : null}
      {children}
    </div>
  );
}

interface PremiumCardProps {
  children: ReactNode;
  className?: string;
  variant?: "default" | "gold" | "sand" | "gradient" | "brand";
  hover?: boolean;
  texture?: boolean;
}

export function PremiumCard({ children, className, variant = "default", hover = false, texture = false }: PremiumCardProps) {
  const variants = {
    default: "bg-[var(--surface-1)] border-[var(--border-1)]",
    gold: "bg-gradient-to-br from-[var(--surface-cream)] to-[var(--surface-1)] border-[var(--border-gold)]",
    sand: "bg-[var(--surface-1)] border-[var(--border-gold)]",
    gradient: "bg-gradient-to-br from-[var(--surface-1)] to-[var(--surface-2)] border-[var(--border-1)]",
    brand: "bg-[var(--surface-1)] border-[var(--border-gold)]",
  };

  return (
    <div
      className={clsx(
        "relative rounded-3xl border p-5",
        variants[variant],
        hover && "hover:scale-[1.02] hover:shadow-xl transition-all duration-300",
        className
      )}
      style={{
        backgroundImage: texture
          ? `
            radial-gradient(circle, rgba(32,33,31,0.05) 1px, transparent 1px),
            linear-gradient(135deg, var(--surface-1) 0%, var(--surface-1) 100%)
          `
          : undefined,
        backgroundSize: texture ? "16px 16px, 100% 100%" : undefined,
      }}
    >
      {children}
    </div>
  );
}
