export type MusicVoice = 'lead' | 'bell' | 'bass'

export interface NoteEvent {
  at: number
  duration: number
  frequency: number
  gain: number
  voice: MusicVoice
}

export const WALTZ_DURATION_SECONDS = 12
export const WALTZ_BAR_SECONDS = 2

const CHORDS = [
  { bass: 130.81, notes: [261.63, 329.63, 392, 523.25] },
  { bass: 110, notes: [220, 261.63, 329.63, 440] },
  { bass: 87.31, notes: [174.61, 220, 261.63, 349.23] },
  { bass: 98, notes: [196, 246.94, 293.66, 392] },
  { bass: 110, notes: [220, 261.63, 329.63, 440] },
  { bass: 130.81, notes: [261.63, 329.63, 392, 523.25] },
] as const

const buildScore = (): readonly NoteEvent[] => {
  const score: NoteEvent[] = []
  for (const [barIndex, chord] of CHORDS.entries()) {
    const barStart = barIndex * WALTZ_BAR_SECONDS
    score.push({ at: barStart, duration: 0.4, frequency: chord.bass, gain: 0.022, voice: 'bass' })
    score.push({ at: barStart, duration: 0.42, frequency: chord.notes[2] * 2, gain: 0.032, voice: 'bell' })
    for (const [noteIndex, frequency] of chord.notes.slice(0, 3).entries()) {
      score.push({
        at: barStart + noteIndex * (2 / 3),
        duration: 0.36,
        frequency,
        gain: 0.028,
        voice: 'lead',
      })
    }
  }
  return Object.freeze(score.map((note) => Object.freeze(note)))
}

export const PIXEL_WALTZ = buildScore()
