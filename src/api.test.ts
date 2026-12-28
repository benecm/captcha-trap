import { describe, it, expect, vi, afterEach } from "vitest"
import { submitScore, fetchLeaderboard, GAME_ID } from "./api"
import { API_BASE } from "./config"

const ok = (data: unknown) => ({ ok: true, json: async () => data })
const boom = () => { throw new Error("network down") }

function stubFetch(results: Array<() => unknown>) {
  let i = 0
  const fn = vi.fn(async (..._args: any[]) => results[Math.min(i++, results.length - 1)]())
  vi.stubGlobal("fetch", fn)
  return fn
}

afterEach(() => { vi.unstubAllGlobals() })

describe("submitScore", () => {
  it("posts the right shape", async () => {
    const fn = stubFetch([() => ok({ ok: true, bestScore: 5 })])
    expect(await submitScore(GAME_ID, "alice", 5)).toEqual({ bestScore: 5 })
    const [url, init] = fn.mock.calls[0]
    expect(url).toBe(`${API_BASE}/scores`)
    expect(init.method).toBe("POST")
    expect(JSON.parse(init.body)).toEqual({ game: "captcha-trap", username: "alice", score: 5 })
  })

  it("retries once then resolves null on persistent failure", async () => {
    const fn = stubFetch([boom, boom])
    expect(await submitScore(GAME_ID, "alice", 3)).toBe(null)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it("succeeds on the retry", async () => {
    stubFetch([boom, () => ok({ ok: true, bestScore: 2 })])
    expect(await submitScore(GAME_ID, "alice", 2)).toEqual({ bestScore: 2 })
  })
})

describe("fetchLeaderboard", () => {
  it("builds the query", async () => {
    const data = { top: [{ rank: 1, username: "a", score: 9 }], yourRank: 2 }
    const fn = stubFetch([() => ok(data)])
    expect(await fetchLeaderboard(GAME_ID, "alice")).toEqual(data)
    const url: string = fn.mock.calls[0][0]
    expect(url).toContain("game=captcha-trap")
    expect(url).toContain("limit=10")
    expect(url).toContain("username=alice")
  })

  it("resolves null when the API is down", async () => {
    stubFetch([boom, boom])
    expect(await fetchLeaderboard(GAME_ID, "alice")).toBe(null)
  })
})