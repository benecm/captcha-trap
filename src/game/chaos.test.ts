import { describe, it, expect } from "vitest"
import { pickTaunt, shouldShake } from "./chaos"
import { COPY } from "./copy"

describe("chaos", () => {
  it("pickTaunt returns deck members for rng 0 and 0.99", () => {
    expect(pickTaunt(() => 0)).toBe(COPY.taunts[0])
    expect(pickTaunt(() => 0.99)).toBe(COPY.taunts[COPY.taunts.length - 1])
  })

  it("shouldShake is true at 5000ms, false above and at 0", () => {
    expect(shouldShake(5000)).toBe(true)
    expect(shouldShake(5001)).toBe(false)
    expect(shouldShake(0)).toBe(false)
  })
})