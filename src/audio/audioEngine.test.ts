import { describe, expect, it, vi } from 'vitest'
import { createAudioEngine, type AudioContextLike } from './audioEngine'

interface ScheduledOscillator {
  type: OscillatorType
  frequency: number
  startedAt: number
  stoppedAt: number
}

const fakeContext = () => {
  const scheduled: ScheduledOscillator[] = []
  const masterValues: number[] = []
  const context: AudioContextLike = {
    currentTime: 10,
    state: 'suspended',
    destination: {} as AudioDestinationNode,
    resume: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
    createGain: vi.fn(() => ({
      gain: {
        value: 1,
        setValueAtTime: vi.fn((value: number) => masterValues.push(value)),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    })),
    createOscillator: vi.fn(() => {
      const record: ScheduledOscillator = {
        type: 'sine',
        frequency: 0,
        startedAt: -1,
        stoppedAt: -1,
      }
      scheduled.push(record)
      return {
        get type() {
          return record.type
        },
        set type(value: OscillatorType) {
          record.type = value
        },
        frequency: {
          setValueAtTime: vi.fn((value: number) => {
            record.frequency = value
          }),
        },
        connect: vi.fn(),
        start: vi.fn((at: number) => {
          record.startedAt = at
        }),
        stop: vi.fn((at: number) => {
          record.stoppedAt = at
        }),
      }
    }),
  }
  return { context, scheduled, masterValues }
}

const fakeScheduler = () => {
  let callback: (() => void) | null = null
  const setIntervalFn = vi.fn((nextCallback: () => void) => {
    callback = nextCallback
    return 73
  })
  const clearIntervalFn = vi.fn()
  return {
    setIntervalFn,
    clearIntervalFn,
    tick: () => callback?.(),
  }
}

describe('createAudioEngine', () => {
  it('initializes lazily on start and schedules a deterministic look-ahead bar', async () => {
    const fake = fakeContext()
    const scheduler = fakeScheduler()
    const factory = vi.fn(() => fake.context)
    const engine = createAudioEngine({ createContext: factory, ...scheduler })

    engine.playStep()
    expect(factory).not.toHaveBeenCalled()
    expect(fake.scheduled).toHaveLength(0)

    const started = engine.start()
    expect(factory).toHaveBeenCalledOnce()
    expect(fake.context.resume).toHaveBeenCalledOnce()
    await started
    expect(fake.scheduled.length).toBeGreaterThan(0)
    expect(fake.scheduled.every(({ startedAt }) => startedAt >= fake.context.currentTime)).toBe(true)
    engine.dispose()
    expect(scheduler.clearIntervalFn).toHaveBeenCalledWith(73)
  })

  it('mutes every cue and resumes cues without reconstructing the context', async () => {
    const fake = fakeContext()
    const scheduler = fakeScheduler()
    const factory = vi.fn(() => fake.context)
    const engine = createAudioEngine({ createContext: factory, ...scheduler })
    await engine.start()
    const afterMusic = fake.scheduled.length

    engine.setMuted(true)
    engine.playStep()
    engine.playStar()
    expect(fake.scheduled).toHaveLength(afterMusic)

    engine.setMuted(false)
    engine.playStep()
    engine.playDoor()
    engine.playUi()
    engine.playText()
    engine.playStar()
    engine.playGift()
    expect(fake.scheduled.length).toBeGreaterThan(afterMusic)
    expect(factory).toHaveBeenCalledOnce()
    expect(fake.masterValues).toContain(0)
    expect(fake.masterValues).toContain(1)
    engine.dispose()
  })

  it('adds the festive fifth-reveal bell variation without restarting music', async () => {
    const fake = fakeContext()
    const scheduler = fakeScheduler()
    const factory = vi.fn(() => fake.context)
    const engine = createAudioEngine({ createContext: factory, ...scheduler })
    await engine.start()
    const resumeCalls = vi.mocked(fake.context.resume).mock.calls.length
    const before = fake.scheduled.length

    engine.playFinale()

    const finale = fake.scheduled.slice(before)
    expect(finale.length).toBeGreaterThanOrEqual(5)
    expect(finale.every(({ type }) => type === 'sine')).toBe(true)
    expect(vi.mocked(fake.context.resume)).toHaveBeenCalledTimes(resumeCalls)
    engine.dispose()
  })

  it('wraps the deterministic twelve-second score back to the first bar', async () => {
    const fake = fakeContext()
    const scheduler = fakeScheduler()
    const engine = createAudioEngine({ createContext: () => fake.context, ...scheduler })
    await engine.start()
    const firstBar = fake.scheduled.map(({ frequency, type }) => ({ frequency, type }))
    for (let bar = 0; bar < 6; bar += 1) scheduler.tick()
    expect(fake.scheduled.slice(-firstBar.length).map(({ frequency, type }) => ({ frequency, type }))).toEqual(firstBar)
    engine.dispose()
  })

  it('returns a callable no-op engine when Web Audio is unavailable or rejects', async () => {
    for (const createContext of [
      () => {
        throw new Error('unavailable')
      },
      () => Promise.reject(new Error('denied')),
    ]) {
      const engine = createAudioEngine({ createContext })
      await expect(engine.start()).resolves.toBeUndefined()
      expect(() => {
        engine.setMuted(true)
        engine.playStep()
        engine.playDoor()
        engine.playUi()
        engine.playText()
        engine.playStar()
        engine.playGift()
        engine.playFinale()
        engine.dispose()
      }).not.toThrow()
      engine.dispose()
    }
  })

  it('fails closed when a late cue or context close throws synchronously', async () => {
    const fake = fakeContext()
    const scheduler = fakeScheduler()
    const engine = createAudioEngine({ createContext: () => fake.context, ...scheduler })
    await engine.start()
    vi.mocked(fake.context.createOscillator).mockImplementation(() => {
      throw new Error('device disappeared')
    })
    fake.context.close = vi.fn(() => {
      throw new Error('close failed')
    })

    expect(() => engine.playGift()).not.toThrow()
    expect(() => {
      engine.playStep()
      engine.playDoor()
      engine.playUi()
      engine.playText()
      engine.playStar()
      engine.playFinale()
      scheduler.tick()
      engine.dispose()
    }).not.toThrow()
  })

  it('does not initialize or schedule after disposal while context creation is pending', async () => {
    const fake = fakeContext()
    const scheduler = fakeScheduler()
    let resolveContext: ((context: AudioContextLike) => void) | undefined
    const pendingContext = new Promise<AudioContextLike>((resolve) => {
      resolveContext = resolve
    })
    const engine = createAudioEngine({ createContext: () => pendingContext, ...scheduler })
    const started = engine.start()
    engine.dispose()
    resolveContext?.(fake.context)
    await started

    expect(fake.context.createGain).not.toHaveBeenCalled()
    expect(fake.scheduled).toHaveLength(0)
    expect(scheduler.setIntervalFn).not.toHaveBeenCalled()
    expect(fake.context.close).toHaveBeenCalledOnce()
  })

  it('does not schedule after disposal while trusted resume is pending', async () => {
    const fake = fakeContext()
    const scheduler = fakeScheduler()
    let resolveResume: (() => void) | undefined
    fake.context.resume = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveResume = resolve
        }),
    )
    const engine = createAudioEngine({ createContext: () => fake.context, ...scheduler })
    const started = engine.start()
    expect(fake.context.resume).toHaveBeenCalledOnce()
    engine.dispose()
    resolveResume?.()
    await started

    expect(fake.scheduled).toHaveLength(0)
    expect(scheduler.setIntervalFn).not.toHaveBeenCalled()
  })
})
