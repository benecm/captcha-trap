# Captcha Trap — Design Doc

**Date:** 2026-12-28
**Status:** Design approved 2026-12-28 (leaderboard: Option A — best score per username). Implementation plan next.
**One-liner:** A gag New Year's Eve drinking game. Players solve absurd reCAPTCHA-parody puzzles against a countdown; miss the timer and they take a shot. Username entry + a shared leaderboard. Phone-first.

---

## Intent & why

This is a **gag** for one specific friend who struggles with reCAPTCHA solving. It's light — "just for funsies," not mean-spirited. The joke is watching someone flail at a captcha while a timer mocks them, and drinking a shot when they lose. Other contestants may want to try it too, so there's a **username entry** and a **shared leaderboard** so friends can compare scores. It's for **New Year's Eve**, played on **phones**.

The fun is in the **absurdity** of the captcha (deadpan, ridiculous prompts you have to take seriously while half-drunk) plus the **pressure** of the clock. It should feel like a real reCAPTCHA gone wrong.

## Goals

- A **phone-first** web game that feels great on a phone (portrait, big tap targets, fast).
- **Absurd reCAPTCHA-parody puzzles** with a countdown per puzzle.
- **Fail the timer → "Take a shot!"** moment.
- **Escalating difficulty + chaos** (screen shake, fake buttons, taunts, moving targets).
- **Username entry + shared leaderboard** across players/devices.
- **Standalone**: fully isolated from the existing `bad-horror-club` project.
- Built and ready **before New Year's Eve**.

## Non-goals

- **Not** a real Google reCAPTCHA (it's a parody; the real widget can't be cloned or controlled).
- **Not** integrated with `bad-horror-club` (separate repo, services, and database).
- **Not** mean-spirited — playful, not brutal.
- **No** user accounts / auth / passwords — just a typed username.
- **No** analytics, persistence of personal data, or moderation tooling.

## Anti-goals (would make it a failure even if it "works")

- A **cold start / slow load** that kills the moment when someone opens it on the night.
- Puzzles that aren't **funny or absurd** (generic forms = misses the point).
- A leaderboard that **doesn't actually work across phones**.
- A **desktop-only** layout.

## Constraints

- **Render** hosting, static/free-friendly: the game must be a **static site** (served from CDN, no spin-down). A free *web service* would sleep and take ~30s to wake — unacceptable for the game itself.
- **Neon** free tier for the leaderboard store (tiny data, occasional queries).
- **Phone-first** UX.
- **Isolated** from `bad-horror-club` — shares only the account (Render workspace + Neon org), never code, services, or data.
- **Time-boxed**: ready for Dec 31.

---

## Approach

**Chosen: static-site game + a tiny generic leaderboard API backed by Neon Postgres, fully standalone.**

- The **game** is a static site (pure client-side). Loads instantly, no cold start, works great on phones.
- The **leaderboard** needs shared storage across phones, so a small backend API stores `username → score` and returns the top list. That API is hit only when submitting a score or viewing the board — **never mid-puzzle** — so its latency never touches the fun.
- The **store** is a **Neon Postgres** table. It's a *general* database (reusable for future games), and the API is made **generic** (keyed by game name) so the same backend can serve other games later.

### Approaches considered

| Approach | What it is | Trade-off | Verdict |
|---|---|---|---|
| **A. Static site + tiny API + Neon** | Game on CDN; small API → Neon table | One extra small backend, but never on the critical path | **Chosen** — snappy game + reusable general store |
| B. Single Render web service | One service serves game + API | Free instance spins down → ~30s cold start when someone opens the game on the night; needs an always-on (paid) instance | Rejected — cold start kills the moment |
| C. Static site + third-party leaderboard | Hosted KV/vendor | Another account/vendor, less "all ours" | Rejected — unnecessary external dependency |

**Why A wins:** it keeps the part people actually interact with (the game) instant and CDN-served, while confining the only backend need (the leaderboard) to a tiny, off-the-critical-path API. Using Neon as the store makes it a reusable general database rather than a one-game toy.

---

## Design

### Game loop

1. **Welcome / username entry** — player types a username (the only "account").
2. **Rounds** — a series of puzzles, each with a **countdown timer**.
3. **Difficulty ramps** with each solve: more items, shorter timers, more chaos.
4. **Solve in time** → next puzzle. **Miss the timer** → a **"Take a shot! 🍺"** celebration screen, and the run ends.
5. **Score = puzzles solved** in the run. On run end, the score is submitted to the leaderboard with the username.
6. **Leaderboard** shows top scores; the player can see where they landed.

*Design note:* "puzzles solved" keeps the board a fair "best player" list. The gag friend will naturally sit near the bottom — that's the joke, and it stays playful rather than mean. (Alternative considered: "shots taken — lowest wins," rejected as meaner.) Run ends on first failure so scores are directly comparable.

### Puzzles (reCAPTCHA parody)

Puzzle types, all in the spirit of reCAPTCHA but absurd and controllable:

- **"Select all squares containing [X]"** — a grid of tiles; tap every matching one, then verify. The classic.
- **"Type the characters"** — warped, distorted text to type in (captcha-style noise).
- **"Click the [biggest / odd one out]"** — pick a target among distractors.
- **Absurd prompt text** — deadpan reCAPTCHA-style instructions that get increasingly ridiculous as difficulty rises.

**Asset decision (mine):** puzzles are built from **emoji grids + CSS/SVG-distorted text — no external image files.** This keeps the build dependency-free, instantly loads on phones, and is funnier/more controllable than sourcing photos. (Emoji are colorful, universally rendered, and tap-friendly.)

### Difficulty & chaos

Escalating, layered on as rounds progress (the "fun solutions" requested):

- **Screen shake** (CSS transform) on timers getting low / on wrong taps.
- **Fake / decoy buttons** and wobbling targets.
- **Moving targets** at higher difficulty.
- **Taunting messages** ("Are you sure you're human?", "Even a captcha is faster than you.").
- **Timer pressure** — less time, more items, more distractors.

*Left to the builder:* the exact set and tuning; add more if it's fun. Keep it playful, not frustrating-to-the-point-of-annoying.

### Leaderboard

- **Username entry** at the start (no auth).
- **One row per (game, username), keeping the best score** (approved decision — Option A):
  - `POST /scores` — `{ game, username, score }` — upserts; only replaces the stored score if the new one is higher.
  - `GET /scores?game=<name>&limit=<n>` — top N usernames ranked by best score.
- **Neon Postgres table**:
  `scores ( id, game text, username text, score int, created_at timestamptz, updated_at timestamptz, UNIQUE (game, username) )`
- Display top N with the player's own rank (rank among usernames, not runs).
- *Considered and deferred: a lighthearted "shots taken" counter beside each name — not part of the approved design; easy to add later.*

### Mobile-first UI

- **Portrait** layout, designed for a phone held in one hand (probably while drinking).
- **Big tap targets** — grid tiles large enough for a finger; no hover-dependent interactions.
- **Fast** — static site, minimal JS, no heavy assets.
- Readable type sizes, high contrast (party lighting / half-drunk eyes).

### Theme

New Year's Eve party vibe, gag tone. Festive but not cluttered. The "Take a shot!" screen is the payoff moment — make it celebratory and funny. Taunts and prompts carry the humor.

---

## Tech decisions (my calls — correct me on any)

- **Frontend:** Vite + vanilla TypeScript. Lightweight, fast build, trivial static deploy, no heavy framework needed for this. *(Adjustable if you'd prefer React.)*
- **Puzzles:** emoji grids + distorted text (no image assets) — see above.
- **Leaderboard backend:** a small Node API backed by Neon Postgres.
  - **Placement — to finalize at implementation:** prefer **Neon Functions** (co-located with the data, no spinning service) *if the free plan supports it*; otherwise a small **Render web service** (proven; cold start is acceptable since the API is never on the gameplay critical path). I'll confirm which before building.
- **Score semantics:** puzzles solved; leaderboard ranks by it.

---

## Setup & infrastructure — everything that needs to happen

> This is the full "what I need to do" list. **None of it runs until you approve this doc.**

1. **Create a public GitHub repo** (you've authorized this). Suggested name: `captcha-trap`. This repo becomes the game's home; this design doc gets committed into it.
2. **Scaffold the game** (Vite + vanilla TS) in the repo.
3. **Build the frontend:**
   - Username entry screen.
   - Puzzle engine (grid-select, distorted-text, click-target types).
   - Countdown timer + difficulty ramp.
   - Chaos effects (screen shake, fake buttons, taunts).
   - "Take a shot!" fail screen.
   - Leaderboard screen (top N + your rank).
   - Mobile-first styling + New Year's Eve theme.
4. **Set up the Neon store:** create a dedicated small Neon **project** (or database) for the leaderboard — isolated from `bad-horror-club`. Add the `scores` table.
5. **Build + deploy the leaderboard API** (placement per the decision above), wired to the Neon table, with basic input validation.
6. **Set up the Render static site** for the game (new service, own URL — nothing shared with `bad-horror-club-web`). Point it at the repo, build command, and publish path.
7. **(If needed) Set up the Render web service** for the API, if placement lands on Render rather than Neon Functions.
8. **Deploy & test on a real phone** (the actual target device): load speed, tap targets, timer feel, leaderboard round-trip.
9. **Polish for NYE:** theme, taunts, shot-screen payoff. Final play-test.

---

## Isolation from bad-horror-club

- **Separate** GitHub repo, **separate** Render static site (own URL), **separate** Neon project/database.
- The only shared thing is the **account** (Render workspace + Neon org) — that's just where things live.
- The game never calls `bad-horror-club`'s API or database, and vice versa. Deleting or changing one cannot affect the other.

---

## Left to the builder

- Exact puzzle content, prompt text, and taunt copy (the humor).
- Tuning of difficulty ramp and chaos effects.
- Final backend placement (Neon Functions vs Render web service) after confirming free-tier support.
- Emoji set / visual styling details.
- Any small UX refinements that emerge from testing on a real phone.

---

*Resolved: the builder review's one open question (best score per username vs one row per run) was decided — **Option A, best score per username** — and the design was approved 2026-12-28. Everything else the review flagged was resolvable by the builder and is settled above.*