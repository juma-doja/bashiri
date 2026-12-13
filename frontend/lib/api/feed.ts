import { apiClient } from "./client";

export interface Card {
  id: number;
  type: string;
  match_id: number | null;
  data: Record<string, unknown>;
  created_at: string;
}

export function getFeed(limit = 100, offset = 0) {
  // Keep optional auth so the public feed can include the logged-in user's poll vote.
  return apiClient<{ count: number; results: Card[] }>(`/feed/?limit=${limit}&offset=${offset}`);
}

export function getHighConfidenceCards(limit = 500, offset = 0) {
  return apiClient<{ count: number; results: Card[] }>(
    `/feed/high-confidence/?limit=${limit}&offset=${offset}`,
    { skipAuth: true },
  );
}

export function voteOnPoll(cardId: number, choice: string) {
  return apiClient(`/feed/polls/${cardId}/vote/`, { method: "POST", body: JSON.stringify({ choice }) });
}

export function getPollVoteState(cardId: number) {
  return apiClient<{ tallies: Record<string, number>; vote_count: number; user_vote: string | null }>(
    `/feed/polls/${cardId}/vote-check/`,
  );
}

export function getDebates(status?: "open" | "closed") {
  const q = status ? `?status=${status}` : "";
  return apiClient<Card[]>(`/feed/debates/${q}`);
}

export function getCards() {
  return apiClient<Card[]>("/feed/cards/");
}
