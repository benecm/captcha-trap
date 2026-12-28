import { makePuzzle, type Puzzle } from "./puzzles"

// rng is carried on Run (optional superset of the pinned interface) so
// submitAnswer can keep generating deterministic puzzles under the test rng.
export interface Run {
  username: string; round: number; score: number
  status: "active" | "ended"; puzzle: Puzzle | null
  rng?: () => number
}

export function createRun(username: string, rng?: () => number): Run {
  return { username, round: 1, score: 0, status: "active", puzzle: makePuzzle(1, rng), rng }
}

export function submitAnswer(run: Run, correct: boolean): { run: Run; correct: boolean } {
  if (run.status === "ended") return { run, correct: false }
  if (correct) {
    const round = run.round + 1
    return {
      run: { ...run, round, score: round - 1, puzzle: makePuzzle(round, run.rng) },
      correct: true,
    }
  }
  return { run: { ...run, status: "ended" }, correct: false }
}