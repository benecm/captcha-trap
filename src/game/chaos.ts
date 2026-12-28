import { COPY } from "./copy"

export function pickTaunt(rng: () => number = Math.random): string {
  return COPY.taunts[Math.floor(rng() * COPY.taunts.length)]
}

export function shouldShake(remainingMs: number): boolean {
  return remainingMs <= 5000 && remainingMs > 0
}