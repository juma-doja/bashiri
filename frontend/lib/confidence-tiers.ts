/**
 * lib/confidence-tiers.ts
 *
 * Chanzo KIMOJA cha ukweli kuhusu "asilimia hii ina maana gani" —
 * kinatumika KILA MAHALI (MarketRow, AnalysisMarketRow, TopPickCard,
 * ConfidenceLegend) ili rangi zibebe MAANA (juu=success, chini=danger)
 * badala ya kutegemea NAFASI ya option (bug ya awali).
 */
export interface ConfidenceTier {
  label: string;
  shortLabel: string;
  color: string;
  emoji: string;
  min: number;
  max: number;
}

export const CONFIDENCE_TIERS: ConfidenceTier[] = [
  { label: "Makadirio ya probability: juu", shortLabel: "Juu", color: "var(--status-success)", emoji: "📈", min: 80, max: 100 },
  { label: "Makadirio ya probability: wastani", shortLabel: "Wastani", color: "var(--brand-blue-strong)", emoji: "📊", min: 65, max: 80 },
  { label: "Makadirio ya probability: ya kati", shortLabel: "Kati", color: "var(--status-warning)", emoji: "⚠️", min: 50, max: 65 },
  { label: "Makadirio ya probability: chini", shortLabel: "Chini", color: "var(--status-danger)", emoji: "📉", min: 0, max: 50 },
];

export function getConfidenceTier(percentage: number): ConfidenceTier {
  // Tumia >= min kwa mpangilio kutoka juu kwenda chini (80+ inashinda kwanza)
  return (
    CONFIDENCE_TIERS.find((t) => percentage >= t.min && percentage < (t.max === 100 ? 101 : t.max)) ||
    CONFIDENCE_TIERS[CONFIDENCE_TIERS.length - 1]
  );
}

export function getConfidenceColor(percentage: number): string {
  return getConfidenceTier(percentage).color;
}
