import type { CharacterId } from '../quest/types'
import { updateFollowCamera } from './camera'
import type { Vec2 } from './geometry'
import { findPath, type Cell } from './navigation'
import { sampleReveal, type HeroDirection, type RevealSample } from './renderModel'
import { WORLD, type RoomId } from './world'

export type RuntimeMode = 'idle' | 'moving' | 'intro-exit' | 'reveal' | 'reveal-final'

export type GameEvent =
  | { type: 'CHARACTER_REACHED'; characterId: CharacterId }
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

export interface GameRuntimeSnapshot {
  elapsedMs: number
  mode: RuntimeMode
  movementLocked: boolean
  hero: RuntimeActorSnapshot
  camera: Vec2
  viewport: Vec2
  roomId: RoomId
  path: readonly Vec2[]
  pendingInteraction: CharacterId | null
  npcs: Readonly<Record<CharacterId, RuntimeActorSnapshot>>
  reveal: RuntimeRevealSnapshot | null
}

export interface GameRuntime {
  update(deltaMs: number): GameEvent[]
  requestFloorTarget(worldPoint: Vec2): RuntimeRequestResult
  requestCharacterInteraction(characterId: CharacterId): RuntimeRequestResult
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

const HERO_SPEED = 340
const INTRO_SPEED = 390
const INTRO_ZHENYA_START = { x: 1600, y: 1600 } as const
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

const roomForPoint = (point: Vec2): RoomId => {
  for (const [roomId, bounds] of Object.entries(WORLD.rooms) as [RoomId, (typeof WORLD.rooms)[RoomId]][]) {
    if (pointInRect(point, bounds)) return roomId
  }
  return 'grand-hall'
}

const copyPoint = ({ x, y }: Vec2): Vec2 => ({ x, y })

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
  let camera = updateFollowCamera(
    { x: 0, y: 0 },
    heroPosition,
    viewport,
    { x: WORLD.width, y: WORLD.height },
    0,
    true,
  )
  let roomId = roomForPoint(heroPosition)
  const npcs = initialNpcSnapshots()
  let introPath: Vec2[] = []
  let introActive = false
  let introFinished = false
  let reveal: ActiveReveal | null = null

  const currentMode = (): RuntimeMode => {
    if (reveal !== null && !reveal.finished) return reveal.isFinalReveal ? 'reveal-final' : 'reveal'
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
      moving: heroPath.length > 0,
    },
    camera: copyPoint(camera),
    viewport: copyPoint(viewport),
    roomId,
    path: heroPath.map(copyPoint),
    pendingInteraction,
    npcs: Object.fromEntries(
      CHARACTER_IDS.map((id) => [id, { ...npcs[id], position: copyPoint(npcs[id].position) }]),
    ) as Record<CharacterId, RuntimeActorSnapshot>,
    reveal: revealSnapshot(),
  })

  const update = (deltaMs: number): GameEvent[] => {
    const events: GameEvent[] = []
    const safeDelta = Math.max(0, deltaMs)
    elapsedMs += safeDelta

    if (heroPath.length > 0) {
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
      viewport,
      { x: WORLD.width, y: WORLD.height },
      safeDelta,
      reveal?.reducedMotion === true,
    )
    return events
  }

  const requestFloorTarget = (worldPoint: Vec2): RuntimeRequestResult => {
    if (movementLocked) return { accepted: false }
    const gate = WORLD.objects.find(({ id }) => id === 'closed-south-gate')
    if (gate !== undefined && pointInRect(worldPoint, gate.footprint)) {
      return { accepted: false, event: { type: 'GATE_CLICKED' } }
    }
    const nextPath = pathTo(heroPosition, cellForPoint(worldPoint))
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

  const startIntroExit = (): void => {
    if (introActive || introFinished) return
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
      viewport,
      { x: WORLD.width, y: WORLD.height },
      0,
      true,
    )
  }

  return {
    update,
    requestFloorTarget,
    requestCharacterInteraction,
    startIntroExit,
    startReveal,
    setMovementLocked,
    setViewport,
    snapshot,
  }
}
