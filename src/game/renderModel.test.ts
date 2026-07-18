import { describe, expect, it } from 'vitest'
import {
  HOVER_GLOW,
  buildRenderCommands,
  buildRenderList,
  sampleCompanionFrame,
  sampleCompanionHearts,
  sampleHeroFrame,
  sampleNpcFrame,
  sampleReveal,
} from './renderModel'
import { WORLD } from './world'

describe('buildRenderList', () => {
  it('locks the approved literal golden hover color', () => {
    expect(HOVER_GLOW).toBe('#f3ce78')
  })

  it('filters baked art and orders background, prop, depth-sorted actors, foreground, and effects', () => {
    expect(
      buildRenderList([
        { id: 'spark', layer: 'effect', bottomY: 0 },
        { id: 'library-cluster', visualMode: 'baked', bottomY: 650 },
        { id: 'ksyusha', layer: 'actor', bottomY: 820 },
        { id: 'closed-south-gate', visualMode: 'foreground', bottomY: 1900 },
        { id: 'castle-base', layer: 'background', bottomY: 0 },
        { id: 'hall-table', visualMode: 'prop', bottomY: 620 },
        { id: 'fry', layer: 'actor', bottomY: 700 },
      ]),
    ).toEqual(['castle-base', 'hall-table', 'fry', 'ksyusha', 'closed-south-gate', 'spark'])
  })

  it('depth-sorts seated companions with the other actors', () => {
    expect(buildRenderList([
      { id: 'castle-base', layer: 'background', bottomY: 0 },
      { id: 'companion-kapuchinator', layer: 'actor', bottomY: 425 },
      { id: 'zhenya', layer: 'actor', bottomY: 430 },
      { id: 'companion-pashtet', layer: 'actor', bottomY: 425 },
    ])).toEqual(['castle-base', 'companion-kapuchinator', 'companion-pashtet', 'zhenya'])
  })

  it('keeps the unwanted wall panels out of the production render list', () => {
    expect(buildRenderList([
      { id: 'castle-base', layer: 'background', bottomY: 0 },
      ...WORLD.objects.map(({ id, visualMode, worldPosition }) => ({ id, visualMode, bottomY: worldPosition.y })),
    ])).toEqual([
      'castle-base',
      'hall-throne-plant-west',
      'hall-throne-plant-east',
      'hall-table',
      'closed-south-gate',
    ])
  })

  it('carries the exact approved glow only on a hovered character command', () => {
    const commands = buildRenderCommands([
      { id: 'fry', layer: 'actor', bottomY: 700, hovered: true },
      { id: 'panda', layer: 'actor', bottomY: 600, hovered: false },
    ])
    expect(commands.find(({ id }) => id === 'fry')?.glow).toBe(HOVER_GLOW)
    expect(commands.find(({ id }) => id === 'panda')?.glow).toBeNull()
  })
})

describe('animation frame sampling', () => {
  it('raises and fades seven normal companion hearts', () => {
    const start = sampleCompanionHearts(0, false)
    const middle = sampleCompanionHearts(0.5, false)
    expect(start).toHaveLength(7)
    expect(middle).toHaveLength(7)
    expect(middle[0].y).toBeLessThan(start[0].y)
    expect(middle[0].alpha).toBeLessThan(start[0].alpha)
    expect(sampleCompanionHearts(1, false)).toEqual([])
  })

  it('keeps reduced-motion hearts in a fixed constellation', () => {
    const first = sampleCompanionHearts(0.1, true)
    const later = sampleCompanionHearts(0.8, true)
    expect(later.map(({ x, y }) => ({ x, y }))).toEqual(first.map(({ x, y }) => ({ x, y })))
    expect(first.every(({ alpha }) => alpha === 1)).toBe(true)
  })

  it('samples slow offset rat idles, petted reactions and reduced motion without changing anchors', () => {
    expect([0, 400, 800, 1200, 1600, 2000, 2400, 2800, 3200].map((time) =>
      sampleCompanionFrame(time, 'kapuchinator', false, false).frameId,
    )).toEqual([
      'kapuchinator-idle-0',
      'kapuchinator-idle-0',
      'kapuchinator-idle-1',
      'kapuchinator-idle-0',
      'kapuchinator-idle-2',
      'kapuchinator-idle-0',
      'kapuchinator-idle-3',
      'kapuchinator-idle-0',
      'kapuchinator-idle-0',
    ])
    expect(sampleCompanionFrame(0, 'pashtet', false, false).frameId).toBe('pashtet-idle-1')
    expect(sampleCompanionFrame(0, 'kapuchinator', true, false).frameId).toBe('kapuchinator-petted')
    expect(sampleCompanionFrame(1600, 'pashtet', false, true).frameId).toBe('pashtet-idle-0')
    expect(sampleCompanionFrame(1600, 'pashtet', true, true).frameId).toBe('pashtet-petted')
  })

  it('selects four directional walk frames over 360ms and two idle frames over 1200ms', () => {
    expect([0, 90, 180, 270, 360].map((time) => sampleHeroFrame(time, true, 'left').frameId)).toEqual([
      'left-walk-0',
      'left-walk-1',
      'left-walk-2',
      'left-walk-3',
      'left-walk-0',
    ])
    expect([0, 600, 1200].map((time) => sampleHeroFrame(time, false, 'up').frameId)).toEqual([
      'up-idle-0',
      'up-idle-1',
      'up-idle-0',
    ])
  })

  it('selects one of four real idle or reaction frames for every regular NPC', () => {
    for (const id of ['panda', 'lena', 'jessie', 'zhenya'] as const) {
      expect(sampleNpcFrame(750, false, id)).toEqual({ assetId: id, frameId: 'idle-3' })
      expect(sampleNpcFrame(250, true, id)).toEqual({ assetId: id, frameId: 'talk-1' })
    }
  })

  it('keeps Fry on the three aligned idle poses while preserving all talking frames', () => {
    expect([0, 250, 500, 750, 1000].map((time) => sampleNpcFrame(time, false, 'fry').frameId)).toEqual([
      'idle-1',
      'idle-2',
      'idle-3',
      'idle-2',
      'idle-1',
    ])
    expect([0, 250, 500, 750, 1000].map((time) => sampleNpcFrame(time, true, 'fry').frameId)).toEqual([
      'talk-0',
      'talk-1',
      'talk-2',
      'talk-3',
      'talk-0',
    ])
  })
})

describe('sampleReveal', () => {
  it.each([
    [0, 'fly'],
    [0.21999, 'fly'],
    [0.22, 'lift'],
    [0.47999, 'lift'],
    [0.48, 'burst'],
    [0.71999, 'burst'],
    [0.72, 'label'],
    [0.87999, 'label'],
    [0.88, 'return'],
    [1, 'return'],
  ] as const)('maps progress %s to %s', (progress, stage) => {
    expect(sampleReveal(progress, false).stage).toBe(stage)
  })

  it('clamps progress and exposes every ordinary timeline value', () => {
    expect(sampleReveal(-1, false).progress).toBe(0)
    const burst = sampleReveal(0.5, false)
    expect(burst.stage).toBe('burst')
    expect(burst.starPositionRatio).toBe(1)
    expect(burst.giftLift).toBeGreaterThan(0)
    expect(burst.darknessAlpha).toBeLessThan(1)
    expect(burst.burstAlpha).toBeGreaterThan(0)
    const completed = sampleReveal(2, false)
    expect(completed.progress).toBe(1)
    expect(completed.burstAlpha).toBe(0)
  })

  it('adds castle lights, five orbiting lights, petals, and confetti only for the final reveal', () => {
    const ordinary = sampleReveal(0.8, false)
    expect(ordinary.castleLightAlpha).toBe(0)
    expect(ordinary.orbitLights).toEqual([])
    expect(ordinary.petalAlpha).toBe(0)
    expect(ordinary.confettiAlpha).toBe(0)

    const finale = sampleReveal(0.8, true)
    expect(finale.celebrationAlpha).toBeGreaterThan(0)
    expect(finale.castleLightAlpha).toBeGreaterThan(0)
    expect(finale.orbitLights).toHaveLength(5)
    expect(new Set(finale.orbitLights.map(({ color }) => color))).toHaveLength(5)
    expect(finale.petalAlpha).toBeGreaterThan(0)
    expect(finale.confettiAlpha).toBeGreaterThan(0)
  })
})
