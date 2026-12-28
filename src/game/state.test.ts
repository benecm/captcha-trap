import { describe, it, expect } from "vitest"
import { createRun, submitAnswer } from "./state"
import { timeLimitMs, WIN_ROUNDS } from "./difficulty"

const half = () => 0.5

describe("run state machine", () => {
  it("createRun starts round 1, score 0, active, with a puzzle", () => {
    const run = createRun("alice", "normal", half)
    expect(run).toMatchObject({ username: "alice", round: 1, score: 0, status: "active" })
    expect(run.puzzle).not.toBeNull()
    expect(run.puzzle!.round).toBe(1)
  })

  it("correct answer advances the round and score", () => {
    const run = createRun("alice", "normal", half)
    const res = submitAnswer(run, true)
    expect(res.correct).toBe(true)
    expect(res.run.round).toBe(2)
    expect(res.run.score).toBe(1)
    expect(res.run.status).toBe("active")
    expect(res.run.puzzle!.round).toBe(2)
  })

  it("wrong answer ends the run keeping the score", () => {
    let run = createRun("alice", "normal", half)
    run = submitAnswer(run, true).run
    run = submitAnswer(run, true).run // round 3, score 2
    const res = submitAnswer(run, false)
    expect(res.run.status).toBe("ended")
    expect(res.run.score).toBe(2)
    expect(res.run.round).toBe(3)
    expect(res.run.puzzle).toBe(run.puzzle)
  })

  it("ended run ignores further answers (double-tap guard)", () => {
    let run = createRun("alice", "normal", half)
    run = submitAnswer(run, false).run
    const res = submitAnswer(run, true)
    expect(res.run).toBe(run)
    expect(res.correct).toBe(false)
  })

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

  it("the no-shot goal is 8 solves", () => {
    expect(WIN_ROUNDS).toBe(8)
  })
  it("solving the goal-th puzzle wins the run instead of advancing", () => {
    let run = createRun("alice", "normal", half)
    for (let i = 1; i < WIN_ROUNDS; i++) run = submitAnswer(run, true).run
    expect(run.round).toBe(8)
    expect(run.status).toBe("active")
    const res = submitAnswer(run, true)
    expect(res.correct).toBe(true)
    expect(res.run.status).toBe("won")
    expect(res.run.score).toBe(8)
    expect(res.run.round).toBe(8)
  })
  it("won run ignores further answers", () => {
    let run = createRun("alice", "normal", half)
    for (let i = 0; i < WIN_ROUNDS; i++) run = submitAnswer(run, true).run
    expect(run.status).toBe("won")
    const res = submitAnswer(run, true)
    expect(res.run).toBe(run)
    expect(res.correct).toBe(false)
  })
  it("original gets the 8-solve win goal like normal (pin: state.ts is difficulty-agnostic)", () => {
    let run = createRun("alice", "original", half)
    for (let i = 0; i < WIN_ROUNDS; i++) run = submitAnswer(run, true).run
    expect(run.status).toBe("won")
    expect(run.score).toBe(WIN_ROUNDS)
    expect(run.difficulty).toBe("original")
  })
  it("endless never wins — it keeps advancing, the shot always ends it", () => {
    let run = createRun("alice", "endless", half)
    for (let i = 0; i < WIN_ROUNDS + 1; i++) run = submitAnswer(run, true).run
    expect(run.status).toBe("active")
    expect(run.round).toBe(WIN_ROUNDS + 2)
    expect(run.difficulty).toBe("endless")
  })
})