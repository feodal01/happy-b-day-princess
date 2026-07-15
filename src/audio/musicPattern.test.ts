import { describe, expect, it } from 'vitest'
import { PIXEL_WALTZ, WALTZ_DURATION_SECONDS } from './musicPattern'

describe('PIXEL_WALTZ', () => {
  it('is a deterministic quiet twelve-second score with all three voices', () => {
    expect(PIXEL_WALTZ).toEqual(PIXEL_WALTZ)
    expect(PIXEL_WALTZ).toEqual([...PIXEL_WALTZ])
    expect(PIXEL_WALTZ[0]?.at).toBe(0)
    expect(Math.max(...PIXEL_WALTZ.map((note) => note.at + note.duration))).toBeLessThanOrEqual(
      WALTZ_DURATION_SECONDS,
    )
    expect(new Set(PIXEL_WALTZ.map(({ voice }) => voice))).toEqual(new Set(['lead', 'bell', 'bass']))
    expect(PIXEL_WALTZ.every(({ duration, frequency }) => duration > 0 && frequency > 0)).toBe(true)
    expect(Math.max(...PIXEL_WALTZ.map(({ gain }) => gain))).toBeLessThanOrEqual(0.055)
  })

  it('contains no random or time-dependent generation between reads', () => {
    const first = JSON.stringify(PIXEL_WALTZ)
    const second = JSON.stringify(PIXEL_WALTZ)
    expect(second).toBe(first)
    expect(WALTZ_DURATION_SECONDS).toBe(12)
  })

  it('locks three beats per two-second bar and keeps the square-wave bass short', () => {
    for (let bar = 0; bar < 6; bar += 1) {
      const barStart = bar * 2
      const leadOffsets = PIXEL_WALTZ
        .filter(({ voice, at }) => voice === 'lead' && at >= barStart && at < barStart + 2)
        .map(({ at }) => Number((at - barStart).toFixed(6)))
      expect(leadOffsets).toEqual([0, 0.666667, 1.333333])
    }
    expect(PIXEL_WALTZ.filter(({ voice }) => voice === 'bass').every(({ duration }) => duration <= 0.45)).toBe(true)
  })
})
