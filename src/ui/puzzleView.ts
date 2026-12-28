import { COPY } from "../game/copy"
import { shouldShake } from "../game/chaos"
import { WIN_ROUNDS } from "../game/difficulty"
import { textAnswerMatches } from "../game/verdict"
import type { Countdown } from "../game/countdown"
import type { Puzzle } from "../game/puzzles"
import { ensureRecaptcha, renderRecaptcha } from "./recaptcha"

export interface PuzzleView {
  el: HTMLElement
  destroy(): void
}

function mk(tag: string, className: string, text?: string): HTMLElement {
  const e = document.createElement(tag)
  e.className = className
  if (text !== undefined) e.textContent = text
  return e
}

export function renderPuzzle(puzzle: Puzzle, countdown: Countdown, onSubmit: (correct: boolean) => void, onExit: () => void): PuzzleView {
  const root = mk("div", "puzzle")

  // Top row: progress chip left (endless has no goal — no chip), EXIT right.
  const topRow = mk("div", "panel-top")
  if (puzzle.difficulty !== "endless") {
    topRow.append(mk("p", "progress", COPY.progress(puzzle.round - 1, WIN_ROUNDS)))
  }
  const exit = mk("button", "exitbtn", COPY.exit) as HTMLButtonElement
  exit.type = "button"
  exit.addEventListener("click", onExit)
  topRow.append(exit)

  const bar = mk("div", "timerbar")
  const fill = mk("div", "timerfill")
  bar.append(fill)
  const prompt = mk("p", "prompt")
  prompt.textContent = puzzle.prompt
  root.append(topRow, bar, prompt)

  const tick = setInterval(() => {
    fill.style.width = `${(countdown.remainingMs / puzzle.timeLimitMs) * 100}%`
    root.classList.toggle("shake", shouldShake(countdown.remainingMs, puzzle.difficulty))
  }, 100)

  let locked = false
  let settled = false
  const submit = (correct: boolean) => {
    if (locked) return
    onSubmit(correct)
  }

  // Chaos effects (makePuzzle assigns at most one per round). The timings are the tuning knobs.
  const chaosTimers: number[] = []
  if (puzzle.chaos === "blur") root.classList.add("chaos-blur")
  if (puzzle.chaos === "blind") {
    chaosTimers.push(setTimeout(() => root.classList.add("chaos-blind"), 1200))
    chaosTimers.push(setTimeout(() => root.classList.remove("chaos-blind"), 2700))
  }
  if (puzzle.chaos === "blackout") {
    chaosTimers.push(setTimeout(() => root.classList.add("chaos-blackout"), 1500))
    chaosTimers.push(setTimeout(() => root.classList.remove("chaos-blackout"), 4000))
  }
  if (puzzle.difficulty === "normal" || puzzle.difficulty === "nightmare") root.classList.add("hard-jitter")

  if (puzzle.kind === "text") {
    const display = mk("div", "captcha-text")
    for (const ch of puzzle.text!) display.append(mk("span", "", ch))
    const input = document.createElement("input")
    input.className = "textinput"
    input.autocapitalize = "characters"
    input.autocomplete = "off"
    input.spellcheck = false
    const verify = mk("button", "bigbtn", COPY.verify) as HTMLButtonElement
    verify.addEventListener("click", () => {
      verify.disabled = true
      submit(textAnswerMatches(input.value, puzzle.text!))
    })
    root.append(display, input, verify)
  } else if (puzzle.kind === "recaptcha") {
    // Fresh widget per round: the old iframe is gone with the old view, so no reset() needed.
    const slot = mk("div", "recaptcha-slot")
    const status = mk("p", "recaptcha-status", COPY.recaptchaLoading)
    root.append(slot, status)
    ensureRecaptcha()
      .then(() => {
        if (settled) return
        renderRecaptcha(slot, () => {
          if (settled) return
          settled = true
          submit(true)
        })
        status.textContent = ""
      })
      .catch(() => {
        if (!settled) status.textContent = COPY.recaptchaFailed
      })
  } else {
    const grid = mk("div", "grid")
    grid.style.setProperty("--size", String(puzzle.size))
    const selected = new Set<number>()
    puzzle.tiles!.forEach((tile, i) => {
      const tileBtn = mk("button", "tile", tile) as HTMLButtonElement
      if (puzzle.jitter) tileBtn.classList.add("jitter")
      tileBtn.addEventListener("click", () => {
        if (locked) return
        if (puzzle.kind === "odd") {
          submit(puzzle.tiles!.filter((t) => t === tile).length === 1)
          return
        }
        if (selected.has(i)) selected.delete(i)
        else selected.add(i)
        tileBtn.classList.toggle("selected", selected.has(i))
      })
      grid.append(tileBtn)
    })
    root.append(grid)
    if (puzzle.chaos === "shuffle") {
      // Swap two random unselected tiles every 2.5s. Selection state lives on the buttons
      // (classList + closure index), so moving them in the DOM is safe.
      chaosTimers.push(setInterval(() => {
        const free = [...grid.children].filter((c) => !c.classList.contains("selected")) as HTMLElement[]
        if (free.length < 2) return
        const a = free[Math.floor(Math.random() * free.length)]
        const b = free[Math.floor(Math.random() * free.length)]
        if (a === b) return
        const marker = document.createElement("span")
        grid.insertBefore(marker, a)
        grid.insertBefore(a, b)
        grid.insertBefore(b, marker)
        marker.remove()
      }, 2500))
    }
    if (puzzle.kind === "grid") {
      const verify = mk("button", "bigbtn", COPY.verify) as HTMLButtonElement
      verify.addEventListener("click", () => {
        verify.disabled = true
        submit(
          selected.size === puzzle.targets &&
            [...selected].every((i) => puzzle.tiles![i] === puzzle.emoji),
        )
      })
      root.append(verify)
    }
  }

  return {
    el: root,
    // settled: a late Google callback (or script load) must never submit into the next round
    destroy: () => {
      settled = true
      clearInterval(tick)
      for (const id of chaosTimers) { clearTimeout(id); clearInterval(id) }
    },
  }
}