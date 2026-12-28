import { API_BASE } from "./config"

export const GAME_ID = "captcha-trap"
export interface LeaderboardEntry { rank: number; username: string; score: number }
export interface Leaderboard { top: LeaderboardEntry[]; yourRank: number | null }

const TIMEOUT_MS = 20_000

// null = unavailable (API down / cold start); never throws. One retry.
async function request<T>(url: string, init?: RequestInit): Promise<T | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal })
      if (!res.ok) throw new Error(`http ${res.status}`)
      return (await res.json()) as T
    } catch {
      // fall through to retry
    } finally {
      clearTimeout(timer)
    }
  }
  return null
}

export function submitScore(game: string, username: string, score: number): Promise<{ bestScore: number } | null> {
  return request<{ bestScore: number }>(`${API_BASE}/scores`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ game, username, score }),
  }).then((r) => (r === null ? null : { bestScore: r.bestScore }))
}

export function fetchLeaderboard(game: string, username: string, limit = 10): Promise<Leaderboard | null> {
  const qs = new URLSearchParams({ game, limit: String(limit), username })
  return request(`${API_BASE}/scores?${qs}`)
}