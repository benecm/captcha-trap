# Captcha Trap 🍺

A phone-first gag drinking game: solve absurd reCAPTCHA-parody puzzles against a countdown — fail and you take a shot. Username entry + a shared best-score leaderboard. Built for New Year's Eve.

## Run locally

```bash
npm install
npm run dev    # the game
npm test       # vitest
```

## Deployment

- Game: Render static site — https://captcha-trap-web.onrender.com
- Leaderboard API: Render web service — https://captcha-trap-api.onrender.com
- Data: Neon Postgres (`scores` table, schema in `server/sql/001_scores.sql`).