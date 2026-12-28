import { describe, it, expect, vi } from "vitest"
import { upsertBestScore, topScores, rankOf } from "./scores"

describe("scores repository", () => {
  it("upsertBestScore runs the best-keeping upsert and returns the stored score", async () => {
    const pool = { query: vi.fn(async () => ({ rows: [{ score: 7 }] })) }
    expect(await upsertBestScore(pool, "captcha-trap", "alice", 7)).toBe(7)
    const [sql, params] = pool.query.mock.calls[0]
    expect(sql).toContain("ON CONFLICT (game, username)")
    expect(sql).toContain("GREATEST")
    expect(sql).toContain("RETURNING score")
    expect(params).toEqual(["captcha-trap", "alice", 7])
  })

  it("topScores ranks 1-based", async () => {
    const pool = { query: vi.fn(async () => ({
      rows: [{ username: "a", score: 9 }, { username: "b", score: 4 }],
    })) }
    expect(await topScores(pool, "captcha-trap", 2)).toEqual([
      { rank: 1, username: "a", score: 9 },
      { rank: 2, username: "b", score: 4 },
    ])
    const [sql, params] = pool.query.mock.calls[0]
    expect(sql).toContain("ORDER BY score DESC")
    expect(params).toContain(2)
  })

  it("rankOf returns the rank or null", async () => {
    const found = { query: vi.fn(async () => ({ rows: [{ rank: 3 }] })) }
    expect(await rankOf(found, "captcha-trap", "alice")).toBe(3)
    const missing = { query: vi.fn(async () => ({ rows: [] })) }
    expect(await rankOf(missing, "captcha-trap", "nobody")).toBe(null)
  })
})