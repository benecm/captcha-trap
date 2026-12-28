import { COPY } from "./copy"
import { gridSize, gridTargets, timeLimitMs, PRESETS, type Difficulty } from "./difficulty"

export type PuzzleKind = "grid" | "text" | "odd" | "recaptcha"
export type ChaosEffect = "blind" | "blur" | "blackout" | "shuffle"
export interface Puzzle {
  round: number; timeLimitMs: number; prompt: string; kind: PuzzleKind
  tiles?: string[]; size?: number; targets?: number; text?: string; emoji?: string
  jitter: boolean; difficulty: Difficulty; chaos?: ChaosEffect
}

const CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const KINDS = ["grid", "text", "odd"] as const
const EFFECTS: readonly ChaosEffect[] = ["blind", "blur", "blackout", "shuffle"]

const pick = <T>(arr: readonly T[], rng: () => number): T =>
  arr[Math.floor(rng() * arr.length)]

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function makePuzzle(round: number, rng: () => number = Math.random, difficulty: Difficulty = "normal"): Puzzle {
  const preset = PRESETS[difficulty]
  // One random chaos effect per affected round; presets without chaosFromRound never roll.
  let chaos: ChaosEffect | undefined
  if (preset.chaosFromRound !== undefined && round >= preset.chaosFromRound && rng() < (preset.chaosChance ?? 0)) {
    chaos = pick(EFFECTS, rng)
  }
  const base = {
    round,
    timeLimitMs: timeLimitMs(round, difficulty),
    jitter: round >= preset.jitterFromRound,
    difficulty,
    chaos,
  }

  // ORIGINAL has no fake puzzles — every round is a real Google widget.
  if (difficulty === "original") return { ...base, kind: "recaptcha", prompt: COPY.prompts.recaptcha }

  let kind: PuzzleKind
  if (round <= 2) kind = "grid"
  else if (round <= 4) kind = rng() < 0.5 ? "grid" : "odd"
  else kind = pick(KINDS, rng)

  if (kind === "grid") {
    const size = gridSize(round)
    const targets = gridTargets(round)
    const emoji = pick(COPY.emojiDeck, rng)
    const fillers = COPY.emojiDeck.filter((e) => e !== emoji)
    const tiles: string[] = [
      ...Array.from({ length: size * size - targets }, () => pick(fillers, rng)),
      ...Array.from({ length: targets }, () => emoji),
    ]
    shuffle(tiles, rng)
    return { ...base, kind, prompt: COPY.prompts.grid(emoji), tiles, size, targets, emoji }
  }

  if (kind === "odd") {
    const size = gridSize(round)
    const oddIdx = Math.floor(rng() * COPY.emojiDeck.length)
    // offset in 1..len-1 guarantees a different filler, even for constant rng
    const fillerIdx = (oddIdx + 1 + Math.floor(rng() * (COPY.emojiDeck.length - 1))) % COPY.emojiDeck.length
    const tiles: string[] = [
      ...Array.from({ length: size * size - 1 }, () => COPY.emojiDeck[fillerIdx]),
      COPY.emojiDeck[oddIdx],
    ]
    shuffle(tiles, rng)
    return { ...base, kind, prompt: COPY.prompts.odd, tiles, size }
  }

  const len = Math.min(round - 1, 6)
  let text = ""
  for (let i = 0; i < len; i++) text += CHARS[Math.floor(rng() * CHARS.length)]
  return { ...base, kind, prompt: COPY.prompts.text, text }
}