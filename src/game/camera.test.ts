import { describe, expect, it } from 'vitest'
import { screenToWorld, updateFollowCamera } from './camera'

describe('screenToWorld', () => {
  it('undoes viewport scale and adds the camera origin', () => {
    expect(screenToWorld({ x: 240, y: 160 }, { x: 100, y: 50 }, 2)).toEqual({ x: 220, y: 130 })
  })
})

describe('updateFollowCamera', () => {
  const viewport = { x: 1280, y: 720 }
  const world = { x: 3200, y: 2000 }

  it('never exposes space outside the world', () => {
    expect(updateFollowCamera({ x: 100, y: 100 }, { x: 0, y: 0 }, viewport, world, 16, true)).toEqual({ x: 0, y: 0 })
    expect(updateFollowCamera({ x: 100, y: 100 }, { x: 3200, y: 2000 }, viewport, world, 16, true)).toEqual({
      x: 1920,
      y: 1280,
    })
    expect(
      updateFollowCamera({ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 4000, y: 2400 }, world, 16, true),
    ).toEqual({ x: 0, y: 0 })

    const afterViewportGrowth = updateFollowCamera(
      { x: 1920, y: 1280 },
      { x: 3200, y: 2000 },
      { x: 2000, y: 1000 },
      world,
      16,
      false,
    )
    expect(afterViewportGrowth.x).toBeLessThanOrEqual(1200)
    expect(afterViewportGrowth.y).toBeLessThanOrEqual(1000)
  })

  it('snaps with reduced motion and otherwise approaches without overshooting', () => {
    const target = { x: 1600, y: 1000 }
    expect(updateFollowCamera({ x: 0, y: 0 }, target, viewport, world, 140, true)).toEqual({ x: 960, y: 640 })

    const ordinary = updateFollowCamera({ x: 0, y: 0 }, target, viewport, world, 140, false)
    expect(ordinary).toEqual({ x: 480, y: 320 })
    expect(ordinary.x).toBeGreaterThan(0)
    expect(ordinary.x).toBeLessThan(960)
    expect(ordinary.y).toBeGreaterThan(0)
    expect(ordinary.y).toBeLessThan(640)
  })
})
