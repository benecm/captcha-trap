import express from "express"
import pg from "pg"
import { validateScorePayload, parseLimit } from "./validate.js"
import { upsertBestScore, topScores, rankOf } from "./scores.js"

export function createApp(pool) {
  const app = express()
  app.use(express.json())

  app.use((req, res, next) => {
    res.set("Access-Control-Allow-Origin", "*")
    res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS")
    res.set("Access-Control-Allow-Headers", "Content-Type")
    if (req.method === "OPTIONS") return res.status(204).end()
    next()
  })

  // rate limit: POST /scores only — 10 per minute per ip
  const hits = new Map()
  app.use("/scores", (req, res, next) => {
    if (req.method !== "POST") return next()
    const now = Date.now()
    const recent = (hits.get(req.ip) || []).filter((t) => now - t < 60_000)
    if (recent.length >= 10) {
      hits.set(req.ip, recent)
      return res.status(429).json({ error: "slow down" })
    }
    recent.push(now)
    hits.set(req.ip, recent)
    next()
  })

  app.post("/scores", (req, res, next) => {
    let payload
    try {
      payload = validateScorePayload(req.body)
    } catch (err) {
      return res.status(400).json({ error: err.message })
    }
    upsertBestScore(pool, payload.game, payload.username, payload.score)
      .then((bestScore) => res.status(201).json({ ok: true, bestScore }))
      .catch(next)
  })

  app.get("/scores", (req, res, next) => {
    let limit
    try {
      limit = parseLimit(req.query.limit)
    } catch (err) {
      return res.status(400).json({ error: err.message })
    }
    const game = typeof req.query.game === "string" ? req.query.game : ""
    const username = typeof req.query.username === "string" ? req.query.username.trim() : ""
    Promise.resolve()
      .then(() => topScores(pool, game, limit))
      .then((top) => (username ? rankOf(pool, game, username).then((r) => ({ top, yourRank: r })) : { top, yourRank: null }))
      .then((result) => res.json(result))
      .catch(next)
  })

  app.get("/health", (req, res) => res.json({ ok: true }))

  // 4-arg signature: express error-handling middleware
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err instanceof SyntaxError || err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "invalid JSON body" })
    }
    console.error(err)
    res.status(500).json({ error: "internal" })
  })

  return app
}

if (process.env.DATABASE_URL) {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
  createApp(pool).listen(process.env.PORT || 3001)
}