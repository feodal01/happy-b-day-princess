import { useEffect, useRef } from 'react'
import type { GameEvent, GameRuntime, GameRuntimeSnapshot } from './runtime'

const FIXED_STEP_MS = 16
const MAX_FRAME_DELTA_MS = 50

export const useGameLoop = (
  runtime: GameRuntime,
  onFrame: (snapshot: GameRuntimeSnapshot) => void,
  onEvent: (event: GameEvent) => void,
): void => {
  const frameHandlerRef = useRef(onFrame)
  const eventHandlerRef = useRef(onEvent)
  frameHandlerRef.current = onFrame
  eventHandlerRef.current = onEvent

  useEffect(() => {
    let active = true
    let requestId = 0
    let previousTime: number | null = null
    let accumulator = 0

    const frame = (time: number): void => {
      if (!active) return
      if (previousTime !== null) {
        const delta = Math.min(MAX_FRAME_DELTA_MS, Math.max(0, time - previousTime))
        accumulator += delta
        while (accumulator >= FIXED_STEP_MS) {
          const events = runtime.update(FIXED_STEP_MS)
          for (const event of events) {
            eventHandlerRef.current(event)
            if (!active) return
          }
          accumulator -= FIXED_STEP_MS
        }
      }
      previousTime = time
      if (!active) return
      frameHandlerRef.current(runtime.snapshot())
      if (active) requestId = requestAnimationFrame(frame)
    }

    requestId = requestAnimationFrame(frame)
    return () => {
      active = false
      cancelAnimationFrame(requestId)
    }
  }, [runtime])
}
