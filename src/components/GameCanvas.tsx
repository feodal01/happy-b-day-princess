import { useCallback, useEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { COMPANION_CONTENT, COMPANION_IDS, type CompanionId } from '../content/companionContent'
import { CHARACTER_IDS, QUEST_CONTENT } from '../content/questContent'
import type { LoadedGameAssets } from '../game/assets'
import { screenToWorld } from '../game/camera'
import type { Vec2 } from '../game/geometry'
import { sampleCompanionFrame } from '../game/renderModel'
import {
  currentRevealLabel,
  renderGameFrame,
  serializeGiftStates,
  type CompanionHeartEffect,
} from '../game/renderer'
import {
  createGameRuntime,
  type GameEvent,
  type GameRuntime,
  type GameRuntimeSnapshot,
  type RuntimeRequestResult,
} from '../game/runtime'
import { useGameLoop } from '../game/useGameLoop'
import { WORLD, type RoomId } from '../game/world'
import type { CharacterId, QuestState } from '../quest/types'

export interface CompanionHeartBurst {
  companionId: CompanionId
  token: number
}

export interface CompanionFocusRequest {
  companionId: CompanionId
  token: number
}

export interface GameSurfaceProps {
  state: QuestState
  assets: LoadedGameAssets
  onIntroEntryFinished: () => void
  onIntroFinished: () => void
  onCharacterReached: (characterId: CharacterId) => void
  onGiftClicked: (characterId: CharacterId) => void
  onRevealFinished: (characterId: CharacterId) => void
  onGateClicked: () => void
  onPathBlocked: (notice: PathBlockedNotice) => void
  onCompanionClicked: (companionId: CompanionId) => void
  interactionLocked: boolean
  companionHeartBurst: CompanionHeartBurst | null
  companionFocusRequest: CompanionFocusRequest | null
  onAudioCue?: (cue: GameAudioCue) => void
}

export type GameAudioCue = 'step' | 'door' | 'star' | 'gift' | 'finale'

export interface PathBlockedNotice {
  worldPoint: Vec2
  screenPoint: Vec2
}

export interface GameCanvasProps extends GameSurfaceProps {
  runtimeFactory?: () => GameRuntime
  reducedMotion?: boolean
}

const DEFAULT_RUNTIME_FACTORY = (): GameRuntime => createGameRuntime()
const MOVEMENT_PHASES = new Set<QuestState['phase']>(['explore', 'completed'])
const ROOM_LABELS: Readonly<Record<RoomId, string>> = {
  library: 'Библиотека',
  'winter-garden': 'Зимний сад',
  'throne-room': 'Тронный зал',
  'grand-hall': 'Парадный холл',
  'mirror-gallery': 'Зеркальная галерея',
  'fireplace-room': 'Каминная',
}
const VISUALLY_HIDDEN: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
}
const WRAPPER_STYLE: CSSProperties = { position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }
const CANVAS_STYLE: CSSProperties = { display: 'block', width: '100%', height: '100%', imageRendering: 'pixelated' }

const prefersReducedMotion = (): boolean =>
  typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches

const characterAtPoint = (snapshot: GameRuntimeSnapshot, assets: LoadedGameAssets, point: Vec2): CharacterId | null => {
  for (let index = CHARACTER_IDS.length - 1; index >= 0; index -= 1) {
    const id = CHARACTER_IDS[index]
    const actor = snapshot.npcs[id]
    const size = assets.definitions[id].drawSize
    if (
      point.x >= actor.position.x - size.width * 0.75 &&
      point.x <= actor.position.x + size.width * 0.75 &&
      point.y >= actor.position.y - size.height * 1.15 &&
      point.y <= actor.position.y + 24
    ) {
      return id
    }
  }
  return null
}

const companionAtPoint = (point: Vec2): CompanionId | null => {
  for (const id of COMPANION_IDS) {
    const { hitBox } = WORLD.companions[id]
    if (
      point.x >= hitBox.x && point.x <= hitBox.x + hitBox.width &&
      point.y >= hitBox.y && point.y <= hitBox.y + hitBox.height
    ) return id
  }
  return null
}

const GIFT_HIT_SIZE = 84

const giftAtPoint = (point: Vec2): CharacterId | null => {
  const halfSize = GIFT_HIT_SIZE / 2
  for (let index = CHARACTER_IDS.length - 1; index >= 0; index -= 1) {
    const id = CHARACTER_IDS[index]
    const gift = WORLD.gifts[id].position
    if (
      point.x >= gift.x - halfSize &&
      point.x <= gift.x + halfSize &&
      point.y >= gift.y - halfSize &&
      point.y <= gift.y + halfSize
    ) {
      return id
    }
  }
  return null
}

const pointerWorldPoint = (
  event: MouseEvent<HTMLCanvasElement> | PointerEvent<HTMLCanvasElement>,
  canvas: HTMLCanvasElement,
  snapshot: GameRuntimeSnapshot,
): Vec2 => {
  const bounds = canvas.getBoundingClientRect()
  const scale = bounds.width > 0 && snapshot.viewport.x > 0 ? bounds.width / snapshot.viewport.x : 1
  return screenToWorld(
    { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
    snapshot.camera,
    scale * snapshot.cameraScale,
  )
}

const worldScreenPoint = (
  worldPoint: Vec2,
  canvas: HTMLCanvasElement,
  snapshot: GameRuntimeSnapshot,
): Vec2 => {
  const bounds = canvas.getBoundingClientRect()
  const displayScale = bounds.width > 0 && snapshot.viewport.x > 0 ? bounds.width / snapshot.viewport.x : 1
  const scale = displayScale * snapshot.cameraScale
  return {
    x: bounds.left + (worldPoint.x - snapshot.camera.x) * scale,
    y: bounds.top + (worldPoint.y - snapshot.camera.y) * scale,
  }
}

export const GameCanvas = ({
  state,
  assets,
  onIntroEntryFinished,
  onIntroFinished,
  onCharacterReached,
  onGiftClicked,
  onRevealFinished,
  onGateClicked,
  onPathBlocked,
  onCompanionClicked,
  interactionLocked,
  companionHeartBurst,
  companionFocusRequest,
  onAudioCue,
  runtimeFactory = DEFAULT_RUNTIME_FACTORY,
  reducedMotion,
}: GameCanvasProps) => {
  const runtimeRef = useRef<GameRuntime | null>(null)
  if (runtimeRef.current === null) runtimeRef.current = runtimeFactory()
  const runtime = runtimeRef.current
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const statusRef = useRef<HTMLDivElement>(null)
  const hotspotRefs = useRef<Partial<Record<CharacterId, HTMLButtonElement>>>({})
  const giftHotspotRefs = useRef<Partial<Record<CharacterId, HTMLButtonElement>>>({})
  const companionHotspotRefs = useRef<Partial<Record<CompanionId, HTMLButtonElement>>>({})
  const stateRef = useRef(state)
  const hoveredCharacterRef = useRef<CharacterId | null>(null)
  const hoveredCompanionRef = useRef<CompanionId | null>(null)
  const latestSnapshotRef = useRef(runtime.snapshot())
  const transitionTokenRef = useRef<string | null>(null)
  const lastHeroCellRef = useRef<string | null>(null)
  const revealStarCueRef = useRef<string | null>(null)
  const revealGiftCueRef = useRef<string | null>(null)
  const lastHandledCompanionFocusTokenRef = useRef(0)
  const heartEffectRef = useRef<{
    companionId: CompanionId
    startedAtMs: number
  } | null>(null)
  const lastHandledHeartTokenRef = useRef(0)
  const companionHeartBurstRef = useRef(companionHeartBurst)
  const motionIsReduced = reducedMotion ?? prefersReducedMotion()
  stateRef.current = state
  companionHeartBurstRef.current = companionHeartBurst

  const setHoveredCharacter = useCallback((characterId: CharacterId | null): void => {
    hoveredCharacterRef.current = characterId
    if (canvasRef.current !== null) canvasRef.current.dataset.hoveredCharacter = characterId ?? ''
  }, [])

  const setHoveredCompanion = useCallback((companionId: CompanionId | null): void => {
    hoveredCompanionRef.current = companionId
    if (canvasRef.current !== null) canvasRef.current.dataset.hoveredCompanion = companionId ?? ''
  }, [])

  const clearHotspotFocusAndHover = useCallback((): void => {
    const activeElement = canvasRef.current?.ownerDocument.activeElement
    if (activeElement instanceof HTMLButtonElement && activeElement.classList.contains('game-canvas__hotspot')) {
      activeElement.blur()
    }
    setHoveredCharacter(null)
    setHoveredCompanion(null)
  }, [setHoveredCharacter, setHoveredCompanion])

  const handleRuntimeEvent = useCallback(
    (event: GameEvent): void => {
      switch (event.type) {
        case 'CHARACTER_REACHED':
          onCharacterReached(event.characterId)
          break
        case 'INTRO_ENTRY_FINISHED':
          onIntroEntryFinished()
          break
        case 'INTRO_EXIT_FINISHED':
          onIntroFinished()
          break
        case 'REVEAL_FINISHED':
          onRevealFinished(event.characterId)
          break
        case 'GATE_CLICKED':
          onGateClicked()
          break
        case 'PATH_BLOCKED':
          if (canvasRef.current !== null) {
            onPathBlocked({
              worldPoint: { ...event.worldPoint },
              screenPoint: worldScreenPoint(event.worldPoint, canvasRef.current, latestSnapshotRef.current),
            })
          }
          break
        case 'ROOM_CHANGED':
          onAudioCue?.('door')
          if (statusRef.current !== null) {
            const nextStatus = `Текущая комната: ${ROOM_LABELS[event.roomId]}`
            if (statusRef.current.textContent !== nextStatus) statusRef.current.textContent = nextStatus
          }
          break
      }
    },
    [onAudioCue, onCharacterReached, onGateClicked, onIntroEntryFinished, onIntroFinished, onPathBlocked, onRevealFinished],
  )

  const handleRequestResult = useCallback(
    (result: RuntimeRequestResult): void => {
      if (result.accepted) clearHotspotFocusAndHover()
      if (result.event !== undefined) handleRuntimeEvent(result.event)
    },
    [clearHotspotFocusAndHover, handleRuntimeEvent],
  )

  const companionHeartEffect = useCallback((snapshot: GameRuntimeSnapshot): CompanionHeartEffect | null => {
    const burst = companionHeartBurstRef.current
    if (burst !== null && lastHandledHeartTokenRef.current !== burst.token) {
      lastHandledHeartTokenRef.current = burst.token
      heartEffectRef.current = {
        companionId: burst.companionId,
        startedAtMs: snapshot.elapsedMs,
      }
    }
    const active = heartEffectRef.current
    if (active === null) return null
    const durationMs = motionIsReduced ? 900 : 1200
    const progress = (snapshot.elapsedMs - active.startedAtMs) / durationMs
    if (progress >= 1) {
      heartEffectRef.current = null
      return null
    }
    return { companionId: active.companionId, progress, reducedMotion: motionIsReduced }
  }, [motionIsReduced])

  const updateDiagnostics = useCallback((
    snapshot: GameRuntimeSnapshot,
    activeHeartEffect: CompanionHeartEffect | null,
  ): void => {
    const canvas = canvasRef.current
    if (canvas === null) return
    const currentState = stateRef.current
    const heroCell = {
      x: Math.floor(snapshot.hero.position.x / WORLD.cellSize),
      y: Math.floor(snapshot.hero.position.y / WORLD.cellSize),
    }
    const wrapperBounds = wrapperRef.current?.getBoundingClientRect()
    const scaleX =
      wrapperBounds !== undefined && wrapperBounds.width > 0 && snapshot.viewport.x > 0
        ? wrapperBounds.width / snapshot.viewport.x
        : 1
    const scaleY =
      wrapperBounds !== undefined && wrapperBounds.height > 0 && snapshot.viewport.y > 0
        ? wrapperBounds.height / snapshot.viewport.y
        : 1
    const worldScaleX = scaleX * snapshot.cameraScale
    const worldScaleY = scaleY * snapshot.cameraScale
    canvas.dataset.heroCell = `${heroCell.x},${heroCell.y}`
    canvas.dataset.camera = `${snapshot.camera.x.toFixed(2)},${snapshot.camera.y.toFixed(2)},${worldScaleX.toFixed(2)}`
    canvas.dataset.runtimeMode = snapshot.mode
    canvas.dataset.entryStage = snapshot.introEntry?.stage ?? ''
    canvas.dataset.entryProgress = snapshot.introEntry?.progress.toFixed(2) ?? ''
    canvas.dataset.gateOpenness = snapshot.introEntry?.gateOpenness.toFixed(2) ?? '0.00'
    canvas.dataset.hoveredCharacter = hoveredCharacterRef.current ?? ''
    canvas.dataset.hoveredCompanion = hoveredCompanionRef.current ?? ''
    canvas.dataset.companionHeart = activeHeartEffect?.companionId ?? ''
    canvas.dataset.companionFrames = COMPANION_IDS.map((id) => {
      const reacting = activeHeartEffect?.companionId === id
      const frame = sampleCompanionFrame(snapshot.elapsedMs, id, reacting, motionIsReduced)
      return `${id}=${frame.frameId}`
    }).join(',')
    canvas.dataset.giftStates = serializeGiftStates(currentState)
    canvas.dataset.revealLabel = currentRevealLabel(currentState)
    canvas.dataset.revealStage = snapshot.reveal?.sample.stage ?? ''
    canvas.dataset.revealProgress = snapshot.reveal?.progress.toFixed(2) ?? ''
    if (statusRef.current !== null) {
      const nextStatus = `Текущая комната: ${ROOM_LABELS[snapshot.roomId]}`
      if (statusRef.current.textContent !== nextStatus) statusRef.current.textContent = nextStatus
    }

    for (const id of CHARACTER_IDS) {
      const hotspot = hotspotRefs.current[id]
      if (hotspot === undefined) continue
      const actor = snapshot.npcs[id]
      const definition = assets.definitions[id]
      hotspot.style.left = `${(actor.position.x - snapshot.camera.x) * worldScaleX}px`
      hotspot.style.top = `${(actor.position.y - snapshot.camera.y) * worldScaleY}px`
      hotspot.style.width = `${(definition.drawSize.width + 36) * worldScaleX}px`
      hotspot.style.height = `${(definition.drawSize.height + 30) * worldScaleY}px`
      hotspot.hidden = snapshot.movementLocked

      const giftHotspot = giftHotspotRefs.current[id]
      if (giftHotspot === undefined) continue
      const gift = WORLD.gifts[id].position
      giftHotspot.style.left = `${(gift.x - snapshot.camera.x) * worldScaleX}px`
      giftHotspot.style.top = `${(gift.y - snapshot.camera.y) * worldScaleY}px`
      giftHotspot.style.width = `${GIFT_HIT_SIZE * worldScaleX}px`
      giftHotspot.style.height = `${GIFT_HIT_SIZE * worldScaleY}px`
      giftHotspot.hidden = snapshot.movementLocked
    }

    for (const id of COMPANION_IDS) {
      const hotspot = companionHotspotRefs.current[id]
      if (hotspot === undefined) continue
      const { hitBox } = WORLD.companions[id]
      hotspot.style.left = `${(hitBox.x - snapshot.camera.x) * worldScaleX}px`
      hotspot.style.top = `${(hitBox.y - snapshot.camera.y) * worldScaleY}px`
      hotspot.style.width = `${hitBox.width * worldScaleX}px`
      hotspot.style.height = `${hitBox.height * worldScaleY}px`
      hotspot.hidden = snapshot.movementLocked
    }
  }, [assets, motionIsReduced])

  const handleFrame = useCallback(
    (snapshot: GameRuntimeSnapshot): void => {
      latestSnapshotRef.current = snapshot
      const heroCellKey = `${Math.floor(snapshot.hero.position.x / WORLD.cellSize)},${Math.floor(snapshot.hero.position.y / WORLD.cellSize)}`
      if (lastHeroCellRef.current !== null && lastHeroCellRef.current !== heroCellKey && snapshot.hero.moving) {
        onAudioCue?.('step')
      }
      lastHeroCellRef.current = heroCellKey
      const reveal = snapshot.reveal
      if (reveal !== null && !reveal.finished) {
        const revealToken = `${reveal.characterId}:${reveal.isFinalReveal ? 'final' : 'ordinary'}`
        if (revealStarCueRef.current !== revealToken) {
          revealStarCueRef.current = revealToken
          onAudioCue?.('star')
          if (reveal.isFinalReveal) onAudioCue?.('finale')
        }
        if (reveal.progress >= 0.48 && revealGiftCueRef.current !== revealToken) {
          revealGiftCueRef.current = revealToken
          onAudioCue?.('gift')
        }
      }
      const activeHeartEffect = companionHeartEffect(snapshot)
      updateDiagnostics(snapshot, activeHeartEffect)
      const context = canvasRef.current?.getContext('2d')
      if (context === null || context === undefined) return
      renderGameFrame(context, assets, snapshot, stateRef.current, {
        hoveredCharacterId: hoveredCharacterRef.current,
        hoveredCompanionId: hoveredCompanionRef.current,
        companionHeartEffect: activeHeartEffect,
        reducedMotion: motionIsReduced,
      })
    },
    [assets, companionHeartEffect, motionIsReduced, onAudioCue, updateDiagnostics],
  )

  useGameLoop(runtime, handleFrame, handleRuntimeEvent)

  useEffect(() => {
    if (interactionLocked) {
      clearHotspotFocusAndHover()
      runtime.setMovementLocked(true)
      return
    }
    const token = `${state.phase}|${state.introStep ?? ''}|${state.pendingRevealId ?? ''}`
    const enteredTransition = transitionTokenRef.current !== token
    transitionTokenRef.current = token
    switch (state.phase) {
      case 'explore':
      case 'completed':
        runtime.setMovementLocked(false)
        break
      case 'intro':
        clearHotspotFocusAndHover()
        runtime.setMovementLocked(true)
        if (state.introStep === 'entry' && enteredTransition) {
          runtime.startIntroEntry(motionIsReduced)
          onAudioCue?.('door')
        }
        if (state.introStep === 'zhenyaExit' && enteredTransition) runtime.startIntroExit()
        break
      case 'reveal':
        clearHotspotFocusAndHover()
        runtime.setMovementLocked(true)
        if (state.pendingRevealId !== null && enteredTransition) {
          runtime.startReveal(state.pendingRevealId, state.revealedCharacterIds.length === 4, motionIsReduced)
        }
        break
      case 'title':
      case 'dialogue':
      case 'success':
      case 'finale':
      case 'gift-info':
        clearHotspotFocusAndHover()
        runtime.setMovementLocked(true)
        break
    }
  }, [
    motionIsReduced,
    runtime,
    clearHotspotFocusAndHover,
    interactionLocked,
    onAudioCue,
    state.introStep,
    state.pendingRevealId,
    state.phase,
    state.revealedCharacterIds.length,
  ])

  useEffect(() => {
    if (
      interactionLocked ||
      companionFocusRequest === null ||
      lastHandledCompanionFocusTokenRef.current === companionFocusRequest.token
    ) return
    const hotspot = companionHotspotRefs.current[companionFocusRequest.companionId]
    if (hotspot === undefined) return
    lastHandledCompanionFocusTokenRef.current = companionFocusRequest.token
    hotspot.focus({ preventScroll: true })
  }, [companionFocusRequest, interactionLocked])

  useEffect(() => {
    const canvas = canvasRef.current
    const wrapper = wrapperRef.current
    if (canvas === null || wrapper === null) return
    const resize = (): void => {
      const bounds = wrapper.getBoundingClientRect()
      const width = Math.max(1, Math.round(bounds.width || wrapper.clientWidth || globalThis.innerWidth || 1280))
      const height = Math.max(1, Math.round(bounds.height || wrapper.clientHeight || globalThis.innerHeight || 720))
      const pixelRatio = Math.max(1, globalThis.devicePixelRatio || 1)
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      runtime.setViewport({ x: width, y: height })
    }
    resize()
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(resize)
      observer.observe(wrapper)
      return () => observer.disconnect()
    }
    globalThis.addEventListener('resize', resize)
    return () => globalThis.removeEventListener('resize', resize)
  }, [runtime])

  const requestCharacter = useCallback(
    (characterId: CharacterId): void => {
      if (interactionLocked || !MOVEMENT_PHASES.has(stateRef.current.phase)) return
      handleRequestResult(runtime.requestCharacterInteraction(characterId))
    },
    [handleRequestResult, interactionLocked, runtime],
  )

  const requestCompanion = useCallback(
    (companionId: CompanionId): void => {
      if (interactionLocked || !MOVEMENT_PHASES.has(stateRef.current.phase)) return
      clearHotspotFocusAndHover()
      onCompanionClicked(companionId)
    },
    [clearHotspotFocusAndHover, interactionLocked, onCompanionClicked],
  )

  const handleCanvasClick = useCallback(
    (event: MouseEvent<HTMLCanvasElement>): void => {
      if (interactionLocked || !MOVEMENT_PHASES.has(stateRef.current.phase)) return
      const canvas = canvasRef.current
      if (canvas === null) return
      const point = pointerWorldPoint(event, canvas, latestSnapshotRef.current)
      const characterId = characterAtPoint(latestSnapshotRef.current, assets, point)
      if (characterId !== null) {
        handleRequestResult(runtime.requestCharacterInteraction(characterId))
        return
      }
      const companionId = companionAtPoint(point)
      if (companionId !== null) {
        clearHotspotFocusAndHover()
        onCompanionClicked(companionId)
        return
      }
      const giftId = giftAtPoint(point)
      if (giftId !== null) {
        clearHotspotFocusAndHover()
        onGiftClicked(giftId)
        return
      }
      handleRequestResult(runtime.requestFloorTarget(point))
    },
    [assets, clearHotspotFocusAndHover, handleRequestResult, interactionLocked, onCompanionClicked, onGiftClicked, runtime],
  )

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>): void => {
      if (interactionLocked || !MOVEMENT_PHASES.has(stateRef.current.phase)) {
        setHoveredCharacter(null)
        setHoveredCompanion(null)
        return
      }
      const canvas = canvasRef.current
      if (canvas === null) return
      const point = pointerWorldPoint(event, canvas, latestSnapshotRef.current)
      const characterId = characterAtPoint(latestSnapshotRef.current, assets, point)
      const companionId = characterId === null ? companionAtPoint(point) : null
      setHoveredCharacter(characterId)
      setHoveredCompanion(companionId)
    },
    [assets, interactionLocked, setHoveredCharacter, setHoveredCompanion],
  )

  const initialSnapshot = latestSnapshotRef.current
  const movementEnabled = MOVEMENT_PHASES.has(state.phase) && !interactionLocked
  return (
    <div ref={wrapperRef} className="game-canvas" style={WRAPPER_STYLE}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Сказочный замок"
        style={CANVAS_STYLE}
        onClick={handleCanvasClick}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          setHoveredCharacter(null)
          setHoveredCompanion(null)
        }}
        data-hero-cell={`${Math.floor(initialSnapshot.hero.position.x / WORLD.cellSize)},${Math.floor(initialSnapshot.hero.position.y / WORLD.cellSize)}`}
        data-camera={`${initialSnapshot.camera.x.toFixed(2)},${initialSnapshot.camera.y.toFixed(2)},${initialSnapshot.cameraScale.toFixed(2)}`}
        data-runtime-mode={initialSnapshot.mode}
        data-entry-stage={initialSnapshot.introEntry?.stage ?? ''}
        data-entry-progress={initialSnapshot.introEntry?.progress.toFixed(2) ?? ''}
        data-gate-openness={initialSnapshot.introEntry?.gateOpenness.toFixed(2) ?? '0.00'}
        data-hovered-character=""
        data-hovered-companion=""
        data-companion-heart=""
        data-companion-frames={COMPANION_IDS.map((id) =>
          `${id}=${sampleCompanionFrame(initialSnapshot.elapsedMs, id, false, motionIsReduced).frameId}`
        ).join(',')}
        data-gift-states={serializeGiftStates(state)}
        data-reveal-label={currentRevealLabel(state)}
        data-reveal-stage={initialSnapshot.reveal?.sample.stage ?? ''}
        data-reveal-progress={initialSnapshot.reveal?.progress.toFixed(2) ?? ''}
      />
      {movementEnabled
        ? CHARACTER_IDS.map((id) => {
            const definition = assets.definitions[id]
            const actor = initialSnapshot.npcs[id]
            return (
              <button
                key={id}
                ref={(element) => {
                  if (element === null) delete hotspotRefs.current[id]
                  else hotspotRefs.current[id] = element
                }}
                type="button"
                className="game-canvas__hotspot"
                aria-label={QUEST_CONTENT[id].talkLabel}
                onClick={() => requestCharacter(id)}
                onFocus={() => {
                  setHoveredCompanion(null)
                  setHoveredCharacter(id)
                }}
                onBlur={() => {
                  if (hoveredCharacterRef.current === id) setHoveredCharacter(null)
                }}
                style={{
                  position: 'absolute',
                  left: (actor.position.x - initialSnapshot.camera.x) * initialSnapshot.cameraScale,
                  top: (actor.position.y - initialSnapshot.camera.y) * initialSnapshot.cameraScale,
                  width: (definition.drawSize.width + 36) * initialSnapshot.cameraScale,
                  height: (definition.drawSize.height + 30) * initialSnapshot.cameraScale,
                  transform: 'translate(-50%, -85%)',
                  background: 'transparent',
                  border: 0,
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                <span style={VISUALLY_HIDDEN}>{QUEST_CONTENT[id].talkLabel}</span>
              </button>
            )
          })
        : null}
      {movementEnabled
        ? COMPANION_IDS.map((id) => {
            const { hitBox } = WORLD.companions[id]
            return (
              <button
                key={`companion-${id}`}
                ref={(element) => {
                  if (element === null) delete companionHotspotRefs.current[id]
                  else companionHotspotRefs.current[id] = element
                }}
                type="button"
                className="game-canvas__hotspot game-canvas__hotspot--companion"
                aria-label={COMPANION_CONTENT[id].inspectLabel}
                onClick={() => requestCompanion(id)}
                onFocus={() => {
                  setHoveredCharacter(null)
                  setHoveredCompanion(id)
                }}
                onBlur={() => {
                  if (hoveredCompanionRef.current === id) setHoveredCompanion(null)
                }}
                style={{
                  position: 'absolute',
                  left: (hitBox.x - initialSnapshot.camera.x) * initialSnapshot.cameraScale,
                  top: (hitBox.y - initialSnapshot.camera.y) * initialSnapshot.cameraScale,
                  width: hitBox.width * initialSnapshot.cameraScale,
                  height: hitBox.height * initialSnapshot.cameraScale,
                  background: 'transparent',
                  border: 0,
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                <span style={VISUALLY_HIDDEN}>{COMPANION_CONTENT[id].inspectLabel}</span>
              </button>
            )
          })
        : null}
      {movementEnabled
        ? CHARACTER_IDS.map((id) => {
            const gift = WORLD.gifts[id].position
            return (
              <button
                key={`gift-${id}`}
                ref={(element) => {
                  if (element === null) delete giftHotspotRefs.current[id]
                  else giftHotspotRefs.current[id] = element
                }}
                type="button"
                className="game-canvas__hotspot game-canvas__hotspot--gift"
                aria-label={`Осмотреть подарок хранителя: ${QUEST_CONTENT[id].name}`}
                onClick={() => onGiftClicked(id)}
                style={{
                  position: 'absolute',
                  left: (gift.x - initialSnapshot.camera.x) * initialSnapshot.cameraScale,
                  top: (gift.y - initialSnapshot.camera.y) * initialSnapshot.cameraScale,
                  width: GIFT_HIT_SIZE * initialSnapshot.cameraScale,
                  height: GIFT_HIT_SIZE * initialSnapshot.cameraScale,
                  transform: 'translate(-50%, -50%)',
                  background: 'transparent',
                  border: 0,
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                <span style={VISUALLY_HIDDEN}>Осмотреть подарок хранителя: {QUEST_CONTENT[id].name}</span>
              </button>
            )
          })
        : null}
      <div ref={statusRef} role="status" aria-live="polite" aria-atomic="true" style={VISUALLY_HIDDEN}>
        Текущая комната: {ROOM_LABELS[initialSnapshot.roomId]}
      </div>
    </div>
  )
}
