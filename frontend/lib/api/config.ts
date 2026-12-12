/**
 * lib/api/config.ts
 * Single source of truth for the backend base URL.
 * Set NEXT_PUBLIC_API_BASE_URL on Vercel (or vercel.json) — never hardcode elsewhere.
 */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api";
