export async function upsertBestScore(pool, game, username, score) {
  const { rows } = await pool.query(
    `INSERT INTO scores (game, username, score) VALUES ($1, $2, $3)
     ON CONFLICT (game, username)
     DO UPDATE SET score = GREATEST(scores.score, EXCLUDED.score), updated_at = now()
     RETURNING score`,
    [game, username, score],
  )
  return rows[0].score
}

export async function topScores(pool, game, limit) {
  const { rows } = await pool.query(
    `SELECT username, score FROM scores WHERE game = $1 ORDER BY score DESC LIMIT $2`,
    [game, limit],
  )
  return rows.map((r, i) => ({ rank: i + 1, username: r.username, score: r.score }))
}

// FROM-based so an absent user yields zero rows (→ null); a count(*) subquery
// would always return one row and rank the absent user #1.
export async function rankOf(pool, game, username) {
  const { rows } = await pool.query(
    `SELECT 1 + (SELECT count(*) FROM scores
                 WHERE game = $1 AND score > s.score) AS rank
     FROM scores s
     WHERE game = $1 AND username = $2`,
    [game, username],
  )
  return rows.length ? Number(rows[0].rank) : null
}