export const timeLimitMs = (round: number): number =>
  Math.max(6000, 20000 - (round - 1) * 2000)
export const gridSize = (round: number): number => (round <= 2 ? 3 : round <= 4 ? 4 : 5)
export const gridTargets = (round: number): number => (round <= 2 ? 3 : round <= 4 ? 4 : 5)