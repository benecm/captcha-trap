const USERNAME_RE = /^[A-Za-z0-9 _-]+$/

export function validateScorePayload(body) {
  if (body === null || typeof body !== "object") throw new Error("invalid body")
  const game = typeof body.game === "string" ? body.game.trim() : ""
  if (game.length < 1 || game.length > 40) throw new Error("game must be 1-40 characters")
  const username = typeof body.username === "string" ? body.username.trim() : ""
  if (username.length < 1 || username.length > 24 || !USERNAME_RE.test(username)) {
    throw new Error("username must be 1-24 characters: letters, numbers, space, _ or -")
  }
  const { score } = body
  if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > 100000) {
    throw new Error("score must be an integer between 0 and 100000")
  }
  return { game, username, score }
}

export function parseLimit(raw) {
  if (raw === undefined) return 10
  const n = typeof raw === "string" ? Number(raw) : raw
  if (!Number.isInteger(n) || n < 1 || n > 50) throw new Error("limit must be an integer 1-50")
  return n
}