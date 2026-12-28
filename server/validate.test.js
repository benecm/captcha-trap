import { describe, it, expect } from "vitest"
import { validateScorePayload, parseLimit } from "./validate"

describe("validateScorePayload", () => {
  it("accepts and normalizes a valid payload", () => {
    expect(validateScorePayload({ game: "captcha-trap", username: "  alice ", score: 3 }))
      .toEqual({ game: "captcha-trap", username: "alice", score: 3 })
  })

  it("accepts score 0 (boundary)", () => {
    expect(validateScorePayload({ game: "g", username: "bob", score: 0 }).score).toBe(0)
  })

  it("rejects bad usernames", () => {
    for (const username of ["", "x".repeat(25), "alice!", "   "]) {
      expect(() => validateScorePayload({ game: "g", username, score: 1 })).toThrow()
    }
  })

  it("rejects bad scores", () => {
    for (const score of [-1, 1.5, "3", null, 100001]) {
      expect(() => validateScorePayload({ game: "g", username: "alice", score })).toThrow()
    }
  })

  it("rejects bad game and missing fields", () => {
    expect(() => validateScorePayload({ game: "", username: "alice", score: 1 })).toThrow()
    expect(() => validateScorePayload({ username: "alice", score: 1 })).toThrow()
    expect(() => validateScorePayload(null)).toThrow()
  })
})

describe("parseLimit", () => {
  it("defaults, converts, and rejects", () => {
    expect(parseLimit(undefined)).toBe(10)
    expect(parseLimit("5")).toBe(5)
    for (const bad of ["0", "51", "abc", 1.5]) {
      expect(() => parseLimit(bad)).toThrow()
    }
  })
})