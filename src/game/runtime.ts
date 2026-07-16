import type { CharacterId } from '../quest/types'
import { updateFollowCamera } from './camera'
import type { Vec2 } from './geometry'
import { findPath, type Cell } from './navigation'
import { sampleReveal, type HeroDirection, type RevealSample } from './renderModel'
import { lowerPortalTargetCell, SOUTH_GATE_CROWN_TRIANGLE, WORLD, type RoomId } from './world'

export type RuntimeMode = 'idle' | 'moving' | 'intro-entry' | 'intro-exit' | 'reveal' | 'reveal-final'

export type GameEvent =
  | { type: 'CHARACTER_REACHED'; characterId: CharacterId }
  | { type: 'INTRO_ENTRY_FINISHED' }
  | { type: 'INTRO_EXIT_FINISHED' }
  | { type: 'REVEAL_FINISHED'; characterId: CharacterId }
  | { type: 'ROOM_CHANGED'; roomId: RoomId }
  | { type: 'PATH_BLOCKED'; worldPoint: Vec2 }
  | { type: 'GATE_CLICKED' }

export type ImmediateGameEvent = Extract<GameEvent, { type: 'PATH_BLOCKED' | 'GATE_CLICKED' }>

export interface RuntimeRequestResult {
  accepted: boolean
  event?: ImmediateGameEvent
}

export interface RuntimeActorSnapshot {
  position: Vec2
  direction: HeroDirection
  moving: boolean
}

export interface RuntimeRevealSnapshot {
  characterId: CharacterId
  isFinalReveal: boolean
  reducedMotion: boolean
  progress: number
  sample: RevealSample
  finished: boolean
}

export interface RuntimeIntroEntrySnapshot {
  progress: number
  stage: 'opening' | 'entering' | 'closing' | 'finished'
  gateOpenness: number
  reducedMotion: boolean
  finished: boolean
}

export interface GameRuntimeSnapshot {
  elapsedMs: number
  mode: RuntimeMode
  movementLocked: boolean
  hero: RuntimeActorSnapshot
  camera: Vec2
  cameraScale: number
  viewport: Vec2
  roomId: RoomId
  path: readonly Vec2[]
  pendingInteraction: CharacterId | null
  npcs: Readonly<Record<CharacterId, RuntimeActorSnapshot>>
  introEntry: RuntimeIntroEntrySnapshot | null
  reveal: RuntimeRevealSnapshot | null
}

export interface GameRuntime {
  update(deltaMs: number): GameEvent[]
  requestFloorTarget(worldPoint: Vec2): RuntimeRequestResult
  requestCharacterInteraction(characterId: CharacterId): RuntimeRequestResult
  startIntroEntry(reducedMotion: boolean): void
  startIntroExit(): void
  startReveal(characterId: CharacterId, isFinalReveal: boolean, reducedMotion: boolean): void
  setMovementLocked(locked: boolean): void
  setViewport(viewport: Vec2): void
  snapshot(): GameRuntimeSnapshot
}

export interface CreateGameRuntimeOptions {
  viewport?: Vec2
}

interface ActiveReveal {
  characterId: CharacterId
  isFinalReveal: boolean
  reducedMotion: boolean
  elapsedMs: number
  durationMs: number
  finished: boolean
}

interface ActiveIntroEntry {
  elapsedMs: number
  durationMs: number
  reducedMotion: boolean
  finished: boolean
  eventEmitted: boolean
}

const HERO_SPEED = 340
const INTRO_SPEED = 390
const INTRO_ZHENYA_START = { x: 1488, y: 1552 } as const
const INTRO_HERO_START = { x: 1600, y: 2144 } as const
const INTRO_ENTRY_OPEN_END = 0.2
const INTRO_ENTRY_CLOSE_START = 0.76
const INTRO_ENTRY_START_SCALE = 0.88
const DEFAULT_VIEWPORT = { x: 1280, y: 720 } as const
const CHARACTER_IDS = ['fry', 'panda', 'lena', 'jessie', 'zhenya'] as const satisfies readonly CharacterId[]

const cellForPoint = (point: Vec2): Cell => ({
  x: Math.floor(point.x / WORLD.cellSize),
  y: Math.floor(point.y / WORLD.cellSize),
})

const cellCenter = (cell: Cell): Vec2 => ({
  x: cell.x * WORLD.cellSize + WORLD.cellSize / 2,
  y: cell.y * WORLD.cellSize + WORLD.cellSize / 2,
})

const pointInRect = (point: Vec2, rect: { x: number; y: number; width: number; height: number }): boolean =>
  point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height

const pointInTriangle = (point: Vec2, first: Vec2, second: Vec2, third: Vec2): boolean => {
  const signedArea = (edgeStart: Vec2, edgeEnd: Vec2): number =>
    (point.x - edgeEnd.x) * (edgeStart.y - edgeEnd.y) - (edgeStart.x - edgeEnd.x) * (point.y - edgeEnd.y)
  const areas = [signedArea(first, second), signedArea(second, third), signedArea(third, first)]
  return !(areas.some((area) => area < 0) && areas.some((area) => area > 0))
}

const roomForPoint = (point: Vec2): RoomId => {
  for (const [roomId, bounds] of Object.entries(WORLD.rooms) as [RoomId, (typeof WORLD.rooms)[RoomId]][]) {
    if (pointInRect(point, bounds)) return roomId
  }
  return 'grand-hall'
}

const copyPoint = ({ x, y }: Vec2): Vec2 => ({ x, y })

const lerp = (from: number, to: number, progress: number): number => from + (to - from) * progress

const easeInOut = (progress: number): number =>
  progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2

const effectiveViewport = (viewport: Vec2, cameraScale: number): Vec2 => ({
  x: viewport.x / cameraScale,
  y: viewport.y / cameraScale,
})

const directionToward = (from: Vec2, to: Vec2, fallback: HeroDirection): HeroDirection => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right'
  if (Math.abs(dy) > 0) return dy < 0 ? 'up' : 'down'
  return fallback
}

const advanceAlongPath = (
  position: Vec2,
  path: Vec2[],
  distanceBudget: number,
  direction: HeroDirection,
): { position: Vec2; direction: HeroDirection } => {
  let current = position
  let remaining = distanceBudget
  let facing = direction
  while (remaining > 0 && path.length > 0) {
    const target = path[0]
    const dx = target.x - current.x
    const dy = target.y - current.y
    const distance = Math.hypot(dx, dy)
    facing = directionToward(current, target, facing)
    if (distance <= remaining || distance < 0.0001) {
      current = target
      path.shift()
      remaining -= distance
    } else {
      const ratio = remaining / distance
      current = { x: current.x + dx * ratio, y: current.y + dy * ratio }
      remaining = 0
    }
  }
  return { position: current, direction: facing }
}

const pathTo = (from: Vec2, goal: Cell): Vec2[] | null => {
  const cells = findPath(WORLD.grid, cellForPoint(from), goal)
  if (cells === null) return null
  return cells.slice(1).map(cellCenter)
}

const initialNpcSnapshots = (): Record<CharacterId, RuntimeActorSnapshot> => {
  const snapshots = Object.fromEntries(
    CHARACTER_IDS.map((id) => [
      id,
      {
        position: copyPoint(id === 'zhenya' ? INTRO_ZHENYA_START : WORLD.npcs[id].position),
        direction: 'down' as HeroDirection,
        moving: false,
      },
    ]),
  )
  return snapshots as Record<CharacterId, RuntimeActorSnapshot>
}

export const createGameRuntime = ({ viewport: initialViewport = DEFAULT_VIEWPORT }: CreateGameRuntimeOptions = {}): GameRuntime => {
  let elapsedMs = 0
  let movementLocked = false
  let heroPosition = copyPoint(WORLD.heroStart)
  let heroDirection: HeroDirection = 'up'
  let heroPath: Vec2[] = []
  let pendingInteraction: CharacterId | null = null
  let arrivalPending = false
  let viewport = copyPoint(initialViewport)
  let cameraScale = 1
  let camera = updateFollowCamera(
    { x: 0, y: 0 },
    heroPosition,
    effectiveViewport(viewport, cameraScale),
    { x: WORLD.width, y: WORLD.height },
    0,
    true,
  )
  let roomId = roomForPoint(heroPosition)
  const npcs = initialNpcSnapshots()
  let introPath: Vec2[] = []
  let introActive = false
  let introFinished = false
  let introEntry: ActiveIntroEntry | null = null
  let reveal: ActiveReveal | null = null

  const currentMode = (): RuntimeMode => {
    if (reveal !== null && !reveal.finished) return reveal.isFinalReveal ? 'reveal-final' : 'reveal'
    if (introEntry !== null && !introEntry.finished) return 'intro-entry'
    if (introActive) return 'intro-exit'
    if (heroPath.length > 0 || arrivalPending) return 'moving'
    return 'idle'
  }

  const revealSnapshot = (): RuntimeRevealSnapshot | null => {
    if (reveal === null) return null
    const progress = Math.min(1, reveal.elapsedMs / reveal.durationMs)
    return {
      characterId: reveal.characterId,
      isFinalReveal: reveal.isFinalReveal,
      reducedMotion: reveal.reducedMotion,
      progress,
      sample: sampleReveal(progress, reveal.isFinalReveal),
      finished: reveal.finished,
    }
  }

  const introEntrySnapshot = (): RuntimeIntroEntrySnapshot | null => {
    if (introEntry === null) return null
    const progress = Math.min(1, introEntry.elapsedMs / introEntry.durationMs)
    if (introEntry.finished) {
      return {
        progress: 1,
        stage: 'finished',
        gateOpenness: 0,
        reducedMotion: introEntry.reducedMotion,
        finished: true,
      }
    }
    if (progress < INTRO_ENTRY_OPEN_END) {
      return {
        progress,
        stage: 'opening',
        gateOpenness: progress / INTRO_ENTRY_OPEN_END,
        reducedMotion: introEntry.reducedMotion,
        finished: false,
      }
    }
    if (progress < INTRO_ENTRY_CLOSE_START) {
      return {
        progress,
        stage: 'entering',
        gateOpenness: 1,
        reducedMotion: introEntry.reducedMotion,
        finished: false,
      }
    }
    return {
      progress,
      stage: 'closing',
      gateOpenness: 1 - (progress - INTRO_ENTRY_CLOSE_START) / (1 - INTRO_ENTRY_CLOSE_START),
      reducedMotion: introEntry.reducedMotion,
      finished: false,
    }
  }

  const cameraTarget = (): Vec2 => {
    const sampledReveal = revealSnapshot()
    if (sampledReveal !== null && !sampledReveal.finished) {
      const from = WORLD.npcs[sampledReveal.characterId].position
      const gift = WORLD.gifts[sampledReveal.characterId].position
      if (sampledReveal.sample.stage === 'fly') {
        const ratio = sampledReveal.sample.starPositionRatio
        return { x: from.x + (gift.x - from.x) * ratio, y: from.y + (gift.y - from.y) * ratio }
      }
      const ratio = sampledReveal.sample.cameraReturnRatio
      return { x: gift.x + (heroPosition.x - gift.x) * ratio, y: gift.y + (heroPosition.y - gift.y) * ratio }
    }
    if (introEntry !== null && !introEntry.finished) return heroPosition
    if (introActive) return npcs.zhenya.position
    return heroPosition
  }

  const snapshot = (): GameRuntimeSnapshot => ({
    elapsedMs,
    mode: currentMode(),
    movementLocked,
    hero: {
      position: copyPoint(heroPosition),
      direction: heroDirection,
      moving: heroPath.length > 0 || introEntrySnapshot()?.stage === 'entering',
    },
    camera: copyPoint(camera),
    cameraScale,
    viewport: copyPoint(viewport),
    roomId,
    path: heroPath.map(copyPoint),
    pendingInteraction,
    npcs: Object.fromEntries(
      CHARACTER_IDS.map((id) => [id, { ...npcs[id], position: copyPoint(npcs[id].position) }]),
    ) as Record<CharacterId, RuntimeActorSnapshot>,
    introEntry: introEntrySnapshot(),
    reveal: revealSnapshot(),
  })

  const update = (deltaMs: number): GameEvent[] => {
    const events: GameEvent[] = []
    const safeDelta = Math.max(0, deltaMs)
    elapsedMs += safeDelta

    if (introEntry !== null && !introEntry.finished) {
      introEntry.elapsedMs = Math.min(introEntry.durationMs, introEntry.elapsedMs + safeDelta)
      const progress = introEntry.elapsedMs / introEntry.durationMs
      cameraScale = lerp(INTRO_ENTRY_START_SCALE, 1, easeInOut(progress))
      if (progress < INTRO_ENTRY_OPEN_END) {
        heroPosition = copyPoint(INTRO_HERO_START)
      } else if (progress < INTRO_ENTRY_CLOSE_START) {
        const walkingProgress = easeInOut(
          (progress - INTRO_ENTRY_OPEN_END) / (INTRO_ENTRY_CLOSE_START - INTRO_ENTRY_OPEN_END),
        )
        heroPosition = {
          x: lerp(INTRO_HERO_START.x, WORLD.heroStart.x, walkingProgress),
          y: lerp(INTRO_HERO_START.y, WORLD.heroStart.y, walkingProgress),
        }
        heroDirection = 'up'
      } else {
        heroPosition = copyPoint(WORLD.heroStart)
        heroDirection = 'up'
      }
      roomId = roomForPoint(heroPosition)
      if (introEntry.elapsedMs >= introEntry.durationMs) {
        heroPosition = copyPoint(WORLD.heroStart)
        heroDirection = 'up'
        cameraScale = 1
        introEntry.finished = true
        camera = updateFollowCamera(
          camera,
          heroPosition,
          effectiveViewport(viewport, cameraScale),
          { x: WORLD.width, y: WORLD.height },
          0,
          true,
        )
        if (!introEntry.eventEmitted) {
          introEntry.eventEmitted = true
          events.push({ type: 'INTRO_ENTRY_FINISHED' })
        }
      }
    }

    if (heroPath.length > 0 && (introEntry === null || introEntry.finished)) {
      const advanced = advanceAlongPath(heroPosition, heroPath, (HERO_SPEED * safeDelta) / 1000, heroDirection)
      heroPosition = advanced.position
      heroDirection = advanced.direction
      const nextRoom = roomForPoint(heroPosition)
      if (nextRoom !== roomId) {
        roomId = nextRoom
        events.push({ type: 'ROOM_CHANGED', roomId })
      }
    }

    if (heroPath.length === 0 && arrivalPending && pendingInteraction !== null) {
      const characterId = pendingInteraction
      pendingInteraction = null
      arrivalPending = false
      events.push({ type: 'CHARACTER_REACHED', characterId })
    }

    if (introActive) {
      const advanced = advanceAlongPath(npcs.zhenya.position, introPath, (INTRO_SPEED * safeDelta) / 1000, 'up')
      npcs.zhenya.position = advanced.position
      npcs.zhenya.direction = 'up'
      npcs.zhenya.moving = introPath.length > 0
      if (introPath.length === 0) {
        npcs.zhenya.position = copyPoint(WORLD.npcs.zhenya.position)
        npcs.zhenya.moving = false
        introActive = false
        if (!introFinished) {
          introFinished = true
          events.push({ type: 'INTRO_EXIT_FINISHED' })
        }
      }
    }

    if (reveal !== null && !reveal.finished) {
      reveal.elapsedMs = Math.min(reveal.durationMs, reveal.elapsedMs + safeDelta)
      if (reveal.elapsedMs >= reveal.durationMs) {
        reveal.finished = true
        events.push({ type: 'REVEAL_FINISHED', characterId: reveal.characterId })
      }
    }

    camera = updateFollowCamera(
      camera,
      cameraTarget(),
      effectiveViewport(viewport, cameraScale),
      { x: WORLD.width, y: WORLD.height },
      safeDelta,
      reveal?.reducedMotion === true,
    )
    return events
  }

  const requestFloorTarget = (worldPoint: Vec2): RuntimeRequestResult => {
    if (movementLocked) return { accepted: false }
    const gate = WORLD.objects.find(({ id }) => id === 'closed-south-gate')
    const crown = SOUTH_GATE_CROWN_TRIANGLE
    if (
      (gate !== undefined && pointInRect(worldPoint, gate.footprint)) ||
      pointInTriangle(worldPoint, crown.peak, crown.leftShoulder, crown.rightShoulder)
    ) {
      return { accepted: false, event: { type: 'GATE_CLICKED' } }
    }
    const portalTarget = lowerPortalTargetCell(worldPoint, heroPosition)
    const targetCell = portalTarget ?? cellForPoint(worldPoint)
    const nextPath = pathTo(heroPosition, targetCell)
    if (nextPath === null) {
      return { accepted: false, event: { type: 'PATH_BLOCKED', worldPoint: copyPoint(worldPoint) } }
    }
    heroPath = nextPath
    pendingInteraction = null
    arrivalPending = false
    return { accepted: true }
  }

  const requestCharacterInteraction = (characterId: CharacterId): RuntimeRequestResult => {
    if (movementLocked) return { accepted: false }
    const nextPath = pathTo(heroPosition, WORLD.npcs[characterId].interactionCell)
    if (nextPath === null) {
      return {
        accepted: false,
        event: { type: 'PATH_BLOCKED', worldPoint: copyPoint(WORLD.npcs[characterId].position) },
      }
    }
    heroPath = nextPath
    pendingInteraction = characterId
    arrivalPending = true
    return { accepted: true }
  }

  const startIntroEntry = (reducedMotion: boolean): void => {
    if (introEntry !== null) return
    introEntry = {
      elapsedMs: 0,
      durationMs: reducedMotion ? 900 : 1800,
      reducedMotion,
      finished: false,
      eventEmitted: false,
    }
    movementLocked = true
    heroPosition = copyPoint(INTRO_HERO_START)
    heroDirection = 'up'
    heroPath = []
    pendingInteraction = null
    arrivalPending = false
    cameraScale = INTRO_ENTRY_START_SCALE
    roomId = roomForPoint(heroPosition)
    camera = updateFollowCamera(
      camera,
      heroPosition,
      effectiveViewport(viewport, cameraScale),
      { x: WORLD.width, y: WORLD.height },
      0,
      true,
    )
  }

  const startIntroExit = (): void => {
    if (introActive || introFinished || (introEntry !== null && !introEntry.finished)) return
    const navigated = pathTo(npcs.zhenya.position, WORLD.npcs.zhenya.interactionCell)
    if (navigated === null) throw new Error('The accepted intro path is not walkable')
    introPath = [...navigated, copyPoint(WORLD.npcs.zhenya.position)]
    introActive = true
    movementLocked = true
  }

  const startReveal = (characterId: CharacterId, isFinalReveal: boolean, reducedMotion: boolean): void => {
    if (reveal !== null && !reveal.finished) return
    reveal = {
      characterId,
      isFinalReveal,
      reducedMotion,
      elapsedMs: 0,
      durationMs: reducedMotion ? 1400 : 4200,
      finished: false,
    }
    movementLocked = true
    heroPath = []
    pendingInteraction = null
    arrivalPending = false
  }

  const setMovementLocked = (locked: boolean): void => {
    movementLocked = locked
    if (locked) {
      heroPath = []
      pendingInteraction = null
      arrivalPending = false
    }
  }

  const setViewport = (nextViewport: Vec2): void => {
    viewport = { x: Math.max(1, nextViewport.x), y: Math.max(1, nextViewport.y) }
    camera = updateFollowCamera(
      camera,
      cameraTarget(),
      effectiveViewport(viewport, cameraScale),
      { x: WORLD.width, y: WORLD.height },
      0,
      true,
    )
  }

  return {
    update,
    requestFloorTarget,
    requestCharacterInteraction,
    startIntroEntry,
    startIntroExit,
    startReveal,
    setMovementLocked,
    setViewport,
    snapshot,
  }
}
