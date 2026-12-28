import { COPY } from "../game/copy"
import type { Leaderboard } from "../api"
import { pickTaunt } from "../game/chaos"
import { WIN_ROUNDS, type Difficulty } from "../game/difficulty"
import { RECAPTCHA_SITE_KEY } from "../config"
import { ensureRecaptcha, renderRecaptcha } from "./recaptcha"

function mk(tag: string, className: string, text?: string): HTMLElement {
  const e = document.createElement(tag)
  e.className = className
  if (text !== undefined) e.textContent = text
  return e
}

function button(label: string, onClick: () => void, className = "bigbtn"): HTMLButtonElement {
  const b = mk("button", className, label) as HTMLButtonElement
  b.addEventListener("click", onClick)
  return b
}

export function welcomeScreen(onStart: (username: string, difficulty: Difficulty) => void): HTMLElement {
  const root = mk("div", "screen")
  const card = mk("div", "widget-card")

  // Gate: checkbox tap → ~1.2s spinner → username + difficulty body.
  const gated = { done: false }
  const checkbox = mk("div", "fake-checkbox")
  const checkRow = mk("button", "robot-check") as HTMLButtonElement
  checkRow.type = "button"
  checkRow.append(mk("span", "robot-label", COPY.notRobot), checkbox)
  const body = mk("div", "widget-body hidden")
  checkRow.addEventListener("click", () => {
    if (gated.done) return
    gated.done = true
    checkbox.classList.add("checking")
    setTimeout(() => {
      checkRow.remove()
      body.classList.remove("hidden")
    }, 1200)
  })

  const input = document.createElement("input")
  input.className = "username"
  input.placeholder = COPY.usernamePlaceholder
  input.autocomplete = "off"
  const error = mk("p", "error")

  // ORIGINAL mode: the real Google widget gates START (the fake tap above stays the card's entrance for everyone).
  // Widget status lives on its own line right under the widget — never on the top error line, which START overwrites.
  const slot = mk("div", "recaptcha-slot hidden")
  const realStatus = mk("p", "recaptcha-status hidden")
  const realGated = { done: false }
  let realRendered = false
  const showRealGate = () => {
    slot.classList.remove("hidden")
    realStatus.classList.remove("hidden")
    if (realRendered) return
    realRendered = true
    realStatus.textContent = COPY.recaptchaLoading
    ensureRecaptcha()
      .then(() => renderRecaptcha(slot, () => {
        realGated.done = true
        realStatus.textContent = COPY.recaptchaPassed
        realStatus.classList.add("ok")
      }))
      .catch(() => {
        realRendered = false // re-tapping ORIGINAL retries
        realStatus.classList.remove("ok")
        realStatus.textContent = COPY.recaptchaFailed
      })
  }

  const goal = mk("p", "goal", COPY.goalLine(WIN_ROUNDS))
  const picker = mk("div", "difficulty-picker")
  let selected: Difficulty = "normal"
  const options = new Map<Difficulty, HTMLButtonElement>()
  const modes: readonly Difficulty[] = RECAPTCHA_SITE_KEY
    ? ["chill", "normal", "nightmare", "endless", "original"]
    : ["chill", "normal", "nightmare", "endless"]
  for (const d of modes) {
    const opt = mk("button", "difficulty-opt" + (d === selected ? " selected" : "")) as HTMLButtonElement
    opt.type = "button"
    opt.append(mk("span", "lbl", COPY.difficultyLabels[d]), mk("span", "sub", COPY.difficultySublabels[d]))
    opt.addEventListener("click", () => {
      selected = d
      goal.textContent = d === "endless" ? COPY.endlessLine : COPY.goalLine(WIN_ROUNDS)
      if (d === "original") showRealGate()
      else {
        slot.classList.add("hidden")
        realStatus.classList.add("hidden")
      }
      for (const [key, el] of options) el.classList.toggle("selected", key === d)
    })
    options.set(d, opt)
    picker.append(opt)
  }

  const start = button(COPY.start, () => {
    const username = input.value.trim()
    if (username.length < 1 || username.length > 24 || !/^[A-Za-z0-9 _-]+$/.test(username)) {
      error.textContent = COPY.usernameError
      return
    }
    if (selected === "original" && !realGated.done) {
      realStatus.textContent = COPY.recaptchaRequired
      return
    }
    error.textContent = ""
    onStart(username, selected)
  })

  body.append(input, error, picker, slot, realStatus, start)
  const badge = mk("div", "widget-badge")
  badge.append(mk("span", "badge-text", COPY.badge), mk("span", "terms", COPY.privacyTerms))
  card.append(checkRow, body, badge)
  root.append(mk("h1", "title", COPY.title), mk("p", "subtitle", COPY.subtitle), card, goal)
  return root
}

export function shotScreen(score: number, timedOut: boolean, onRematch: () => void, onLeaderboard: () => void, onMenu: () => void): HTMLElement {
  const root = mk("div", "screen shot")
  const taunt = pickTaunt()
  root.append(
    mk("h1", "title", timedOut ? COPY.shotTitle : COPY.shotWrongTitle),
    mk("p", "subtitle taunt", taunt),
    mk("p", "score", COPY.shotScore(score)),
    button(COPY.rematch, onRematch),
    button(COPY.leaderboardButton, onLeaderboard, "bigbtn ghost"),
    button(COPY.menu, onMenu, "bigbtn ghost"),
  )
  return root
}

export function winScreen(score: number, onRematch: () => void, onLeaderboard: () => void, onMenu: () => void): HTMLElement {
  const root = mk("div", "screen win")
  root.append(
    mk("h1", "title", COPY.winTitle),
    mk("p", "subtitle winline", COPY.winLine),
    mk("p", "score", COPY.shotScore(score)),
    button(COPY.rematch, onRematch),
    button(COPY.leaderboardButton, onLeaderboard, "bigbtn ghost"),
    button(COPY.menu, onMenu, "bigbtn ghost"),
  )
  return root
}

export function leaderboardScreen(
  board: Leaderboard | null,
  username: string,
  difficulty: Difficulty,
  onRetry: () => void,
  onPlayAgain: () => void,
  onMenu: () => void,
): HTMLElement {
  const root = mk("div", "screen board")
  root.append(
    mk("h1", "title", COPY.leaderboardTitle),
    mk("p", "subtitle", COPY.boardOf(COPY.difficultyLabels[difficulty])),
  )
  if (!board) {
    root.append(
      mk("p", "subtitle", COPY.leaderboardUnavailable),
      button(COPY.retry, onRetry),
      button(COPY.playAgain, onPlayAgain, "bigbtn ghost"),
      button(COPY.menu, onMenu, "bigbtn ghost"),
    )
    return root
  }
  const list = mk("ol", "scores")
  for (const entry of board.top) {
    const row = mk("li", entry.username === username ? "row you" : "row")
    row.textContent = `#${entry.rank} ${entry.username} — ${entry.score}`
    list.append(row)
  }
  root.append(
    list,
    mk("p", "yourrank", board.yourRank !== null ? COPY.yourRank(board.yourRank) : COPY.notRanked),
    button(COPY.playAgain, onPlayAgain),
    button(COPY.menu, onMenu, "bigbtn ghost"),
  )
  return root
}