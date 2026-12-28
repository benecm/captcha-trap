import { describe, it, expect } from "vitest"
import { createRun, submitAnswer } from "./state"

const half = () => 0.5

describe("run state machine", () => {
  it("createRun starts round 1, score 0, active, with a puzzle", () => {
    const run = createRun("alice", half)
    expect(run).toMatchObject({ username: "alice", round: 1, score: 0, status: "active" })
    expect(run.puzzle).not.toBeNull()
    expect(run.puzzle!.round).toBe(1)
  })

  it("correct answer advances the round and score", () => {
    const run = createRun("alice", half)
    const res = submitAnswer(run, true)
    expect(res.correct).toBe(true)
    expect(res.run.round).toBe(2)
    expect(res.run.score).toBe(1)
    expect(res.run.status).toBe("active")
    expect(res.run.puzzle!.round).toBe(2)
  })

  it("wrong answer ends the run keeping the score", () => {
    let run = createRun("alice", half)
    run = submitAnswer(run, true).run
    run = submitAnswer(run, true).run // round 3, score 2
    const res = submitAnswer(run, false)
    expect(res.run.status).toBe("ended")
    expect(res.run.score).toBe(2)
    expect(res.run.round).toBe(3)
    expect(res.run.puzzle).toBe(run.puzzle)
  })

  it("ended run ignores further answers (double-tap guard)", () => {
    let run = createRun("alice", half)
    run = submitAnswer(run, false).run
    const res = submitAnswer(run, true)
    expect(res.run).toBe(run)
    expect(res.correct).toBe(false)
  })
})