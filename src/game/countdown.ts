export interface Countdown {
  remainingMs: number
  pause(): void; resume(): void; cancel(): void
}

export function createCountdown(
  durationMs: number,
  onExpire: () => void,
  now: () => number = () => Date.now(),
): Countdown {
  const startTs = now()
  let pausedMs = 0
  let pauseStart: number | null = null
  let expired = false

  const c: Countdown = {
    remainingMs: durationMs,
    pause() { if (!expired && pauseStart === null) pauseStart = now() },
    resume() { if (pauseStart !== null) { pausedMs += now() - pauseStart; pauseStart = null } },
    cancel() { clearInterval(handle) },
  }

  const handle = setInterval(() => {
    if (expired) return
    const effective = pauseStart !== null ? pauseStart : now()
    const remaining = Math.max(0, durationMs - (effective - startTs - pausedMs))
    c.remainingMs = remaining
    if (remaining === 0) {
      expired = true
      clearInterval(handle)
      onExpire()
    }
  }, 100)

  return c
}