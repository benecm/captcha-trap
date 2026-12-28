import { describe, it, expect } from "vitest"
import { makePuzzle } from "./puzzles"
import { COPY } from "./copy"
import { gridTargets, timeLimitMs } from "./difficulty"

const VALUES = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45,
  0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.99]
const CHARSET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const half = () => 0.5

describe("makePuzzle", () => {
  it("round 1 and 2 are always grid puzzles", () => {
    for (const r of VALUES) {
      expect(makePuzzle(1, () => r).kind).toBe("grid")
      expect(makePuzzle(2, () => r).kind).toBe("grid")
    }
  })

  it("grid puzzle has size² tiles and exactly targets copies of the emoji", () => {
    for (let round = 1; round <= 6; round++) {
      let sawGrid = false
      for (const r of VALUES) {
        const p = makePuzzle(round, () => r)
        if (p.kind !== "grid") continue
        sawGrid = true
        const tiles = p.tiles!
        expect(tiles.length).toBe(p.size! * p.size!)
        expect(tiles.filter((t) => t === p.emoji).length).toBe(gridTargets(round))
        for (const t of tiles) expect(COPY.emojiDeck).toContain(t)
      }
      expect(sawGrid).toBe(true)
    }
  })

  it("kind tiers", () => {
    for (const r of VALUES) {
      for (const round of [3, 4]) {
        expect(["grid", "odd"]).toContain(makePuzzle(round, () => r).kind)
      }
      expect(["grid", "text", "odd"]).toContain(makePuzzle(5, () => r).kind)
    }
  })

  it("odd puzzle has exactly one different tile", () => {
    let sawOdd = false
    for (let round = 3; round <= 6; round++) {
      for (const r of VALUES) {
        const p = makePuzzle(round, () => r)
        if (p.kind !== "odd") continue
        sawOdd = true
        const tiles = p.tiles!
        const distinct = [...new Set(tiles)]
        expect(distinct.length).toBe(2)
        const counts = distinct.map((e) => tiles.filter((t) => t === e).length)
        expect(Math.min(...counts)).toBe(1)
      }
    }
    expect(sawOdd).toBe(true)
  })

  it("text puzzle length and charset", () => {
    let sawText = false
    for (let round = 5; round <= 8; round++) {
      for (const r of VALUES) {
        const p = makePuzzle(round, () => r)
        if (p.kind !== "text") continue
        sawText = true
        expect(p.text!.length).toBe(Math.min(round - 1, 6))
        for (const ch of p.text!) expect(CHARSET).toContain(ch)
      }
    }
    expect(sawText).toBe(true)
  })

  it("prompt matches kind", () => {
    for (let round = 1; round <= 8; round++) {
      for (const r of VALUES) {
        const p = makePuzzle(round, () => r)
        if (p.kind === "grid") expect(p.prompt).toBe(COPY.prompts.grid(p.emoji!))
        else if (p.kind === "odd") expect(p.prompt).toBe(COPY.prompts.odd)
        else expect(p.prompt).toBe(COPY.prompts.text)
      }
    }
  })

  it("timeLimitMs comes from difficulty.ts", () => {
    for (let round = 1; round <= 8; round++) {
      for (const r of VALUES) {
        expect(makePuzzle(round, () => r).timeLimitMs).toBe(timeLimitMs(round))
      }
    }
  })

  it("timeLimitMs follows the difficulty preset", () => {
    for (const d of ["chill", "normal", "nightmare"] as const)
      for (let round = 1; round <= 8; round++)
        expect(makePuzzle(round, half, d).timeLimitMs).toBe(timeLimitMs(round, d))
  })
  it("jitter flag comes from the preset", () => {
    expect(makePuzzle(3, half, "nightmare").jitter).toBe(true)
    expect(makePuzzle(2, half, "nightmare").jitter).toBe(false)
    expect(makePuzzle(4, half).jitter).toBe(false)
    expect(makePuzzle(5, half).jitter).toBe(true)
    expect(makePuzzle(5, half, "chill").jitter).toBe(true)
  })
  it("puzzle carries its difficulty", () => {
    expect(makePuzzle(1, half, "nightmare").difficulty).toBe("nightmare")
    expect(makePuzzle(1, half).difficulty).toBe("normal")
  })
  it("original difficulty is always the real reCAPTCHA widget — no fake puzzles", () => {
    for (let round = 1; round <= 8; round++) {
      for (const r of VALUES) {
        const p = makePuzzle(round, () => r, "original")
        expect(p.kind).toBe("recaptcha")
        expect(p.prompt).toBe(COPY.prompts.recaptcha)
        expect(p.timeLimitMs).toBe(timeLimitMs(round, "original"))
        expect(p.tiles).toBeUndefined()
        expect(p.text).toBeUndefined()
      }
    }
  })
  it("chaos hits nightmare rounds 3+ (80%) and normal rounds 5+ (50%)", () => {
    const EFFECTS = ["blind", "blur", "blackout", "shuffle"] as const
    for (const r of [0.01, 0.5, 0.79]) {
      expect(EFFECTS).toContain(makePuzzle(3, () => r, "nightmare").chaos)
    }
    expect(makePuzzle(2, half, "nightmare").chaos).toBeUndefined()
    expect(makePuzzle(4, half, "normal").chaos).toBeUndefined()
    expect(EFFECTS).toContain(makePuzzle(5, () => 0.49, "normal").chaos)
    expect(makePuzzle(5, () => 0.5, "normal").chaos).toBeUndefined() // boundary: rng < chance
  })
  it("chill, endless and original never get chaos", () => {
    for (const d of ["chill", "endless", "original"] as const)
      for (let r = 1; r <= 8; r++) expect(makePuzzle(r, half, d).chaos).toBeUndefined()
  })
})