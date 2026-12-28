# Levels + Fake reCAPTCHA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Difficulty presets (Chill / Normal / Nightmare) chosen behind a fake "I'm not a robot" checkbox gate, per-difficulty leaderboard boards, and reCAPTCHA-v2-style widget chrome around the game.

**Architecture:** `difficulty.ts` gains a preset table consumed by the puzzle generators and run state; `screens.ts` welcome becomes a white widget card (checkbox → spinner → username + picker + START); `main.ts` derives per-difficulty game ids (`captcha-trap-<difficulty>`) for the unchanged generic API — zero backend/schema changes. All widget chrome is CSS + copy from `copy.ts`.

**Tech Stack:** Unchanged — Vite + vanilla TypeScript, Vitest; Express/pg API already deployed, untouched.

**Spec:** `docs/specs/2026-12-28-levels-fake-recaptcha-design.md` (approved 2026-12-28)

## Global Constraints

- Mobile-first: portrait, tap targets ≥ 44px, `touch-action: manipulation`; no hover-only interactions.
- All user-facing copy lives in `src/game/copy.ts`; UI code never hardcodes strings.
- Dependencies unchanged: runtime `express`, `pg`; dev `vite`, `vitest`, `typescript`. Nothing else.
- No external assets/scripts/fonts — the fake widget must not load anything from Google; emoji + CSS only.
- The existing 40 tests stay green; preset params default to Normal so every pinned base value holds. Tests that pin values this feature intentionally changes update in the SAME commit (state.test call sites, Task 3).
- Leaderboard semantics unchanged: one row per (game, username), best score kept.
- Free tiers only; region Frankfurt; never modify or reference `bad-horror-club*`.
- Tone: playful gag, never mean.

## Review Focus

Failure modes this feature can introduce that single-task happy paths don't cover:

1. **Base pins survive the preset refactor** (defaults must equal Normal's pinned values) → every task runs the full suite; Tasks 1–2 add explicit "default is normal" assertions.
2. **Difficulty never gets lost** — rounds, REMATCH, PLAY AGAIN, and the leaderboard all use the run's difficulty → pinned in Task 3 tests; single `gameId` derivation in Task 5.
3. **The gate can't be double-triggered or skipped** (fast double-tap on the checkbox; START unreachable before the spinner ends) → Task 4 guard flag + hidden body; manual check.
4. **Per-preset chaos actually applies** (nightmare shakes under 8s, jitters from round 3; chill/normal unchanged) → pinned in Task 1 (`shouldShake`) and Task 2 (jitter/timeLimit); view wiring in Task 5.
5. **Submit and fetch use the same game id** (a mismatch orphans boards — `yourRank` always null) → Task 5 derives both from one helper; Task 6 does a live POST+GET round-trip with a new id.

## File Structure

```
src/game/difficulty.ts    (Task 1: Difficulty type, PRESETS, preset-aware timeLimitMs)
src/game/chaos.ts         (Task 1: preset-aware shouldShake)
src/game/puzzles.ts       (Task 2: difficulty-aware makePuzzle; jitter + difficulty fields)
src/game/state.ts         (Task 3: Run.difficulty; createRun signature)
src/game/copy.ts          (Task 4: widget/picker/badge copy; Task 5: board line via boardOf)
src/ui/screens.ts         (Task 4: welcome widget card; Task 5: leaderboard board line)
src/ui/puzzleView.ts      (Task 5: jitter/shake read from puzzle fields)
src/main.ts               (Task 5: difficulty wiring + per-difficulty game id)
src/styles.css            (Task 4: card/checkbox/spinner/picker/badge; Task 6: white game panel)
tests (modified, additions only): src/game/{difficulty,chaos,puzzles,state}.test.ts
```

---

### Task 1: Difficulty presets + preset-aware shake

**Files:**
- Modify: `src/game/difficulty.ts`, `src/game/chaos.ts`
- Test: `src/game/difficulty.test.ts`, `src/game/chaos.test.ts` (additions only; existing tests untouched)

**Interfaces:**
- Produces (Tasks 2–5 consume):
```ts
// difficulty.ts
export type Difficulty = "chill" | "normal" | "nightmare"
export interface Preset { timeScale: number; floorMs: number; shakeBelowMs: number; jitterFromRound: number }
export const PRESETS: Record<Difficulty, Preset>
export function timeLimitMs(round: number, difficulty?: Difficulty): number   // default "normal"; gridSize/gridTargets unchanged
// chaos.ts
export function shouldShake(remainingMs: number, difficulty?: Difficulty): boolean  // default "normal"; threshold = PRESETS[difficulty].shakeBelowMs
```

- [ ] **Step 1: Add the failing preset tests** to `difficulty.test.ts` (add `PRESETS` to the import) and `chaos.test.ts`:

```ts
// difficulty.test.ts
describe("difficulty presets", () => {
  it("chill stretches time 1.5x, floors at 9s", () => {
    expect(timeLimitMs(1, "chill")).toBe(30000)
    expect(timeLimitMs(4, "chill")).toBe(21000)
    expect(timeLimitMs(30, "chill")).toBe(9000)
  })
  it("nightmare shrinks time 0.6x, floors at 4s", () => {
    expect(timeLimitMs(1, "nightmare")).toBe(12000)
    expect(timeLimitMs(4, "nightmare")).toBe(8400)
    expect(timeLimitMs(8, "nightmare")).toBe(4000)
    expect(timeLimitMs(30, "nightmare")).toBe(4000)
  })
  it("default difficulty is normal", () => {
    expect(timeLimitMs(3, "normal")).toBe(timeLimitMs(3))
    expect(PRESETS.normal).toEqual({ timeScale: 1, floorMs: 6000, shakeBelowMs: 5000, jitterFromRound: 5 })
  })
  it("nightmare chaos thresholds: shake below 8s, jitter from round 3", () => {
    expect(PRESETS.nightmare.shakeBelowMs).toBe(8000)
    expect(PRESETS.nightmare.jitterFromRound).toBe(3)
  })
})
// chaos.test.ts
it("shouldShake respects the preset threshold", () => {
  expect(shouldShake(8000, "nightmare")).toBe(true)
  expect(shouldShake(8001, "nightmare")).toBe(false)
  expect(shouldShake(5000, "chill")).toBe(true)
  expect(shouldShake(5001, "chill")).toBe(false)
})
```

- [ ] **Step 2: Run to verify they fail** — `npx vitest run src/game/difficulty.test.ts src/game/chaos.test.ts` → FAIL (cannot resolve `PRESETS`; `shouldShake(8000, "nightmare")` returns false under the old fixed threshold). Existing tests in both files still pass.

- [ ] **Step 3: Implement** — `difficulty.ts`: the types/values above with `PRESETS = { chill: { timeScale: 1.5, floorMs: 9000, shakeBelowMs: 5000, jitterFromRound: 5 }, normal: { timeScale: 1, floorMs: 6000, shakeBelowMs: 5000, jitterFromRound: 5 }, nightmare: { timeScale: 0.6, floorMs: 4000, shakeBelowMs: 8000, jitterFromRound: 3 } }`; `timeLimitMs = Math.max(p.floorMs, (20000 - (round - 1) * 2000) * p.timeScale)`. `chaos.ts`: `shouldShake(remainingMs, difficulty = "normal")` compares against `PRESETS[difficulty].shakeBelowMs` (keep the `> 0` guard).

- [ ] **Step 4: Run to verify they pass** — `npx vitest run src/game/` → all PASS (old pins included).

- [ ] **Step 5: Commit**

```bash
git add src/game && git commit -m "task 1: difficulty presets + preset-aware shake" && git push
```

---

### Task 2: Difficulty-aware puzzle generators

**Files:**
- Modify: `src/game/puzzles.ts`
- Test: `src/game/puzzles.test.ts` (additions only; existing tests untouched)

**Interfaces:**
- Consumes: `Difficulty`, `PRESETS`, `timeLimitMs(round, difficulty?)` from Task 1.
- Produces (Tasks 3, 5 consume):
```ts
// puzzles.ts — Puzzle interface gains two required fields:
export interface Puzzle { ...; jitter: boolean; difficulty: Difficulty }
export function makePuzzle(round: number, rng?: () => number, difficulty?: Difficulty): Puzzle  // default "normal"
```

- [ ] **Step 1: Add the failing tests** to `puzzles.test.ts` (add `const half = () => 0.5` near the top; import `timeLimitMs` is already there):

```ts
it("timeLimitMs follows the difficulty preset", () => {
  for (const d of ["chill", "normal", "nightmare"] as const)
    for (let round = 1; round <= 8; round++)
      expect(makePuzzle(round, half, d).timeLimitMs).toBe(timeLimitMs(round, d))
})
it("jitter flag comes from the preset", () => {
  expect(makePuzzle(3, half, "nightmare").jitter).toBe(true)
  expect(makePuzzle(2, half, "nightmare").jitter).toBe(false)
  expect(makePuzzle(4, half).jitter).toBe(false)
  expect(makePuzzle(5, half).jitter).toBe(true)
  expect(makePuzzle(5, half, "chill").jitter).toBe(true)
})
it("puzzle carries its difficulty", () => {
  expect(makePuzzle(1, half, "nightmare").difficulty).toBe("nightmare")
  expect(makePuzzle(1, half).difficulty).toBe("normal")
})
```

- [ ] **Step 2: Run to verify they fail** — `npx vitest run src/game/puzzles.test.ts` → FAIL (third argument ignored: chill timeLimit wrong, `jitter`/`difficulty` undefined). Existing tests still pass.

- [ ] **Step 3: Implement** — `makePuzzle(round, rng = Math.random, difficulty: Difficulty = "normal")`; stamp `difficulty` on the returned puzzle; `timeLimitMs: timeLimitMs(round, difficulty)`; `jitter: round >= PRESETS[difficulty].jitterFromRound`; add both fields to the `Puzzle` interface (required, every kind).

- [ ] **Step 4: Run to verify they pass** — `npx vitest run src/game/` → all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game && git commit -m "task 2: difficulty-aware puzzle generators (jitter + difficulty on Puzzle)" && git push
```

---

### Task 3: Run carries the difficulty

**Files:**
- Modify: `src/game/state.ts`, `src/game/state.test.ts`
- Test: `src/game/state.test.ts`

**Interfaces:**
- Consumes: `makePuzzle(round, rng?, difficulty?)` from Task 2.
- Produces (Tasks 4, 5 consume):
```ts
// state.ts
export interface Run { username: string; round: number; score: number
  status: "active" | "ended"; puzzle: Puzzle | null; rng?: () => number; difficulty: Difficulty }
export function createRun(username: string, difficulty?: Difficulty, rng?: () => number): Run  // default "normal"
export function submitAnswer(run: Run, correct: boolean): { run: Run; correct: boolean }  // unchanged signature
```

- [ ] **Step 1: Add the failing tests** to `state.test.ts` (import `timeLimitMs` from `./difficulty`):

```ts
it("createRun stores the difficulty (default normal)", () => {
  expect(createRun("alice").difficulty).toBe("normal")
  expect(createRun("alice", "nightmare", half).difficulty).toBe("nightmare")
})
it("correct answer keeps difficulty and preset timing", () => {
  let run = createRun("alice", "chill", half)
  run = submitAnswer(run, true).run
  expect(run.difficulty).toBe("chill")
  expect(run.puzzle!.timeLimitMs).toBe(timeLimitMs(2, "chill"))
})
it("ended run keeps difficulty", () => {
  const run = createRun("alice", "nightmare", half)
  expect(submitAnswer(run, false).run.difficulty).toBe("nightmare")
})
```

- [ ] **Step 2: Run to verify they fail** — `npx vitest run src/game/state.test.ts` → the three new tests FAIL (second argument is currently the rng parameter; `difficulty` undefined). Existing tests still pass.

- [ ] **Step 3: Change the signature and update the existing call sites** — `createRun(username, difficulty: Difficulty = "normal", rng?)`; `Run` gains required `difficulty`; `puzzle: makePuzzle(1, rng, difficulty)`; `submitAnswer` correct branch uses `makePuzzle(round, run.rng, run.difficulty)` (the spread already carries `difficulty` on advance/end). Update the four existing `createRun("alice", half)` call sites in `state.test.ts` to `createRun("alice", "normal", half)` — same commit, per the constraints.

- [ ] **Step 4: Run to verify they pass** — `npx vitest run src/game/state.test.ts` → all PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/game && git commit -m "task 3: Run carries difficulty; createRun(username, difficulty?, rng?)" && git push
```

---

### Task 4: Welcome widget card (checkbox gate + difficulty picker)

**Files:**
- Modify: `src/game/copy.ts`, `src/ui/screens.ts`, `src/styles.css`
- Test: none (DOM wiring — exempt per the base plan's Task-6 precedent; all logic it uses is tested)

**Interfaces:**
- Consumes: `Difficulty` from Task 1.
- Produces (Task 5 consumes):
```ts
// screens.ts — welcomeScreen signature changes:
export function welcomeScreen(onStart: (username: string, difficulty: Difficulty) => void): HTMLElement
// copy.ts additions (exact strings):
//   notRobot: "I'm not a robot",
//   difficultyLabels: { chill: "CHILL", normal: "NORMAL", nightmare: "NIGHTMARE" },
//   difficultySublabels: { chill: "for the tired", normal: "as intended", nightmare: "for the competitive" },
//   badge: "Protected by CAPTCHA TRAP",
//   privacyTerms: "Privacy - Terms",
//   boardOf: (label: string) => `${label} board`,
```

- [ ] **Step 1: Add the copy** — append the six fields above to `COPY` in `src/game/copy.ts` (keep `as const`).

- [ ] **Step 2: Rewrite `welcomeScreen`** with this structure (classes pinned; internals are DOM wiring):
  - `div.screen > div.widget-card`, three sections:
    1. `div.widget-top` — checkbox row: label `COPY.notRobot` + `div.fake-checkbox` wrapped in a button with ≥44px tap area. On tap: if already gated, return (Review Focus #3); set a `gated` flag; add `.checking` to the checkbox (CSS spinner); after **1200ms** hide `.widget-top`, reveal `.widget-body`.
    2. `div.widget-body` (hidden until the gate completes) — username input (existing mirror rules + `COPY.usernameError`, unchanged), difficulty picker: three buttons labeled `COPY.difficultyLabels[d]` with `COPY.difficultySublabels[d]` beneath, `normal` selected by default, click selects (visual `.selected` state), then START button (`COPY.start`) → validate username → `onStart(username, selectedDifficulty)`.
    3. `div.widget-badge` — `COPY.badge` + tiny static `COPY.privacyTerms` (no links, no dead hrefs).

- [ ] **Step 3: Style the card** in `styles.css` — `.widget-card`: white `#fff` background, dark text (`#20202a`), radius 12px, soft shadow, max-width 340px, padding 20px (the dark party page stays behind it). `.fake-checkbox`: ~26px box, 2px `#b0b0b0` border, radius 3px; `.checking`: 20px spinner (border-rotate keyframes). `.difficulty-opt`: full-width buttons, min-height 44px, radius 8px, 2px `#d0d0d0` border; `.selected`: `#ffd166` border + faint gold tint. `.widget-badge`: tiny (~11px) grey `#888`, column layout. Keep global dark-theme rules untouched.

- [ ] **Step 4: Verify** — `npm test` → 40+ tests PASS; `npm run build` → succeeds; `npm run dev` + `curl -s http://localhost:5173/src/ui/screens.ts | head -c 80` → transforms without error.

- [ ] **Step 5: Commit**

```bash
git add src/game/copy.ts src/ui/screens.ts src/styles.css && git commit -m "task 4: welcome widget card — checkbox gate, spinner, difficulty picker, badge" && git push
```

---

### Task 5: Wire difficulty end-to-end (game ids, board line, view thresholds)

**Files:**
- Modify: `src/main.ts`, `src/ui/screens.ts`, `src/ui/puzzleView.ts`
- Test: none new (logic pinned by Tasks 1–3; this is wiring)

**Interfaces:**
- Consumes: `Run.difficulty`, `createRun(username, difficulty?)` (Task 3); `Puzzle.jitter`/`Puzzle.difficulty` (Task 2); `shouldShake(ms, difficulty)` (Task 1); `COPY.difficultyLabels`, `COPY.boardOf` (Task 4).
- Produces: `leaderboardScreen(board, username, difficulty, onRetry, onPlayAgain)` — main.ts is the only caller.

- [ ] **Step 1: `main.ts`** —
  - `import type { Difficulty } from "./game/difficulty"`; drop the `GAME_ID` import (it stays exported in `api.ts`; its test is untouched).
  - One derivation (Review Focus #5): `const gameId = (d: Difficulty) => \`captcha-trap-${d}\`` — used by BOTH `submitScore` in `endRun` and `fetchLeaderboard` in `showLeaderboard`.
  - `startRun(username: string, difficulty: Difficulty)` → `createRun(username, difficulty)`.
  - `welcomeScreen((username, difficulty) => startRun(username, difficulty))`.
  - `endRun`: rematch callback → `startRun(final.username, final.difficulty)`.
  - `showLeaderboard`: `fetchLeaderboard(gameId(run.difficulty), username)`; render `leaderboardScreen(board, username, run.difficulty, showLeaderboard, () => startRun(username, run.difficulty))`.

- [ ] **Step 2: `screens.ts`** — `leaderboardScreen` gains the `difficulty: Difficulty` parameter (second-to-last position per the signature above) and appends one line under the title: `COPY.boardOf(COPY.difficultyLabels[difficulty])`.

- [ ] **Step 3: `puzzleView.ts`** — jitter: replace `if (puzzle.round >= 5)` with `if (puzzle.jitter)`; shake: `shouldShake(countdown.remainingMs, puzzle.difficulty)`.

- [ ] **Step 4: Verify** — `npm test` → all PASS (40+); `npm run build` → succeeds (TS strict-ish template settings, no unused imports); dev-server transform check as in Task 4.

- [ ] **Step 5: Commit**

```bash
git add src/main.ts src/ui && git commit -m "task 5: wire difficulty — per-difficulty game ids, board line, view thresholds" && git push
```

---

### Task 6: White game panel + live verification

**Files:**
- Modify: `src/styles.css`
- Test: manual (human) + live curls

**Interfaces:**
- Consumes: everything from Tasks 1–5. No new exports.

- [ ] **Step 1: Panel chrome** — restyle `.puzzle` as a white widget panel like the welcome card: `#fff` background, dark text (`#20202a`), radius 12px, shadow, padding. Inside: timer track light grey; tiles light grey (`#f1f1f3`) with magenta `#ff5d8f` selected border; `.captcha-text` chars dark, skew/rotate accents magenta (gold `#ffd166` only where contrast doesn't carry text — high-contrast rule); the panel's VERIFY button reads as widget chrome (solid, ≥44px). Shot/leaderboard/welcome-body screens keep the dark theme.

- [ ] **Step 2: Verify build + tests** — `npm test` → all PASS; `npm run build` → succeeds.

- [ ] **Step 3: Push + confirm redeploy** — `git push` triggers both Render services; `curl -s -o /dev/null -w "%{http_code}" https://captcha-trap-web.onrender.com` → 200 (retry through rebuild); `curl -s https://captcha-trap-api.onrender.com/health` → `{"ok":true}`.

- [ ] **Step 4: Live game-id round-trip (Review Focus #5)** — POST `{"game":"captcha-trap-chill","username":"deploy-check","score":2}` → `{"ok":true,"bestScore":2}`; GET `?game=captcha-trap-chill&limit=5&username=deploy-check` → the row appears, `yourRank: 1`; then DELETE the `deploy-check` row via Neon MCP (`orange-mode-84832605`) and confirm `count = 0`.

- [ ] **Step 5: Manual checklist for the human** (phone, portrait) — checkbox gate: tap → spinner ~1.2s → body appears; double-tap on the checkbox does nothing; START blocked on bad username; picker defaults NORMAL; a Chill run's puzzles feel slower, Nightmare faster and shakier under 8s; REMATCH keeps the difficulty; leaderboard shows "CHILL board"-style line and the player's rank on that difficulty; panel text readable on the dark page. (Folds into the base plan's still-pending Task-10 phone playtest.)

---

## Post-plan notes

- **Known limitation (flagged, not built):** there is no in-game way to change difficulty without a page reload — REMATCH/PLAY AGAIN keep the run's difficulty by design. A "change difficulty" button on the shot screen is a one-line follow-up if wanted.
- The base plan's Task-10 phone playtest is still pending; its tuning rule (pinned tests update in the same commit) applies to preset values too.
- No backend, schema, or infra changes: the API's generic `(game, username)` keying absorbs the new ids as-is.