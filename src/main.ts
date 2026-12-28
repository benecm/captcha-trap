import "./styles.css"
import { createCountdown, type Countdown } from "./game/countdown"
import { createRun, submitAnswer, type Run } from "./game/state"
import { fetchLeaderboard, submitScore } from "./api"
import type { Difficulty } from "./game/difficulty"
import { renderPuzzle, type PuzzleView } from "./ui/puzzleView"
import { leaderboardScreen, shotScreen, welcomeScreen, winScreen } from "./ui/screens"
import { COPY } from "./game/copy"

const root = document.getElementById("root")!

// One derivation so submit and fetch can never drift onto different boards.
const gameId = (d: Difficulty) => `captcha-trap-${d}`

let run: Run | null = null
let countdown: Countdown | null = null
let view: PuzzleView | null = null

function show(el: HTMLElement) {
  root.replaceChildren(el)
}

function teardown() {
  countdown?.cancel()
  countdown = null
  view?.destroy()
  view = null
}

function startRun(username: string, difficulty: Difficulty) {
  run = createRun(username, difficulty)
  showRound()
}

function showMenu() {
  teardown()
  run = null
  show(welcomeScreen((username, difficulty) => startRun(username, difficulty)))
}

function exitToMenu() {
  if (window.confirm(COPY.exitConfirm)) showMenu()
}

function showRound() {
  teardown()
  const current = run!
  countdown = createCountdown(current.puzzle!.timeLimitMs, () => answer(false, true))
  view = renderPuzzle(current.puzzle!, countdown, answer, exitToMenu)
  show(view.el)
}

function answer(correct: boolean, timedOut = false) {
  const res = submitAnswer(run!, correct)
  run = res.run
  if (res.correct && run.status !== "won") showRound()
  else endRun(timedOut)
}

function endRun(timedOut: boolean) {
  teardown()
  const final = run!
  void submitScore(gameId(final.difficulty), final.username, final.score)
  const again = () => startRun(final.username, final.difficulty)
  show(final.status === "won"
    ? winScreen(final.score, again, showLeaderboard, showMenu)
    : shotScreen(final.score, timedOut, again, showLeaderboard, showMenu))
}

async function showLeaderboard() {
  teardown()
  const username = run?.username ?? ""
  const difficulty = run?.difficulty ?? "normal"
  const board = await fetchLeaderboard(gameId(difficulty), username)
  show(leaderboardScreen(board, username, difficulty, showLeaderboard, () => startRun(username, difficulty), showMenu))
}

document.addEventListener("visibilitychange", () => {
  if (!countdown) return
  if (document.hidden) countdown.pause()
  else countdown.resume()
})

showMenu()