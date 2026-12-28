# Captcha Trap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-first gag drinking game: players solve absurd reCAPTCHA-parody puzzles against a countdown; fail and they take a shot; username + shared best-score leaderboard.

**Architecture:** Static-site frontend (Vite + vanilla TS) served from a Render static site — instant load, no cold start. A tiny Express API (Render web service, free tier) exposes two leaderboard endpoints backed by a Neon Postgres table; one row per (game, username) keeping the best score. The game is fully playable if the API is down; score submission fails gracefully.

**Tech Stack:** Vite + vanilla TypeScript, Vitest, Express 5, `pg` (Neon Postgres, pooled connection string), Render static site + free web service, Neon free project. Node ≥ 20 (local: v22).

**Spec:** `docs/specs/2026-12-28-captcha-trap-design.md` (approved 2026-12-28)

**Placement decision (resolved in this plan):** the spec preferred Neon Functions for the API *if free-tier support could be confirmed*; it could not be confirmed, so this plan uses the spec's sanctioned fallback: a small Render web service. Rationale: proven on this account, and the API is never on the gameplay critical path (cold start only delays a score submit, covered by client retry).

## Global Constraints

- Standalone: separate repo, separate Render services, separate Neon database. Nothing shared with `bad-horror-club` except the account. Never modify or reference the `bad-horror-club*` services/projects.
- The game itself is a static site; the leaderboard API is the only backend.
- Mobile-first: portrait layout, tap targets ≥ 44px, no hover-only interactions, `touch-action: manipulation` (no double-tap zoom delay).
- Leaderboard: one row per (game, username), **best score kept** (approved Option A).
- Score = puzzles solved; a run ends on the first wrong answer or timeout.
- Tone: playful gag, never mean.
- Free tiers only: Render free static site + free web service; Neon free project.
- Dependencies: runtime `express`, `pg`; dev `vite`, `vitest`, `typescript`. Nothing else.
- No external image assets, no font CDNs — emoji + CSS only, system font stack.
- All user-facing copy lives in `src/game/copy.ts` (deck pinned in Task 2); UI code never hardcodes strings.
- Secrets: the Neon connection string goes ONLY into the Render service environment, never into the repo.
- Region: Frankfurt (`frankfurt` / `aws-eu-central-1`), matching existing services.

## Review Focus

Failure modes the spec implies but no single task's happy-path exercises. Each is pinned by a named test in the owning task:

1. **Junk input to the API** (empty/25-char/emoji username, negative or fractional score, missing game) → must get 400, never 500. → pinned in Task 4 `validate.test.js`.
2. **Same username plays again after failing** → board keeps ONE entry with the best score; no duplicates. → pinned in Task 4 `scores.test.js` (upsert SQL) and verified live in Task 10.
3. **Leaderboard API down or cold-starting** (free tier sleeps) → game fully playable; submit/fetch retry once then show the "napping" message; no crash, no blocked run. → pinned in Task 5 `api.test.js`; behavior checked in Task 10.
4. **Screen off / app switch mid-round** (phone reality) → countdown pauses while the page is hidden; returning does not instantly fail the player. → pinned in Task 3 `countdown.test.js`; wiring checked in Task 10.
5. **Double-tap on VERIFY** → a finished/ended run accepts no further answers; score can't double-advance. → pinned in Task 3 `state.test.js` (ended-run guard); UI disables the button in Task 7.

## File Structure

```
captcha-trap/                      (repo root = C:\Users\Bence\Documents\repos\captchatrap)
├── docs/specs/2026-12-28-captcha-trap-design.md   (exists — approved spec)
├── docs/plans/2026-12-28-captcha-trap.md          (this plan)
├── index.html                     (Task 7: viewport meta, title, #root, module script)
├── package.json                   (Task 1: scripts + deps)
├── vite.config.ts / tsconfig.json (Task 1: from vanilla-ts template)
├── src/
│   ├── main.ts                    (Task 7: bootstrap, screen wiring)
│   ├── config.ts                  (Task 7: API_BASE)
│   ├── api.ts                     (Task 5: leaderboard client)
│   ├── styles.css                 (Task 7 base, Task 8 theme/chaos)
│   ├── game/
│   │   ├── copy.ts                (Task 2: ALL copy + emoji deck)
│   │   ├── difficulty.ts          (Task 2: the curve)
│   │   ├── puzzles.ts             (Task 2: puzzle generators)
│   │   ├── countdown.ts           (Task 3: pausable countdown)
│   │   ├── state.ts               (Task 3: run state machine)
│   │   └── chaos.ts               (Task 8: taunt picking, shake threshold)
│   └── ui/
│       ├── screens.ts             (Task 7: welcome / shot / leaderboard screens)
│       └── puzzleView.ts          (Task 7: renders the 3 puzzle kinds + timer bar)
├── server/
│   ├── index.js                   (Task 4: express app, routes, CORS, rate limit, listen)
│   ├── validate.js                (Task 4: pure payload validation)
│   ├── scores.js                  (Task 4: SQL repository, pool passed in)
│   └── sql/001_scores.sql         (Task 4: schema)
└── tests are colocated: src/**/*.test.ts, server/**/*.test.js
```

---

### Task 1: Repo + scaffold

**Files:**
- Create: everything from the Vite `vanilla-ts` template at repo root; `README.md`; `src/smoke.test.ts`
- Existing: `docs/` (spec + this plan) get committed

**Interfaces:**
- Produces: a public GitHub repo `benecm/captcha-trap` on branch `main`; `npm test` (vitest) and `npm run build` working; deps `express`, `pg` installed.

- [ ] **Step 1: git init**

Run in `C:\Users\Bence\Documents\repos\captchatrap`:
```bash
git init -b main
```

- [ ] **Step 2: Scaffold Vite vanilla-ts into the repo root**

```bash
npm create vite@latest scaffold-tmp -- --template vanilla-ts
```
Move everything from `scaffold-tmp/` (including dotfiles like `.gitignore`) up to the repo root, then delete `scaffold-tmp/`. Do NOT let it overwrite `docs/`.

- [ ] **Step 3: Install deps**

```bash
npm install
npm install express pg
npm install -D vitest
```
Ensure `package.json` scripts are exactly:
```json
"scripts": {
  "dev": "vite",
  "build": "tsc && vite build",
  "preview": "vite preview",
  "test": "vitest run",
  "test:watch": "vitest"
}
```
Add `"engines": { "node": ">=20" }`.

- [ ] **Step 4: Write the smoke test**

Create `src/smoke.test.ts`:
```ts
import { describe, it, expect } from "vitest"
describe("scaffold", () => {
  it("vitest runs", () => { expect(1 + 1).toBe(2) })
})
```

- [ ] **Step 5: Verify test + build**

Run: `npm test` → PASS. Run: `npm run build` → succeeds, `dist/` produced.

- [ ] **Step 6: Write `README.md`**

Three short sections: what this is (one line + the gag), how to run locally (`npm install`, `npm run dev`, `npm test`), how it's deployed (Render static site + Render web service + Neon Postgres — URLs filled in during Task 9).

- [ ] **Step 7: Commit and create the public repo**

```bash
git add -A
git commit -m "scaffold captcha-trap: vite vanilla-ts + vitest + docs"
gh repo create benecm/captcha-trap --public --source=. --remote=origin --push
```
Expected: repo created, `main` pushed. If `gh` auth fails, ask the human to create an empty public repo `captcha-trap` under `benecm`, then `git remote add origin https://github.com/benecm/captcha-trap.git && git push -u origin main`.

---

### Task 2: Copy deck + difficulty curve + puzzle generators

**Files:**
- Create: `src/game/copy.ts`, `src/game/difficulty.ts`, `src/game/puzzles.ts`
- Test: `src/game/difficulty.test.ts`, `src/game/puzzles.test.ts`

**Interfaces:**
- Produces (Tasks 3, 7, 8 consume these):
```ts
// copy.ts
export const COPY: {
  title: string; subtitle: string; usernamePlaceholder: string; start: string
  prompts: { grid: (emoji: string) => string; odd: string; text: string }
  verify: string
  taunts: string[]
  shotTitle: string; shotScore: (n: number) => string; rematch: string
  leaderboardTitle: string; yourRank: (r: number) => string; notRanked: string
  playAgain: string; leaderboardUnavailable: string
  emojiDeck: string[]
}
// difficulty.ts
export function timeLimitMs(round: number): number
export function gridSize(round: number): number
export function gridTargets(round: number): number
// puzzles.ts
export type PuzzleKind = "grid" | "text" | "odd"
export interface Puzzle {
  round: number; timeLimitMs: number; prompt: string; kind: PuzzleKind
  tiles?: string[]; size?: number; targets?: number; text?: string; emoji?: string
}
export function makePuzzle(round: number, rng?: () => number): Puzzle
```

- [ ] **Step 1: Create `src/game/copy.ts` with this exact deck**

```ts
export const COPY = {
  title: "CAPTCHA TRAP",
  subtitle: "I'm not a robot. You, however…",
  usernamePlaceholder: "your name",
  start: "START",
  prompts: {
    grid: (emoji: string) => `CLICK ALL SQUARES CONTAINING ${emoji}`,
    odd: "ONE OF THESE TILES IS NOT LIKE THE OTHERS. CLICK IT.",
    text: "TYPE THE CHARACTERS. WE APOLOGIZE FOR THE QUALITY.",
  },
  verify: "VERIFY",
  taunts: [
    "ARE YOU SURE YOU'RE HUMAN?",
    "ERROR 404: SKILL NOT FOUND",
    "THE CAPTCHA WINS THIS ONE",
    "EVEN A TOASTER SOLVES THOSE FASTER",
    "NICE TRY. DRINK. 🍺",
  ],
  shotTitle: "TIME'S UP — TAKE THE SHOT! 🍺",
  shotScore: (n: number) => `You solved ${n} captcha${n === 1 ? "" : "s"}`,
  rematch: "REMATCH",
  leaderboardTitle: "HALL OF (IN)FAME",
  yourRank: (r: number) => `your rank: #${r}`,
  notRanked: "not on the board… yet",
  playAgain: "PLAY AGAIN",
  leaderboardUnavailable: "leaderboard is napping (cold start?). try again in a sec.",
  emojiDeck: ["🍺", "🍕", "👻", "🎩", "🐸", "🚗", "🌵", "🎲", "🕹️", "🧀", "💀", "🎈"],
} as const
```

- [ ] **Step 2: Write the failing difficulty tests**

Create `src/game/difficulty.test.ts`:
```ts
import { describe, it, expect } from "vitest"
import { timeLimitMs, gridSize, gridTargets } from "./difficulty"

describe("difficulty curve", () => {
  it("starts at 20s and drops 2s per round, floored at 6s", () => {
    expect(timeLimitMs(1)).toBe(20000)
    expect(timeLimitMs(4)).toBe(14000)
    expect(timeLimitMs(8)).toBe(6000)
    expect(timeLimitMs(30)).toBe(6000)
  })
  it("grows the grid 3 → 4 → 5", () => {
    expect(gridSize(1)).toBe(3); expect(gridSize(2)).toBe(3)
    expect(gridSize(3)).toBe(4); expect(gridSize(4)).toBe(4)
    expect(gridSize(5)).toBe(5); expect(gridSize(9)).toBe(5)
  })
  it("grows target count 3 → 4 → 5", () => {
    expect(gridTargets(2)).toBe(3); expect(gridTargets(4)).toBe(4); expect(gridTargets(5)).toBe(5)
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/game/difficulty.test.ts`
Expected: FAIL — cannot resolve `./difficulty`.

- [ ] **Step 4: Implement `src/game/difficulty.ts`**

```ts
export const timeLimitMs = (round: number): number =>
  Math.max(6000, 20000 - (round - 1) * 2000)
export const gridSize = (round: number): number => (round <= 2 ? 3 : round <= 4 ? 4 : 5)
export const gridTargets = (round: number): number => (round <= 2 ? 3 : round <= 4 ? 4 : 5)
```
These values are first tuning; Task 10's phone playtest may adjust them (update tests in the same commit).

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/game/difficulty.test.ts` → PASS.

- [ ] **Step 6: Write the failing puzzle-generator tests**

Create `src/game/puzzles.test.ts`. Use a deterministic stub `const half = () => 0.5`. Assertions (write as tests with these names):
- `round 1 and 2 are always grid puzzles`: `makePuzzle(1, half).kind === "grid"` for many rng values (loop 20 values from a small fixed array — kind must not depend on rng in tiers 1–2).
- `grid puzzle has size² tiles and exactly targets copies of the emoji`: for rounds 1..6, `p.tiles.length === p.size * p.size`, `p.tiles.filter(t => t === p.emoji).length === gridTargets(round)`, and every tile is in `COPY.emojiDeck`.
- `kind tiers`: round 3–4 produce only `"grid"` or `"odd"`; round 5+ produce only `"grid"`, `"text"`, or `"odd"` (assert over a loop of rng values).
- `odd puzzle has exactly one different tile`: for an `"odd"` puzzle, distinct emoji count is 2 and the minority emoji appears exactly once.
- `text puzzle length and charset`: `p.text.length === Math.min(round - 1, 6)` and every char is in `"ABCDEFGHJKMNPQRSTUVWXYZ23456789"` (no I, L, O, 0, 1).
- `prompt matches kind`: grid prompt === `COPY.prompts.grid(p.emoji)`, odd === `COPY.prompts.odd`, text === `COPY.prompts.text`.
- `timeLimitMs comes from difficulty.ts`: `p.timeLimitMs === timeLimitMs(p.round)`.

- [ ] **Step 7: Run tests to verify they fail**

Run: `npx vitest run src/game/puzzles.test.ts` → FAIL — cannot resolve `./puzzles`.

- [ ] **Step 8: Implement `src/game/puzzles.ts`**

`makePuzzle(round, rng = () => Math.random): Puzzle`. Kind selection by tier: rounds 1–2 `"grid"` only; 3–4 `rng() < 0.5 ? "grid" : "odd"`; 5+ uniform over the three kinds. Generation rules:
- **grid:** `size = gridSize(round)`, `emoji` = random pick from `COPY.emojiDeck`; fillers = random picks from the deck EXCLUDING `emoji` (so counts are exact); `targets = gridTargets(round)`; shuffle tiles (Fisher–Yates with `rng`); `prompt = COPY.prompts.grid(emoji)`.
- **odd:** `size = gridSize(round)`; pick two DIFFERENT emojis (odd, filler); filler fills `size² − 1` tiles, odd appears exactly once at a random index; shuffle.
- **text:** length `Math.min(round − 1, 6)`; each char random from `"ABCDEFGHJKMNPQRSTUVWXYZ23456789"`.
- All kinds: `round`, `timeLimitMs = timeLimitMs(round)`, `prompt` per kind.

- [ ] **Step 9: Run tests to verify they pass**

Run: `npx vitest run src/game/` → all PASS.

- [ ] **Step 10: Commit**

```bash
git add src/game docs
git commit -m "task 2: copy deck, difficulty curve, puzzle generators"
git push
```

---

### Task 3: Countdown + run state machine

**Files:**
- Create: `src/game/countdown.ts`, `src/game/state.ts`
- Test: `src/game/countdown.test.ts`, `src/game/state.test.ts`

**Interfaces:**
- Consumes: `makePuzzle` from Task 2.
- Produces (Tasks 7, 8 consume these):
```ts
// countdown.ts
export interface Countdown {
  remainingMs: number          // live value, updated by the internal tick
  pause(): void; resume(): void; cancel(): void
}
export function createCountdown(durationMs: number, onExpire: () => void, now?: () => number): Countdown
// state.ts
export interface Run {
  username: string; round: number; score: number
  status: "active" | "ended"; puzzle: Puzzle | null
}
export function createRun(username: string, rng?: () => number): Run
export function submitAnswer(run: Run, correct: boolean): { run: Run; correct: boolean }
```

- [ ] **Step 1: Write the failing countdown tests**

Create `src/game/countdown.test.ts` using `vi.useFakeTimers()` and an injectable clock (`let t = 0; const now = () => t`):
- `ticks down and fires onExpire once`: create with 1000ms; advance 500 → `remainingMs === 500`; advance 500 → expire fired exactly once, `remainingMs === 0`.
- `pause freezes time, resume continues` (Review Focus #4): advance 500; `pause()`; simulate `t += 5000` and advance timers 5000 → `remainingMs` still 500 and not expired; `resume()`; advance 500 → expired.
- `cancel stops everything`: after `cancel()`, advancing timers never fires `onExpire`.

Implementation hint for the timer module: tick every 100ms via `setInterval`; compute elapsed as `now() - startTs - pausedMs`; clamp `remainingMs` at 0; fire `onExpire` once.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/game/countdown.test.ts` → FAIL — cannot resolve `./countdown`.

- [ ] **Step 3: Implement `src/game/countdown.ts`** per the interface and hint above.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/game/countdown.test.ts` → PASS.

- [ ] **Step 5: Write the failing state tests**

Create `src/game/state.test.ts` with `const half = () => 0.5`:
- `createRun starts round 1, score 0, active, with a puzzle`: `toMatchObject({ round: 1, score: 0, status: "active" })`, `puzzle` non-null, `puzzle.round === 1`, `username` stored.
- `correct answer advances the round and score`: `submitAnswer(run, true)` → `{ correct: true }`, `run.round === 2`, `run.score === 1`, status `"active"`, new puzzle with `round === 2`.
- `wrong answer ends the run keeping the score`: from a run at round 3 (score 2), `submitAnswer(run, false)` → status `"ended"`, `score === 2`, puzzle unchanged.
- `ended run ignores further answers (double-tap guard, Review Focus #5)`: `submitAnswer(endedRun, true)` returns the SAME run object unchanged (`toBe`) and `correct === false`.

- [ ] **Step 6: Run tests to verify they fail**

Run: `npx vitest run src/game/state.test.ts` → FAIL — cannot resolve `./state`.

- [ ] **Step 7: Implement `src/game/state.ts`**

`createRun`: round 1, score 0, status `"active"`, `puzzle = makePuzzle(1, rng)`. `submitAnswer`: if `status === "ended"` return `{ run, correct: false }` (same object); if correct → `newRound = round + 1`, `score = newRound - 1`, `puzzle = makePuzzle(newRound, rng)`, return the new run; if wrong → new run object with `status: "ended"`, same round/score/puzzle. Invariant: `score === round - 1` always (puzzles solved).

- [ ] **Step 8: Run tests to verify they pass**

Run: `npx vitest run src/game/` → all PASS.

- [ ] **Step 9: Commit**

```bash
git add src/game
git commit -m "task 3: pausable countdown + run state machine"
git push
```

---

### Task 4: Leaderboard API (validation, SQL repository, routes)

**Files:**
- Create: `server/validate.js`, `server/scores.js`, `server/index.js`, `server/sql/001_scores.sql`
- Test: `server/validate.test.js`, `server/scores.test.js`, `server/index.test.js`

**Interfaces:**
- Produces (Tasks 9, 10 consume):
```
POST /scores   body {game, username, score}  → 201 {ok:true, bestScore:number} | 400 {error:string} | 429 {error}
GET  /scores?game=&limit=&username=          → 200 {top:[{rank,username,score}], yourRank:number|null}
GET  /health                                 → 200 {ok:true}
```
```js
// validate.js
export function validateScorePayload(body): { game: string; username: string; score: number }  // throws Error(msg) on invalid
export function parseLimit(raw): number   // default 10; must be integer 1..50 or throws
// scores.js — every function receives a duck-typed pool: { query(sql, params) → {rows} }
export async function upsertBestScore(pool, game, username, score): Promise<number>   // best score after upsert
export async function topScores(pool, game, limit): Promise<{rank:number;username:string;score:number}[]>
export async function rankOf(pool, game, username): Promise<number|null>
// index.js
export function createApp(pool): express.Application   // exported for tests; index.js itself listens when run directly
```

- [ ] **Step 1: Write the failing validation tests**

Create `server/validate.test.js` — assertions:
- `accepts and normalizes a valid payload`: `{game:"captcha-trap", username:"  alice ", score:3}` → `{game:"captcha-trap", username:"alice", score:3}`.
- `rejects bad usernames`: `""`, `"x".repeat(25)`, `"alice!"`, `"   "` → throws.
- `rejects bad scores`: `-1`, `1.5`, `"3"`, `null`, `100001` → throws.
- `rejects bad game and missing fields`: `game:""`, `game` missing, body `null` → throws.
- `parseLimit`: `undefined → 10`; `"5" → 5`; `"0"`, `"51"`, `"abc"`, `1.5` → throws.

Rules pinned: username after trim must match `/^[A-Za-z0-9 _-]+$/` and be 1–24 chars; score must be an integer 0–100000; game 1–40 chars, trimmed.

- [ ] **Step 2: Run to verify fail** — `npx vitest run server/validate.test.js` → FAIL.

- [ ] **Step 3: Implement `server/validate.js`** (pure functions, throw `Error` with a short human-readable message).

- [ ] **Step 4: Run to verify pass** → PASS.

- [ ] **Step 5: Write the failing repository tests**

Create `server/scores.test.js` with a fake pool: `const pool = { query: vi.fn(async () => ({ rows: [...] })) }`. Assertions:
- `upsertBestScore runs the best-keeping upsert and returns the stored score`: fake returns `{rows:[{score:7}]}` → resolves `7`; the SQL string passed to `query` contains `ON CONFLICT (game, username)`, `GREATEST`, and `RETURNING score`; params are `[game, username, score]`.
- `topScores ranks 1-based`: rows `[{username:"a",score:9},{username:"b",score:4}]`, limit 2 → `[{rank:1,username:"a",score:9},{rank:2,username:"b",score:4}]`; SQL contains `ORDER BY score DESC` and uses the limit param.
- `rankOf returns the rank or null`: `{rows:[{rank:3}]}` → `3`; `{rows:[]}` → `null`.

Also create `server/sql/001_scores.sql` with this exact schema:
```sql
CREATE TABLE IF NOT EXISTS scores (
  id bigint generated always as identity primary key,
  game text not null,
  username text not null,
  score integer not null check (score >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game, username)
);
```

- [ ] **Step 6: Run to verify fail** — `npx vitest run server/scores.test.js` → FAIL.

- [ ] **Step 7: Implement `server/scores.js`**

`upsertBestScore` SQL (params `$1..$3`):
```sql
INSERT INTO scores (game, username, score) VALUES ($1, $2, $3)
ON CONFLICT (game, username)
DO UPDATE SET score = GREATEST(scores.score, EXCLUDED.score), updated_at = now()
RETURNING score
```
`topScores`: `SELECT username, score FROM scores WHERE game = $1 ORDER BY score DESC LIMIT $2`, map to 1-based ranks. `rankOf`: `SELECT 1 + (SELECT count(*) FROM scores WHERE game = $1 AND score > (SELECT score FROM scores WHERE game = $1 AND username = $2)) AS rank`, rows empty (user absent) → `null`.

- [ ] **Step 8: Run to verify pass** → PASS.

- [ ] **Step 9: Write the failing route tests**

Create `server/index.test.js`: build the app with a fake pool, `const srv = app.listen(0)`, use global `fetch` against `http://127.0.0.1:${port}`, close in `afterAll`. Assertions:
- `POST /scores valid → 201 {ok:true, bestScore}` (fake pool returns `{rows:[{score:5}]}`).
- `POST /scores invalid → 400 {error}` with a message (e.g. empty username).
- `POST /scores rate limit → 429 on the 11th request within a minute` (fire 10 valid posts, 11th expects 429).
- `GET /scores → {top, yourRank}`: fake pool answers both queries; with `username` param `yourRank` is a number, without it `null`.
- `GET /health → 200 {ok:true}`.
- `CORS header present`: every response has `access-control-allow-origin: *`; `OPTIONS /scores` preflight → 204.

- [ ] **Step 10: Run to verify fail** — `npx vitest run server/index.test.js` → FAIL.

- [ ] **Step 11: Implement `server/index.js`**

- `createApp(pool)`: `express.json()`; CORS middleware (`Access-Control-Allow-Origin: *`, allow `GET,POST,OPTIONS`, `Access-Control-Allow-Headers: Content-Type`; OPTIONS → 204); in-memory rate limiter for `POST /scores` only (Map of ip → timestamps, max 10 per 60_000ms → 429 `{error:"slow down"}`); routes per the interface table; validation errors → 400 `{error: msg}`; unexpected errors → 500 `{error:"internal"}` (log to console).
- Module bottom: `if (process.env.DATABASE_URL) { create pg Pool from it; app.listen(process.env.PORT || 3001) }` — importing `createApp` in tests must NOT start a server or require `DATABASE_URL`.

- [ ] **Step 12: Run all tests** — `npm test` → all PASS.

- [ ] **Step 13: Commit**

```bash
git add server
git commit -m "task 4: leaderboard API — validation, best-score upsert, routes, rate limit"
git push
```

---

### Task 5: Leaderboard client (api.ts)

**Files:**
- Create: `src/api.ts`, `src/config.ts`
- Test: `src/api.test.ts`

**Interfaces:**
- Produces (Tasks 7, 8 consume):
```ts
export const GAME_ID = "captcha-trap"
export interface LeaderboardEntry { rank: number; username: string; score: number }
export interface Leaderboard { top: LeaderboardEntry[]; yourRank: number | null }
export function submitScore(game: string, username: string, score: number): Promise<{ bestScore: number } | null>
export function fetchLeaderboard(game: string, username: string, limit?: number): Promise<Leaderboard | null>
```
`null` = unavailable (never throws). Timeout 20s via `AbortController`; ONE automatic retry after a failure; both attempts failing → resolve `null`.

- [ ] **Step 1: Write the failing tests**

Create `src/api.test.ts` with `vi.stubGlobal("fetch", mockFetch)`. Assertions:
- `submitScore posts the right shape`: fetch called with `${API_BASE}/scores`, method POST, JSON body `{game, username, score}`; resolves `{bestScore}` from the response.
- `submitScore retries once then resolves null on persistent failure` (Review Focus #3): fetch rejects (or times out) twice → resolves `null`, fetch called exactly twice.
- `submitScore succeeds on the retry`: first call rejects, second resolves → resolves the value.
- `fetchLeaderboard builds the query`: URL contains `game=`, `limit=` (default 10), and `username=`; resolves `{top, yourRank}`.
- `fetchLeaderboard resolves null when the API is down`: both attempts fail → `null`.
(Use a controllable mock: reject/resolve per call index. For timeout behavior, mock `fetch` to reject with a DOMException-like error when the signal aborts, or simply assert the retry-on-rejection path — the AbortController wiring is verified by inspection in Task 7.)

- [ ] **Step 2: Run to verify fail** — `npx vitest run src/api.test.ts` → FAIL.

- [ ] **Step 3: Implement `src/api.ts`** — one internal `request<T>(url, init): Promise<T | null>` doing timeout + single retry; the two exports are thin wrappers. `API_BASE` is imported from `src/config.ts` — create `src/config.ts` in this task:
```ts
export const API_BASE: string =
  (import.meta.env.VITE_API_BASE as string | undefined) ?? "https://captcha-trap-api.onrender.com"
```

- [ ] **Step 4: Run to verify pass** — `npx vitest run src/api.test.ts` → PASS; `npm run build` still succeeds.

- [ ] **Step 5: Commit**

```bash
git add src/api.ts src/api.test.ts src/config.ts
git commit -m "task 5: leaderboard client with timeout + retry"
git push
```

---

### Task 6: UI — playable game end-to-end (manual verification)

**Files:**
- Modify: `index.html`
- Create: `src/main.ts`, `src/ui/screens.ts`, `src/ui/puzzleView.ts`, `src/styles.css`
- Test: manual (no new unit tests — all logic is already tested; this task wires DOM)

**Interfaces:**
- Consumes: `COPY` (Task 2), `createRun`/`submitAnswer`/`Run` (Task 3), `createCountdown`/`Countdown` (Task 3), `submitScore`/`fetchLeaderboard`/`GAME_ID` (Task 5), `API_BASE` (Task 5).
- Produces: the running app; `src/main.ts` exports nothing.

Screens (all copy from `COPY`, portrait, ≥44px tap targets):
1. **Welcome:** title, subtitle, username input (client-side mirror of server rules: trimmed, 1–24, `/^[A-Za-z0-9 _-]+$/` — show a short error and block START otherwise), START button.
2. **Game:** prompt text, puzzle view by kind (grid: tappable tiles with selected state + VERIFY button; odd: tappable tiles; text: input + VERIFY), timer bar draining over `puzzle.timeLimitMs`. VERIFY disabled from first tap until the next puzzle loads (double-tap guard, Review Focus #5). Wrong or expired → Shot screen. Grid answer correctness: selected set equals target set. Text: exact match. Odd: clicked index is the odd one.
3. **Shot:** `COPY.shotTitle`, a random taunt from `COPY.taunts` as subtitle, `COPY.shotScore(run.score)`, buttons REMATCH (new run, same username) and LEADERBOARD. Fire `submitScore(GAME_ID, username, score)` in the background — failure is silent here (the leaderboard screen covers it).
4. **Leaderboard:** `COPY.leaderboardTitle`, list of `{rank, username, score}` (highlight the player's row), `COPY.yourRank(n)` or `COPY.notRanked`, `COPY.leaderboardUnavailable` + retry button when `fetchLeaderboard` returns `null`, PLAY AGAIN button.

Wiring requirements:
- `document.addEventListener("visibilitychange")`: hidden → `countdown.pause()`, visible → `countdown.resume()` (Review Focus #4).
- Timer bar: 100ms interval reading `countdown.remainingMs`.
- `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `<title>Captcha Trap 🍺</title>`, `#root`, `<script type="module" src="/src/main.ts">`, `theme-color` `#0d0d12`.
- Base CSS in `styles.css`: system font stack, dark background, centered column layout, `touch-action: manipulation` on interactive elements.

- [ ] **Step 1: Implement the four screens + wiring per the spec above** (one commit-ready change set).

- [ ] **Step 2: Verify build** — `npm run build` → succeeds (TS strict passes).

- [ ] **Step 3: Manual verification in browser** — `npm run dev`; open with device emulation (iPhone size, portrait); play a full run: correct answers advance, wrong answer → shot screen, timeout → shot screen, REMATCH works, leaderboard screen shows the "napping" message (API not deployed yet — that is the expected pass here), no layout overflow at 360px width.

- [ ] **Step 4: Commit**

```bash
git add index.html src/main.ts src/ui src/styles.css
git commit -m "task 6: playable game UI — screens, puzzle views, timer, visibility pause"
git push
```

---

### Task 7: Chaos + New Year's theme

**Files:**
- Create: `src/game/chaos.ts`
- Test: `src/game/chaos.test.ts`
- Modify: `src/ui/puzzleView.ts`, `src/styles.css`, `src/main.ts`

**Interfaces:**
- Produces (consumed by UI):
```ts
export function pickTaunt(rng?: () => number): string      // uniform from COPY.taunts
export function shouldShake(remainingMs: number): boolean  // remainingMs <= 5000 && > 0
```

- [ ] **Step 1: Write the failing tests** — `pickTaunt` returns deck members for rng 0 and 0.99 (first/last); `shouldShake(5000) === true`, `shouldShake(5001) === false`, `shouldShake(0) === false`.

- [ ] **Step 2: Run to verify fail** → FAIL.

- [ ] **Step 3: Implement `chaos.ts`** and wire it:
- Shake: while the timer bar is in `shouldShake` range, add class `shake` to the puzzle container (remove when resumed); CSS keyframes translate ±6px / rotate ±1deg, 0.4s loop.
- Jitter: from round 5, tiles get class `jitter` (subtle 2px wobble, staggered animation-delay).
- Taunt: Shot screen subtitle uses `pickTaunt()`.
- Theme (NYE): background `#0d0d12`, accent gold `#ffd166`, secondary magenta `#ff5d8f`; big 🍺 pop animation on the shot screen (CSS scale-in); festive but readable — high contrast text.

- [ ] **Step 4: Run tests to verify pass** → PASS; `npm run build` succeeds.

- [ ] **Step 5: Manual check** — `npm run dev`: shake appears under 5s, jitter from round 5, taunt varies across reloads, theme looks festive on phone emulation.

- [ ] **Step 6: Commit**

```bash
git add src/game/chaos.ts src/game/chaos.test.ts src/ui src/styles.css src/main.ts
git commit -m "task 7: chaos effects + new year's theme"
git push
```

---

### Task 8: Neon database

**Files:**
- No repo files change (schema already committed in Task 4 as `server/sql/001_scores.sql`).

**Interfaces:**
- Produces (Task 9 consumes): a pooled connection string for the `scores` table.

- [ ] **Step 1: Create the Neon project** — preferred: Neon MCP `create_project` (name `captcha-trap`, org `org-steep-dew-38371568`, region `aws-eu-central-1`). Fallback if MCP unavailable: console.neon.tech → New Project, same name/region. If the free plan refuses a second project, fallback: create a database named `captcha_trap` inside the existing project instead (data stays isolated; note the deviation in the final summary).

- [ ] **Step 2: Apply the schema** — run the exact contents of `server/sql/001_scores.sql` on the `main` branch (Neon MCP `run_sql`, or SQL editor in console).

- [ ] **Step 3: Smoke test** — `SELECT count(*) FROM scores;` → returns `0`.

- [ ] **Step 4: Get the pooled connection string** — Neon MCP `get_connection_string` (pooled) for the project. This string is a SECRET: it goes only into the Render env var in Task 9, never into the repo. If pooled connections misbehave with `pg`, switch to the direct (non-pooled) string.

- [ ] **Step 5: Record nothing in git** — `git status` must be clean.

---

### Task 9: Deploy to Render (static site + API)

**Files:**
- Modify: `README.md` (fill in the two live URLs)

**Interfaces:**
- Consumes: repo `benecm/captcha-trap` @ `main` (pushed through Task 7), Neon pooled connection string (Task 8).
- Render workspace for every MCP call: `tea-d79oipoule4c73aqvqig` ("My Workspace"). Neon org (Task 8): `org-steep-dew-38371568`.
- Produces: `https://captcha-trap-web.onrender.com` (game), `https://captcha-trap-api.onrender.com` (API).

- [ ] **Step 1: Create the static site** — Render MCP `create_static_site` (fallback: dashboard → New → Static Site), exact values:
  - Name: `captcha-trap-web` · Repo: `benecm/captcha-trap` · Branch: `main` · Region: Frankfurt
  - Build command: `npm ci && npm run build` · Publish path: `dist`
  - Auto-deploy: on commit

- [ ] **Step 2: Create the API web service** — Render MCP `create_web_service` (fallback: dashboard → New → Web Service), exact values:
  - Name: `captcha-trap-api` · Repo: `benecm/captcha-trap` · Branch: `main` · Region: Frankfurt
  - Build command: `npm ci` · Start command: `node server/index.js`
  - Health check path: `/health` · Auto-deploy: on commit
  - Env var: `DATABASE_URL` = the pooled Neon string from Task 8 (marked secret)

- [ ] **Step 3: Wait for first deploys** — static site builds; API passes its health check (free-tier first boot can take a minute; if it fails, check the deploy logs — most common cause is a missing `DATABASE_URL`).

- [ ] **Step 4: Live smoke tests**

```bash
curl -s https://captcha-trap-api.onrender.com/health          # {"ok":true} (retry after cold start)
curl -s -X POST https://captcha-trap-api.onrender.com/scores \
  -H 'Content-Type: application/json' \
  -d '{"game":"captcha-trap","username":"deploy-check","score":1}'   # {"ok":true,"bestScore":1}
curl -s 'https://captcha-trap-api.onrender.com/scores?game=captcha-trap&limit=5'  # {"top":[...],"yourRank":null}
curl -sI https://captcha-trap-web.onrender.com                # 200, HTML
```
(Cold start: the first API request may take ~30–50s; retry once before calling it broken.)

- [ ] **Step 5: Update README URLs, commit, push**

```bash
git add README.md && git commit -m "task 9: deploy URLs in README" && git push
```

---

### Task 10: End-to-end verification + phone playtest + tuning

**Files:**
- Modify: any tuned values (`src/game/difficulty.ts`, `src/game/copy.ts`) + their tests in the same commit

- [ ] **Step 1: Full live round-trip (desktop)** — play at the static-site URL: finish a run with score ≥ 1 → shot screen → open leaderboard → the username appears with the right rank.

- [ ] **Step 2: Replay keeps best score (Review Focus #2)** — play again with a LOWER score → leaderboard still shows the first (higher) score, single entry for the username.

- [ ] **Step 3: Phone playtest (the real target — needs the human)** — send the URL to the human's phone and check, ideally together on New Year's Eve rehearsal:
  - loads fast (static site, no cold start), portrait layout fits, taps are comfortable (≥44px)
  - screen-off / app-switch mid-round → timer paused on return (no unfair fail)
  - first score submit of a cold API → shows retry/"napping" message, then succeeds
  - difficulty feel: rounds 1–3 comfortable, ramp noticeable but not unfair; taunts land as funny, not mean

- [ ] **Step 4: Tune if needed** — adjust curve values or taunt copy; update the pinned tests in `difficulty.test.ts` / `puzzles.test.ts` in the SAME commit; `npm test` green.

- [ ] **Step 5: Final push + verify redeploy** — `git push`; confirm both Render services redeploy green.

- [ ] **Step 6: Done summary to the human** — URLs, what was tuned, any deviations (e.g. Neon fallback), and the New Year's Eve reminder: the game is ready; just send the link.

---

## Post-plan notes

- **Spam protection** is deliberately light (rate limit + username charset). Cheating via direct API calls is an accepted risk for a gag game — noted, not built against.
- **Deferred (per approved design):** the "shots taken" counter beside names; Neon Functions placement; dodging fake buttons and moving targets from the spec's chaos list — judged frustrating rather than playful; shake + jitter + taunts + timer pressure carry the chaos (spec left the exact set to the builder).
- If the human wants the game private/password-gated later, that's a new request — out of scope here.