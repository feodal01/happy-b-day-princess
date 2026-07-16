import { describe, expect, it } from 'vitest'
import { createGameRuntime, type GameEvent, type GameRuntime } from './runtime'
import { WORLD } from './world'

const runFrames = (runtime: GameRuntime, count: number, events: GameEvent[]): void => {
  for (let frame = 0; frame < count; frame += 1) events.push(...runtime.update(16))
}

const runUntil = (
  runtime: GameRuntime,
  events: GameEvent[],
  predicate: () => boolean,
  maximumFrames = 4_000,
): void => {
  for (let frame = 0; frame < maximumFrames && !predicate(); frame += 1) events.push(...runtime.update(16))
  expect(predicate()).toBe(true)
}

describe('createGameRuntime movement', () => {
  it('walks across rooms and emits CHARACTER_REACHED exactly once on arrival', () => {
    const runtime = createGameRuntime()
    const events: GameEvent[] = []

    expect(runtime.requestCharacterInteraction('panda')).toEqual({ accepted: true })
    expect(runtime.snapshot().pendingInteraction).toBe('panda')
    expect(runtime.snapshot().path.length).toBeGreaterThan(1)
    expect(events).toEqual([])

    runFrames(runtime, 1, events)
    expect(events).not.toContainEqual({ type: 'CHARACTER_REACHED', characterId: 'panda' })
    runUntil(runtime, events, () => events.some((event) => event.type === 'CHARACTER_REACHED'))

    expect(runtime.snapshot().hero.position).toEqual({
      x: WORLD.npcs.panda.interactionCell.x * WORLD.cellSize + WORLD.cellSize / 2,
      y: WORLD.npcs.panda.interactionCell.y * WORLD.cellSize + WORLD.cellSize / 2,
    })
    expect(events.filter((event) => event.type === 'CHARACTER_REACHED')).toEqual([
      { type: 'CHARACTER_REACHED', characterId: 'panda' },
    ])
    runFrames(runtime, 120, events)
    expect(events.filter((event) => event.type === 'CHARACTER_REACHED')).toHaveLength(1)
  })

  it('replaces the path and pending interaction on a second request', () => {
    const runtime = createGameRuntime()
    runtime.requestCharacterInteraction('panda')
    const firstPath = runtime.snapshot().path
    expect(runtime.snapshot().pendingInteraction).toBe('panda')

    runtime.requestCharacterInteraction('lena')
    expect(runtime.snapshot().pendingInteraction).toBe('lena')
    expect(runtime.snapshot().path).not.toEqual(firstPath)
    expect(runtime.snapshot().path.at(-1)).toEqual({
      x: WORLD.npcs.lena.interactionCell.x * WORLD.cellSize + WORLD.cellSize / 2,
      y: WORLD.npcs.lena.interactionCell.y * WORLD.cellSize + WORLD.cellSize / 2,
    })

    expect(runtime.requestFloorTarget({ x: 1900, y: 1650 })).toEqual({ accepted: true })
    expect(runtime.snapshot().pendingInteraction).toBeNull()
  })

  it('leaves the hero unchanged and reports one blocked point immediately', () => {
    const runtime = createGameRuntime()
    const before = runtime.snapshot().hero.position
    const point = { x: WORLD.tableCenter.x, y: WORLD.tableCenter.y }

    expect(runtime.requestFloorTarget(point)).toEqual({
      accepted: false,
      event: { type: 'PATH_BLOCKED', worldPoint: point },
    })
    expect(runtime.snapshot().hero.position).toEqual(before)
    expect(runtime.snapshot().path).toEqual([])
  })

  it.each([
    ['door-winter-garden', { x: 992, y: 1041 }],
    ['door-winter-garden', { x: 992, y: 1163 }],
    ['door-fireplace', { x: 2208, y: 1041 }],
    ['door-fireplace', { x: 2208, y: 1163 }],
  ] as const)('accepts a click on the painted edge of %s', (_id, point) => {
    const runtime = createGameRuntime()
    expect(runtime.requestFloorTarget(point)).toEqual({ accepted: true })
    expect(runtime.snapshot().path.length).toBeGreaterThan(1)
  })

  it('does not snap a blocked furniture click to nearby floor', () => {
    const runtime = createGameRuntime()
    const point = { x: 2800, y: 1100 }
    expect(runtime.requestFloorTarget(point)).toEqual({
      accepted: false,
      event: { type: 'PATH_BLOCKED', worldPoint: point },
    })
  })

  it('reports the permanently closed south gate without creating a path', () => {
    const runtime = createGameRuntime()
    for (const point of [
      { x: 1600, y: 1680 },
      { x: 1600, y: 1900 },
    ]) {
      expect(runtime.requestFloorTarget(point)).toEqual({
        accepted: false,
        event: { type: 'GATE_CLICKED' },
      })
    }
    expect(runtime.snapshot().path).toEqual([])
  })

  it('uses the painted crown triangle for gate clicks instead of its stepped collision boxes', () => {
    const insideTriangle = createGameRuntime()
    expect(insideTriangle.requestFloorTarget({ x: 1536, y: 1748 })).toEqual({
      accepted: false,
      event: { type: 'GATE_CLICKED' },
    })

    const outsideTriangle = createGameRuntime()
    const steppedOnlyPoint = { x: 1585, y: 1667 }
    expect(outsideTriangle.requestFloorTarget(steppedOnlyPoint)).toEqual({
      accepted: false,
      event: { type: 'PATH_BLOCKED', worldPoint: steppedOnlyPoint },
    })
    const oldBroadCorner = createGameRuntime()
    expect(oldBroadCorner.requestFloorTarget({ x: 1540, y: 1670 })).toEqual({ accepted: true })
  })

  it('rejects floor and character requests while movement is locked', () => {
    const runtime = createGameRuntime()
    runtime.setMovementLocked(true)
    expect(runtime.requestFloorTarget({ x: 1900, y: 1650 })).toEqual({ accepted: false })
    expect(runtime.requestCharacterInteraction('fry')).toEqual({ accepted: false })
    expect(runtime.snapshot().path).toEqual([])
    expect(runtime.snapshot().pendingInteraction).toBeNull()
  })

  it('emits stable room identifiers only when the hero crosses a room boundary', () => {
    const runtime = createGameRuntime()
    const events: GameEvent[] = []
    runtime.requestCharacterInteraction('panda')
    runUntil(runtime, events, () => events.some((event) => event.type === 'CHARACTER_REACHED'))
    expect(events.filter((event) => event.type === 'ROOM_CHANGED')).toEqual([
      { type: 'ROOM_CHANGED', roomId: 'library' },
    ])
    expect(runtime.snapshot().roomId).toBe('library')
  })
})

describe('createGameRuntime cut scenes', () => {
  it('exposes the accepted entry cutscene command', () => {
    expect(createGameRuntime()).toHaveProperty('startIntroEntry', expect.any(Function))
  })

  it('opens the south gate and visibly walks Ksyusha into the hall with a soft camera zoom', () => {
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    runtime.startIntroEntry(false)
    const initial = runtime.snapshot()

    expect(initial).toMatchObject({
      mode: 'intro-entry',
      movementLocked: true,
      hero: { position: { x: 1600, y: 2144 }, direction: 'up', moving: false },
      cameraScale: 0.88,
      introEntry: { stage: 'opening', progress: 0, gateOpenness: 0, finished: false },
    })
    expect(runtime.requestFloorTarget(WORLD.heroStart)).toEqual({ accepted: false })
    expect(runtime.requestCharacterInteraction('fry')).toEqual({ accepted: false })

    runtime.update(300)
    const opened = runtime.snapshot()
    expect(opened.introEntry?.progress).toBeGreaterThan(0)
    expect(opened.introEntry?.gateOpenness).toBeGreaterThan(0)
    expect(opened.cameraScale).toBeGreaterThan(0.88)
    expect(opened.cameraScale).toBeLessThan(1)

    runtime.update(650)
    const entering = runtime.snapshot()
    expect(entering.introEntry).toMatchObject({ stage: 'entering', gateOpenness: 1, finished: false })
    expect(entering.hero.moving).toBe(true)
    expect(entering.hero.position.y).toBeLessThan(2144)
    expect(entering.hero.position.y).toBeGreaterThan(WORLD.heroStart.y)

    const progressBeforeRepeat = entering.introEntry?.progress
    runtime.startIntroEntry(false)
    expect(runtime.snapshot().introEntry?.progress).toBe(progressBeforeRepeat)
  })

  it('keeps Ksyusha clear of the closed gate crown and intro Zhenya', () => {
    const runtime = createGameRuntime()
    const snapshot = runtime.snapshot()
    const hero = snapshot.hero.position
    const zhenya = snapshot.npcs.zhenya.position

    expect(hero).toEqual({ x: 1600, y: 1648 })
    expect(Math.abs(hero.x - zhenya.x) >= 102 || Math.abs(hero.y - zhenya.y) >= 136).toBe(true)

    runtime.startIntroEntry(false)
    const outside = runtime.snapshot().hero.position
    expect(outside.y).toBeGreaterThan(2000)
    expect(outside.y).toBeGreaterThan(1818 + 135)
  })

  it('closes the gate before finishing entry exactly once at the normal exploration anchor', () => {
    for (const reducedMotion of [false, true]) {
      const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
      const events: GameEvent[] = []
      runtime.startIntroEntry(reducedMotion)
      runUntil(runtime, events, () => events.some((event) => event.type === 'INTRO_ENTRY_FINISHED'))

      expect(runtime.snapshot()).toMatchObject({
        mode: 'idle',
        movementLocked: true,
        hero: { position: WORLD.heroStart, direction: 'up', moving: false },
        camera: { x: 960, y: 1280 },
        cameraScale: 1,
        introEntry: { stage: 'finished', progress: 1, gateOpenness: 0, finished: true, reducedMotion },
      })
      expect(events.filter((event) => event.type === 'INTRO_ENTRY_FINISHED')).toEqual([
        { type: 'INTRO_ENTRY_FINISHED' },
      ])
      runFrames(runtime, 120, events)
      expect(events.filter((event) => event.type === 'INTRO_ENTRY_FINISHED')).toHaveLength(1)
    }
  })

  it('finishes the intro only when Zhenya reaches his exact throne anchor', () => {
    const runtime = createGameRuntime()
    const events: GameEvent[] = []
    expect(runtime.snapshot().npcs.zhenya.position).not.toEqual(WORLD.npcs.zhenya.position)

    runtime.startIntroExit()
    runFrames(runtime, 1, events)
    expect(events).not.toContainEqual({ type: 'INTRO_EXIT_FINISHED' })
    runUntil(runtime, events, () => events.some((event) => event.type === 'INTRO_EXIT_FINISHED'))

    expect(runtime.snapshot().npcs.zhenya.position).toEqual(WORLD.npcs.zhenya.position)
    expect(events.filter((event) => event.type === 'INTRO_EXIT_FINISHED')).toEqual([{ type: 'INTRO_EXIT_FINISHED' }])
    runFrames(runtime, 120, events)
    expect(events.filter((event) => event.type === 'INTRO_EXIT_FINISHED')).toHaveLength(1)
  })

  it('finishes an ordinary and reduced-motion reveal exactly once with the same character id', () => {
    for (const reducedMotion of [false, true]) {
      const runtime = createGameRuntime()
      const events: GameEvent[] = []
      runtime.startReveal('jessie', false, reducedMotion)
      expect(runtime.snapshot().reveal).toMatchObject({ characterId: 'jessie', isFinalReveal: false, progress: 0 })

      runFrames(runtime, 1, events)
      expect(events).not.toContainEqual({ type: 'REVEAL_FINISHED', characterId: 'jessie' })
      runUntil(runtime, events, () => events.some((event) => event.type === 'REVEAL_FINISHED'))
      expect(events.filter((event) => event.type === 'REVEAL_FINISHED')).toEqual([
        { type: 'REVEAL_FINISHED', characterId: 'jessie' },
      ])
      expect(runtime.snapshot().reveal?.sample.stage).toBe('return')
      expect(runtime.snapshot().reveal?.progress).toBe(1)
      runFrames(runtime, 120, events)
      expect(events.filter((event) => event.type === 'REVEAL_FINISHED')).toHaveLength(1)
    }
  })

  it('exposes the fifth celebration as reveal-final for browser observation', () => {
    const runtime = createGameRuntime()
    runtime.startReveal('panda', true, false)
    expect(runtime.snapshot().mode).toBe('reveal-final')

    const ordinary = createGameRuntime()
    ordinary.startReveal('panda', false, false)
    expect(ordinary.snapshot().mode).toBe('reveal')
  })
})

describe('createGameRuntime viewport', () => {
  it('reclamps camera without changing hero, path, or pending interaction', () => {
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    runtime.requestCharacterInteraction('fry')
    runFrames(runtime, 20, [])
    const before = runtime.snapshot()

    runtime.setViewport({ x: 2000, y: 1000 })
    const after = runtime.snapshot()
    expect(after.camera).not.toEqual(before.camera)
    expect(after.hero).toEqual(before.hero)
    expect(after.path).toEqual(before.path)
    expect(after.pendingInteraction).toBe(before.pendingInteraction)
    expect(after.viewport).toEqual({ x: 2000, y: 1000 })
    expect(after.camera.x).toBeLessThanOrEqual(1200)
    expect(after.camera.y).toBeLessThanOrEqual(1000)
  })
})
