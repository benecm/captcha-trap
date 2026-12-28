import { makePuzzle, type Puzzle } from "./puzzles"
import { WIN_ROUNDS, type Difficulty } from "./difficulty"

// rng is carried on Run (optional superset of the pinned interface) so
// submitAnswer can keep generating deterministic puzzles under the test rng.
export interface Run {
  username: string; round: number; score: number
  status: "active" | "ended" | "won"; puzzle: Puzzle | null
  rng?: () => number; difficulty: Difficulty
}

export function createRun(username: string, difficulty: Difficulty = "normal", rng?: () => number): Run {
  return { username, round: 1, score: 0, status: "active", puzzle: makePuzzle(1, rng, difficulty), rng, difficulty }
}

export function submitAnswer(run: Run, correct: boolean): { run: Run; correct: boolean } {
  if (run.status !== "active") return { run, correct: false }
  if (correct) {
    if (run.difficulty !== "endless" && run.round === WIN_ROUNDS) {
      return { run: { ...run, status: "won", score: run.round }, correct: true }
    }
    const round = run.round + 1
    return {
      run: { ...run, round, score: round - 1, puzzle: makePuzzle(round, run.rng, run.difficulty) },
      correct: true,
    }
  }
  return { run: { ...run, status: "ended" }, correct: false }
}