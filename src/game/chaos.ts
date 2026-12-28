import { COPY } from "./copy"
import { PRESETS, type Difficulty } from "./difficulty"

export function pickTaunt(rng: () => number = Math.random): string {
  return COPY.taunts[Math.floor(rng() * COPY.taunts.length)]
}

export function shouldShake(remainingMs: number, difficulty: Difficulty = "normal"): boolean {
  return remainingMs <= PRESETS[difficulty].shakeBelowMs && remainingMs > 0
}