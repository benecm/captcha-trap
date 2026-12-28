import { COPY } from "../game/copy"
import type { Leaderboard } from "../api"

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

export function welcomeScreen(onStart: (username: string) => void): HTMLElement {
  const root = mk("div", "screen")
  const input = document.createElement("input")
  input.className = "username"
  input.placeholder = COPY.usernamePlaceholder
  input.autocomplete = "off"
  const error = mk("p", "error")
  const start = button(COPY.start, () => {
    const username = input.value.trim()
    if (username.length < 1 || username.length > 24 || !/^[A-Za-z0-9 _-]+$/.test(username)) {
      error.textContent = COPY.usernameError
      return
    }
    error.textContent = ""
    onStart(username)
  })
  root.append(mk("h1", "title", COPY.title), mk("p", "subtitle", COPY.subtitle), input, error, start)
  return root
}

export function shotScreen(score: number, onRematch: () => void, onLeaderboard: () => void): HTMLElement {
  const root = mk("div", "screen shot")
  const taunt = COPY.taunts[Math.floor(Math.random() * COPY.taunts.length)]
  root.append(
    mk("h1", "title", COPY.shotTitle),
    mk("p", "subtitle taunt", taunt),
    mk("p", "score", COPY.shotScore(score)),
    button(COPY.rematch, onRematch),
    button(COPY.leaderboardButton, onLeaderboard, "bigbtn ghost"),
  )
  return root
}

export function leaderboardScreen(
  board: Leaderboard | null,
  username: string,
  onRetry: () => void,
  onPlayAgain: () => void,
): HTMLElement {
  const root = mk("div", "screen board")
  root.append(mk("h1", "title", COPY.leaderboardTitle))
  if (!board) {
    root.append(
      mk("p", "subtitle", COPY.leaderboardUnavailable),
      button(COPY.retry, onRetry),
      button(COPY.playAgain, onPlayAgain, "bigbtn ghost"),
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
  )
  return root
}