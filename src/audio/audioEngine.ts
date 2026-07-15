import { PIXEL_WALTZ, WALTZ_BAR_SECONDS, WALTZ_DURATION_SECONDS, type MusicVoice, type NoteEvent } from './musicPattern'

interface AudioParamLike {
  value?: number
  setValueAtTime(value: number, startTime: number): unknown
  linearRampToValueAtTime(value: number, endTime: number): unknown
  exponentialRampToValueAtTime(value: number, endTime: number): unknown
}

interface GainNodeLike {
  gain: AudioParamLike
  connect(destination: unknown): unknown
}

interface OscillatorNodeLike {
  type: OscillatorType
  frequency: Pick<AudioParamLike, 'setValueAtTime'>
  connect(destination: unknown): unknown
  start(when?: number): void
  stop(when?: number): void
}

export interface AudioContextLike {
  readonly currentTime: number
  readonly state: AudioContextState
  readonly destination: unknown
  resume(): Promise<void>
  close?(): Promise<void>
  createGain(): GainNodeLike
  createOscillator(): OscillatorNodeLike
}

export interface AudioEngine {
  start(): Promise<void>
  setMuted(muted: boolean): void
  playStep(): void
  playDoor(): void
  playUi(): void
  playText(): void
  playStar(): void
  playGift(): void
  playFinale(): void
  dispose(): void
}

export interface CreateAudioEngineOptions {
  createContext?: () => AudioContextLike | Promise<AudioContextLike>
  setIntervalFn?: (callback: () => void, delayMs: number) => number
  clearIntervalFn?: (timerId: number) => void
}

const defaultContextFactory = (): AudioContextLike => {
  const scope = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }
  const Context = globalThis.AudioContext ?? scope.webkitAudioContext
  if (Context === undefined) throw new Error('Web Audio is unavailable')
  return new Context()
}

const oscillatorType = (voice: MusicVoice): OscillatorType => (voice === 'bell' ? 'sine' : 'square')

export const createAudioEngine = ({
  createContext = defaultContextFactory,
  setIntervalFn = (callback, delayMs) => window.setInterval(callback, delayMs),
  clearIntervalFn = (timerId) => window.clearInterval(timerId),
}: CreateAudioEngineOptions = {}): AudioEngine => {
  let context: AudioContextLike | null = null
  let master: GainNodeLike | null = null
  let startPromise: Promise<void> | null = null
  let schedulerTimer: number | null = null
  let nextBarIndex = 0
  let nextBarStart = 0
  let muted = false
  let unavailable = false
  let disposed = false

  const clearScheduler = (): void => {
    if (schedulerTimer === null) return
    try {
      clearIntervalFn(schedulerTimer)
    } catch {
      // Audio teardown must never reach gameplay.
    }
    schedulerTimer = null
  }

  const failClosed = (): void => {
    unavailable = true
    master = null
    clearScheduler()
  }

  const closeContextSafely = (candidate: AudioContextLike | null): void => {
    if (candidate?.close === undefined) return
    try {
      void Promise.resolve(candidate.close()).catch(() => undefined)
    } catch {
      // Some browser/device failures throw synchronously from close().
    }
  }

  const scheduleTone = (note: Omit<NoteEvent, 'at'>, startTime: number): void => {
    if (context === null || master === null || muted || unavailable) return
    try {
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      const safeGain = Math.min(0.055, Math.max(0.0001, note.gain))
      oscillator.type = oscillatorType(note.voice)
      oscillator.frequency.setValueAtTime(note.frequency, startTime)
      envelope.gain.setValueAtTime(0.0001, startTime)
      envelope.gain.linearRampToValueAtTime(safeGain, startTime + Math.min(0.025, note.duration / 3))
      envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + note.duration)
      oscillator.connect(envelope)
      envelope.connect(master)
      oscillator.start(startTime)
      oscillator.stop(startTime + note.duration + 0.02)
    } catch {
      failClosed()
    }
  }

  const scheduleBar = (): void => {
    if (context === null || unavailable) return
    try {
      const scoreBar = nextBarIndex % Math.round(WALTZ_DURATION_SECONDS / WALTZ_BAR_SECONDS)
      const scoreStart = scoreBar * WALTZ_BAR_SECONDS
      const startTime = Math.max(context.currentTime + 0.04, nextBarStart)
      for (const note of PIXEL_WALTZ) {
        if (note.at < scoreStart || note.at >= scoreStart + WALTZ_BAR_SECONDS) continue
        scheduleTone(note, startTime + note.at - scoreStart)
        if (unavailable) return
      }
      nextBarIndex += 1
      nextBarStart = startTime + WALTZ_BAR_SECONDS
    } catch {
      failClosed()
    }
  }

  const effect = (notes: readonly (Omit<NoteEvent, 'at'> & { delay?: number })[]): void => {
    if (context === null || muted || unavailable) return
    try {
      const now = context.currentTime + 0.01
      for (const note of notes) {
        scheduleTone(note, now + (note.delay ?? 0))
        if (unavailable) return
      }
    } catch {
      failClosed()
    }
  }

  const initializeContext = (createdContext: AudioContextLike): Promise<void> => {
    if (disposed) {
      closeContextSafely(createdContext)
      return Promise.resolve()
    }
    context = createdContext
    let resumePromise: Promise<void>
    try {
      master = context.createGain()
      master.connect(context.destination)
      master.gain.setValueAtTime(muted ? 0 : 1, context.currentTime)
      resumePromise = context.state === 'suspended' ? context.resume() : Promise.resolve()
    } catch {
      failClosed()
      return Promise.resolve()
    }
    return Promise.resolve(resumePromise)
      .then(() => {
        if (disposed || unavailable) return
        scheduleBar()
        if (disposed || unavailable) return
        schedulerTimer = setIntervalFn(scheduleBar, 1600)
      })
      .catch(() => failClosed())
  }

  const start = (): Promise<void> => {
    if (startPromise !== null) return startPromise
    if (unavailable || disposed) return Promise.resolve()
    try {
      const created = createContext()
      startPromise = created instanceof Promise
        ? created.then(initializeContext).catch(() => failClosed())
        : initializeContext(created)
    } catch {
      failClosed()
      startPromise = Promise.resolve()
    }
    return startPromise
  }

  const setMuted = (nextMuted: boolean): void => {
    muted = nextMuted
    if (context === null || master === null || unavailable) return
    try {
      master.gain.setValueAtTime(muted ? 0 : 1, context.currentTime)
    } catch {
      failClosed()
    }
  }

  return {
    start,
    setMuted,
    playStep: () => effect([{ duration: 0.045, frequency: 164.81, gain: 0.012, voice: 'bass' }]),
    playDoor: () => effect([
      { duration: 0.14, frequency: 196, gain: 0.02, voice: 'bass' },
      { duration: 0.18, frequency: 261.63, gain: 0.018, voice: 'lead', delay: 0.08 },
    ]),
    playUi: () => effect([{ duration: 0.08, frequency: 523.25, gain: 0.018, voice: 'lead' }]),
    playText: () => effect([{ duration: 0.025, frequency: 659.25, gain: 0.008, voice: 'lead' }]),
    playStar: () => effect([
      { duration: 0.18, frequency: 783.99, gain: 0.03, voice: 'bell' },
      { duration: 0.2, frequency: 1046.5, gain: 0.026, voice: 'bell', delay: 0.12 },
    ]),
    playGift: () => effect([
      { duration: 0.22, frequency: 392, gain: 0.032, voice: 'lead' },
      { duration: 0.28, frequency: 659.25, gain: 0.032, voice: 'bell', delay: 0.12 },
    ]),
    playFinale: () => effect([
      { duration: 0.34, frequency: 523.25, gain: 0.04, voice: 'bell' },
      { duration: 0.34, frequency: 659.25, gain: 0.04, voice: 'bell', delay: 0.14 },
      { duration: 0.34, frequency: 783.99, gain: 0.042, voice: 'bell', delay: 0.28 },
      { duration: 0.42, frequency: 1046.5, gain: 0.048, voice: 'bell', delay: 0.44 },
      { duration: 0.52, frequency: 1318.51, gain: 0.044, voice: 'bell', delay: 0.62 },
    ]),
    dispose: () => {
      disposed = true
      clearScheduler()
      closeContextSafely(context)
      context = null
      master = null
    },
  }
}
