import type { Vec2 } from './geometry'

export const screenToWorld = (screen: Vec2, camera: Vec2, scale: number): Vec2 => ({
  x: screen.x / scale + camera.x,
  y: screen.y / scale + camera.y,
})

export const updateFollowCamera = (
  current: Vec2,
  target: Vec2,
  viewport: Vec2,
  world: Vec2,
  deltaMs: number,
  reducedMotion: boolean,
): Vec2 => {
  const maximum = {
    x: Math.max(0, world.x - viewport.x),
    y: Math.max(0, world.y - viewport.y),
  }
  const desired = {
    x: Math.max(0, Math.min(maximum.x, target.x - viewport.x / 2)),
    y: Math.max(0, Math.min(maximum.y, target.y - viewport.y / 2)),
  }
  if (reducedMotion) return desired
  const alpha = 1 - Math.pow(0.5, deltaMs / 140)
  return {
    x: Math.max(0, Math.min(maximum.x, current.x + (desired.x - current.x) * alpha)),
    y: Math.max(0, Math.min(maximum.y, current.y + (desired.y - current.y) * alpha)),
  }
}
