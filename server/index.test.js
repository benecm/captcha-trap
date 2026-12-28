import { describe, it, expect, vi } from "vitest"
import { createApp } from "./index"

async function withApp(pool, fn) {
  const srv = createApp(pool).listen(0)
  await new Promise((r) => srv.once("listening", r))
  try {
    await fn(`http://127.0.0.1:${srv.address().port}`)
  } finally {
    srv.closeAllConnections()
    srv.close()
  }
}

const validBody = { game: "captcha-trap", username: "alice", score: 5 }

describe("API routes", () => {
  it("POST /scores valid → 201 {ok, bestScore}", async () => {
    const pool = { query: vi.fn(async () => ({ rows: [{ score: 5 }] })) }
    await withApp(pool, async (base) => {
      const res = await fetch(`${base}/scores`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validBody),
      })
      expect(res.status).toBe(201)
      expect(await res.json()).toEqual({ ok: true, bestScore: 5 })
    })
  })

  it("POST /scores invalid → 400 {error}", async () => {
    const pool = { query: vi.fn() }
    await withApp(pool, async (base) => {
      const res = await fetch(`${base}/scores`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...validBody, username: "" }),
      })
      expect(res.status).toBe(400)
      const body = await res.json()
      expect(typeof body.error).toBe("string")
      expect(body.error.length).toBeGreaterThan(0)
    })
  })

  it("POST /scores rate limit → 429 on the 11th request within a minute", async () => {
    const pool = { query: vi.fn(async () => ({ rows: [{ score: 1 }] })) }
    await withApp(pool, async (base) => {
      const post = () => fetch(`${base}/scores`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validBody),
      })
      for (let i = 0; i < 10; i++) expect((await post()).status).toBe(201)
      expect((await post()).status).toBe(429)
    })
  })

  it("GET /scores → {top, yourRank}", async () => {
    const pool = {
      query: vi.fn(async (sql) => ({
        rows: sql.includes("ORDER BY")
          ? [{ username: "a", score: 9 }, { username: "b", score: 4 }]
          : [{ rank: 2 }],
      })),
    }
    await withApp(pool, async (base) => {
      const withUser = await (await fetch(
        `${base}/scores?game=captcha-trap&limit=5&username=alice`,
      )).json()
      expect(withUser.top).toEqual([
        { rank: 1, username: "a", score: 9 },
        { rank: 2, username: "b", score: 4 },
      ])
      expect(withUser.yourRank).toBe(2)

      const anon = await (await fetch(`${base}/scores?game=captcha-trap&limit=5`)).json()
      expect(anon.yourRank).toBe(null)
    })
  })

  it("GET /health → 200 {ok:true}", async () => {
    await withApp({ query: vi.fn() }, async (base) => {
      const res = await fetch(`${base}/health`)
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ ok: true })
    })
  })

  it("CORS header present; OPTIONS preflight → 204", async () => {
    const pool = { query: vi.fn(async () => ({ rows: [{ score: 5 }] })) }
    await withApp(pool, async (base) => {
      const res = await fetch(`${base}/health`)
      expect(res.headers.get("access-control-allow-origin")).toBe("*")
      const pre = await fetch(`${base}/scores`, { method: "OPTIONS" })
      expect(pre.status).toBe(204)
      expect(pre.headers.get("access-control-allow-origin")).toBe("*")
    })
  })
})