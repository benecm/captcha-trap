import { describe, it, expect } from "vitest"
import { textAnswerMatches } from "./verdict"

describe("textAnswerMatches", () => {
  it("accepts the displayed characters regardless of case or padding", () => {
    expect(textAnswerMatches("AB3D", "AB3D")).toBe(true)
    expect(textAnswerMatches("ab3d", "AB3D")).toBe(true)
    expect(textAnswerMatches(" ab3d ", "AB3D")).toBe(true)
  })
  it("rejects wrong or empty input", () => {
    expect(textAnswerMatches("AB3E", "AB3D")).toBe(false)
    expect(textAnswerMatches("", "AB3D")).toBe(false)
    expect(textAnswerMatches("   ", "AB3D")).toBe(false)
  })
})