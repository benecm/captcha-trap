import { describe, it, expect } from "vitest"
import { timeLimitMs, gridSize, gridTargets } from "./difficulty"

describe("difficulty curve", () => {
  it("starts at 20s and drops 2s per round, floored at 6s", () => {
    expect(timeLimitMs(1)).toBe(20000)
    expect(timeLimitMs(4)).toBe(14000)
    expect(timeLimitMs(8)).toBe(6000)
    expect(timeLimitMs(30)).toBe(6000)
  })
  it("grows the grid 3 → 4 → 5", () => {
    expect(gridSize(1)).toBe(3); expect(gridSize(2)).toBe(3)
    expect(gridSize(3)).toBe(4); expect(gridSize(4)).toBe(4)
    expect(gridSize(5)).toBe(5); expect(gridSize(9)).toBe(5)
  })
  it("grows target count 3 → 4 → 5", () => {
    expect(gridTargets(2)).toBe(3); expect(gridTargets(4)).toBe(4); expect(gridTargets(5)).toBe(5)
  })
})