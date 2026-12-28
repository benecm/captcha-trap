# Captcha Trap — Levels + Convincing-Fake reCAPTCHA — Design Doc

**Date:** 2026-12-28
**Status:** Draft for approval (follow-up to the approved base design `2026-12-28-captcha-trap-design.md`)
**One-liner:** Player-picked difficulty presets (Chill / Normal / Nightmare) with a per-difficulty leaderboard, wrapped in a fake reCAPTCHA widget so convincing it reads as real at a glance — the parody stays fully in control.

---

## Intent & why

The base game shipped and plays okay, but one run's curve is the only experience. The user wants **different levels** — settled in conversation as **difficulty presets chosen at the start** — and asked about **real reCAPTCHA**; settled as a **convincing fake widget** (real Google reCAPTCHA stays a non-goal: uncontrollable, external dependency, cookie/GDPR overhead, and the joke is the parody).

## Goals

- Difficulty presets picked on the welcome screen: **Chill / Normal / Nightmare** (default Normal).
- The welcome flow mimics the real reCAPTCHA ritual: **"I'm not a robot" checkbox → spinner (~1.2s) → username + difficulty + START**. The fake verification delay is the gag.
- A **white reCAPTCHA-v2-style widget card** on the dark party page (welcome), extended to the in-game puzzle panel; shot/leaderboard screens stay dark theme.
- **One leaderboard board per difficulty** via game ids `captcha-trap-chill` / `captcha-trap-normal` / `captcha-trap-nightmare`.
- Presets change: time limit curve (Chill 1.5×, floor 9s · Normal = today's curve · Nightmare 0.6×, floor 4s), shake threshold (Nightmare: under 8s), jitter start (Nightmare: round 3). Everything else (grid growth, puzzle mix) unchanged.

## Non-goals

- No real Google reCAPTCHA (script, site key, widget) — unchanged from the base spec.
- No backend or schema changes: the API is already keyed by `(game, username)`; per-difficulty boards are just different game ids.
- No mid-run difficulty switching; no anti-bot work.

## Anti-goals

- The fake must not stop being funny: widget chrome sells "real captcha", the content stays absurd.
- No external assets/scripts/fonts (base constraint) — the widget is CSS + emoji only.
- Difficulty presets must not make Chill/Normal feel unfair-fast or Nightmare feel like a coin flip.

## Constraints (inherited)

Mobile-first portrait, ≥44px tap targets, `touch-action: manipulation`; all copy in `src/game/copy.ts`; dependencies unchanged (`express`, `pg`; dev `vite`, `vitest`, `typescript`); existing 40 tests stay green (preset params default to Normal so pinned values hold); free tiers; Frankfurt; `bad-horror-club*` untouched.

## Approaches (considered, decided in conversation)

1. **Widget look:** (a) white widget card on dark page ← **chosen** (most convincing; card hosts the gold/magenta accents) vs (b) dark-only chrome additions (less convincing).
2. **Leaderboards:** (a) board per difficulty via game ids ← **chosen** (zero backend change; equal-footing comparison) vs (b) one board + difficulty column (schema/API/UI changes; mixes incomparable scores).
3. **Checkbox gate:** spinner delay before the game ← **chosen** (the recognized ritual; ~1.5s cost) vs decoration-only (weaker gag).

## How it gets made (decided)

- `difficulty.ts`: a `Difficulty` type + preset table; `timeLimitMs`/chaos helpers take the preset with **Normal as default** so existing pinned tests pass untouched.
- `state.ts`: `createRun(username, difficulty?, rng?)`; `Run` carries the difficulty; REMATCH/PLAY AGAIN reuse it.
- `main.ts` + `api.ts` call sites: pass `captcha-trap-<difficulty>` as the game id; `api.ts` functions already take `game` — unchanged.
- `screens.ts`: welcome becomes the widget card (checkbox → spinner → username + difficulty picker + START); badge footer "Protected by CAPTCHA TRAP" with tiny static "Privacy - Terms" (no dead links).
- `puzzleView.ts` + `styles.css`: puzzle sits in a white widget-style panel with a timer bar; checkbox/spinner/badge/difficulty styles; copy additions land in `copy.ts` (exact wording is builder's call within the playful-not-mean tone).

## Left to the builder

- Exact preset numbers beyond the stated scales/floors/thresholds (playtest may retune, same rule as the base plan: pinned tests update in the same commit).
- Widget CSS details (checkbox look, spinner animation, panel frame, how much white vs dark).
- New copy wording (checkbox label, difficulty labels/sublabels, badge, privacy-terms line).
- Whether the leaderboard screen shows which difficulty board it is (suggested: yes, small line).
- Test additions for preset behavior (difficulty + state); DOM wiring stays exempt per the base plan's Task-6 precedent.

---

*Approval gate: nothing gets built until this doc is approved; then superpowers:writing-plans.*