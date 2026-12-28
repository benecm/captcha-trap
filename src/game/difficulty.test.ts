import { describe, it, expect } from "vitest"
import { timeLimitMs, gridSize, gridTargets, PRESETS } from "./difficulty"

describe("difficulty curve", () => {
  it("normal starts at 14s and drops 1.4s per round, floored at 4.5s", () => {
    expect(timeLimitMs(1)).toBe(14000)
    expect(timeLimitMs(4)).toBe(9800)
    expect(timeLimitMs(8)).toBe(4500)
    expect(timeLimitMs(30)).toBe(4500)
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

describe("difficulty presets", () => {
  it("chill stretches time 1.5x, floors at 9s", () => {
    expect(timeLimitMs(1, "chill")).toBe(30000)
    expect(timeLimitMs(4, "chill")).toBe(21000)
    expect(timeLimitMs(30, "chill")).toBe(9000)
  })
  it("nightmare shrinks time 0.4x, floors at 2.5s", () => {
    expect(timeLimitMs(1, "nightmare")).toBe(8000)
    expect(timeLimitMs(4, "nightmare")).toBe(5600)
    expect(timeLimitMs(8, "nightmare")).toBe(2500)
    expect(timeLimitMs(30, "nightmare")).toBe(2500)
  })
  it("default difficulty is normal", () => {
    expect(timeLimitMs(3, "normal")).toBe(timeLimitMs(3))
    expect(PRESETS.normal).toEqual({ timeScale: 0.7, floorMs: 4500, shakeBelowMs: 5000, jitterFromRound: 5, chaosFromRound: 5, chaosChance: 0.5 })
  })
  it("nightmare chaos thresholds: shake below 8s, jitter from round 3", () => {
    expect(PRESETS.nightmare.shakeBelowMs).toBe(8000)
    expect(PRESETS.nightmare.jitterFromRound).toBe(3)
  })
  it("original keeps the classic 20s curve — the real check is the twist, not the clock", () => {
    expect(PRESETS.original).toEqual({ timeScale: 1, floorMs: 6000, shakeBelowMs: 5000, jitterFromRound: 5 })
    expect(timeLimitMs(3, "original")).toBe(16000)
    expect(timeLimitMs(8, "original")).toBe(6000)
  })
  it("endless keeps dropping past the normal floor, clamped at 2s", () => {
    expect(timeLimitMs(1, "endless")).toBe(20000)
    expect(timeLimitMs(9, "endless")).toBe(4000)
    expect(timeLimitMs(10, "endless")).toBe(2000)
    expect(timeLimitMs(30, "endless")).toBe(2000)
  })
})