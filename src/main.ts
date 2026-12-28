import "./styles.css"
import { createCountdown, type Countdown } from "./game/countdown"
import { createRun, submitAnswer, type Run } from "./game/state"
import { fetchLeaderboard, GAME_ID, submitScore } from "./api"
import { renderPuzzle, type PuzzleView } from "./ui/puzzleView"
import { leaderboardScreen, shotScreen, welcomeScreen } from "./ui/screens"

const root = document.getElementById("root")!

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

function startRun(username: string) {
  run = createRun(username)
  showRound()
}

function showRound() {
  teardown()
  const current = run!
  countdown = createCountdown(current.puzzle!.timeLimitMs, () => answer(false))
  view = renderPuzzle(current.puzzle!, countdown, answer)
  show(view.el)
}

function answer(correct: boolean) {
  const res = submitAnswer(run!, correct)
  run = res.run
  if (res.correct) showRound()
  else endRun()
}

function endRun() {
  teardown()
  const final = run!
  void submitScore(GAME_ID, final.username, final.score)
  show(shotScreen(final.score, () => startRun(final.username), showLeaderboard))
}

async function showLeaderboard() {
  teardown()
  const username = run?.username ?? ""
  const board = await fetchLeaderboard(GAME_ID, username)
  show(leaderboardScreen(board, username, showLeaderboard, () => startRun(username)))
}

document.addEventListener("visibilitychange", () => {
  if (!countdown) return
  if (document.hidden) countdown.pause()
  else countdown.resume()
})

show(welcomeScreen(startRun))