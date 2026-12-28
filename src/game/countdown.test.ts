import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { createCountdown } from "./countdown"

describe("createCountdown", () => {
  let t = 0
  const now = () => t

  beforeEach(() => { vi.useFakeTimers(); t = 0 })
  afterEach(() => { vi.useRealTimers() })

  it("ticks down and fires onExpire once", () => {
    let fires = 0
    const c = createCountdown(1000, () => { fires++ }, now)
    t += 500; vi.advanceTimersByTime(500)
    expect(c.remainingMs).toBe(500)
    t += 500; vi.advanceTimersByTime(500)
    expect(fires).toBe(1)
    expect(c.remainingMs).toBe(0)
    t += 500; vi.advanceTimersByTime(500)
    expect(fires).toBe(1)
  })

  it("pause freezes time, resume continues", () => {
    let fires = 0
    const c = createCountdown(1000, () => { fires++ }, now)
    t += 500; vi.advanceTimersByTime(500)
    expect(c.remainingMs).toBe(500)
    c.pause()
    t += 5000; vi.advanceTimersByTime(5000)
    expect(c.remainingMs).toBe(500)
    expect(fires).toBe(0)
    c.resume()
    t += 500; vi.advanceTimersByTime(500)
    expect(fires).toBe(1)
    expect(c.remainingMs).toBe(0)
  })

  it("cancel stops everything", () => {
    let fires = 0
    const c = createCountdown(1000, () => { fires++ }, now)
    c.cancel()
    t += 5000; vi.advanceTimersByTime(5000)
    expect(fires).toBe(0)
  })
})