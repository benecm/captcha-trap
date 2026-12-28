export type Difficulty = "chill" | "normal" | "nightmare" | "endless" | "original"

export interface Preset {
  timeScale: number
  floorMs: number
  shakeBelowMs: number
  jitterFromRound: number
  chaosFromRound?: number
  chaosChance?: number
}

export const PRESETS: Record<Difficulty, Preset> = {
  chill: { timeScale: 1.5, floorMs: 9000, shakeBelowMs: 5000, jitterFromRound: 5 },
  normal: { timeScale: 0.7, floorMs: 4500, shakeBelowMs: 5000, jitterFromRound: 5, chaosFromRound: 5, chaosChance: 0.5 },
  nightmare: { timeScale: 0.4, floorMs: 2500, shakeBelowMs: 8000, jitterFromRound: 3, chaosFromRound: 3, chaosChance: 0.8 },
  endless: { timeScale: 1, floorMs: 2000, shakeBelowMs: 5000, jitterFromRound: 5 },
  original: { timeScale: 1, floorMs: 6000, shakeBelowMs: 5000, jitterFromRound: 5 }, // deliberate: classic curve — real reCAPTCHA rounds are the twist, and Google challenges are slow
}

export const timeLimitMs = (round: number, difficulty: Difficulty = "normal"): number => {
  const p = PRESETS[difficulty]
  return Math.max(p.floorMs, (20000 - (round - 1) * 2000) * p.timeScale)
}
export const WIN_ROUNDS = 8
export const gridSize = (round: number): number => (round <= 2 ? 3 : round <= 4 ? 4 : 5)
export const gridTargets = (round: number): number => (round <= 2 ? 3 : round <= 4 ? 4 : 5)