export type Difficulty = "chill" | "normal" | "nightmare" | "endless" | "original"

export interface Preset {
  timeScale: number
  floorMs: number
  shakeBelowMs: number
  jitterFromRound: number
}

export const PRESETS: Record<Difficulty, Preset> = {
  chill: { timeScale: 1.5, floorMs: 9000, shakeBelowMs: 5000, jitterFromRound: 5 },
  normal: { timeScale: 1, floorMs: 6000, shakeBelowMs: 5000, jitterFromRound: 5 },
  nightmare: { timeScale: 0.6, floorMs: 4000, shakeBelowMs: 8000, jitterFromRound: 3 },
  endless: { timeScale: 1, floorMs: 2000, shakeBelowMs: 5000, jitterFromRound: 5 },
  original: { timeScale: 1, floorMs: 6000, shakeBelowMs: 5000, jitterFromRound: 5 }, // deliberate: normal pacing — the real reCAPTCHA gate is the twist
}

export const timeLimitMs = (round: number, difficulty: Difficulty = "normal"): number => {
  const p = PRESETS[difficulty]
  return Math.max(p.floorMs, (20000 - (round - 1) * 2000) * p.timeScale)
}
export const WIN_ROUNDS = 8
export const gridSize = (round: number): number => (round <= 2 ? 3 : round <= 4 ? 4 : 5)
export const gridTargets = (round: number): number => (round <= 2 ? 3 : round <= 4 ? 4 : 5)