type OutcomeTone = "success" | "neutral" | "danger";

const OUTCOME_COLORS: Record<OutcomeTone, string> = {
  success: "var(--status-success)",
  neutral: "var(--status-info)",
  danger: "var(--status-danger)",
};

const MARKET_OPTION_TONES: Record<string, Record<string, OutcomeTone>> = {
  "1X2": {
    home_win: "success",
    draw: "neutral",
    away_win: "danger",
  },
  DOUBLE_CHANCE: {
    "1x": "success",
    x2: "danger",
    "12": "neutral",
  },
  BTTS: {
    btts_yes: "success",
    btts_no: "danger",
  },
  DRAW_NO_BET: {
    home_dnb: "success",
    away_dnb: "danger",
  },
  OVER_UNDER_1_5: {
    over_1_5: "success",
    under_1_5: "danger",
  },
  OVER_UNDER_2_5: {
    over_2_5: "success",
    under_2_5: "danger",
  },
  HOME_GOALS_OVER_0_5: {
    home_over_0_5: "success",
    home_under_0_5: "danger",
  },
  HOME_GOALS_OVER_1_5: {
    home_over_1_5: "success",
    home_under_1_5: "danger",
  },
  AWAY_GOALS_OVER_0_5: {
    away_over_0_5: "success",
    away_under_0_5: "danger",
  },
  AWAY_GOALS_OVER_1_5: {
    away_over_1_5: "success",
    away_under_1_5: "danger",
  },
};

export function getMarketOutcomeColor(
  marketKey: string,
  optionKey: string,
  score?: { home_goals?: number; away_goals?: number },
): string | undefined {
  if (
    marketKey === "CORRECT_SCORE" &&
    typeof score?.home_goals === "number" &&
    Number.isFinite(score.home_goals) &&
    typeof score.away_goals === "number" &&
    Number.isFinite(score.away_goals)
  ) {
    if (score.home_goals > score.away_goals) return OUTCOME_COLORS.success;
    if (score.home_goals < score.away_goals) return OUTCOME_COLORS.danger;
    return OUTCOME_COLORS.neutral;
  }

  const tone = MARKET_OPTION_TONES[marketKey]?.[optionKey];
  return tone ? OUTCOME_COLORS[tone] : undefined;
}
