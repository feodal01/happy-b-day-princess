import { describe, expect, it } from 'vitest'
import { createGrid, findInteractionPath, findPath } from './navigation'

describe('findPath', () => {
  it('routes around blocked furniture', () => {
    const grid = createGrid(7, 5, [{ x: 3, y: 1 }, { x: 3, y: 2 }, { x: 3, y: 3 }])
    const path = findPath(grid, { x: 1, y: 2 }, { x: 5, y: 2 })
    expect(path?.at(0)).toEqual({ x: 1, y: 2 })
    expect(path?.at(-1)).toEqual({ x: 5, y: 2 })
    expect(path).not.toContainEqual({ x: 3, y: 2 })
  })

  it('returns null for an unreachable target', () => {
    const grid = createGrid(3, 3, [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }])
    expect(findPath(grid, { x: 1, y: 0 }, { x: 1, y: 2 })).toBeNull()
  })

  it('ends beside a character instead of inside its blocked cell', () => {
    const grid = createGrid(5, 5, [{ x: 3, y: 2 }])
    const path = findInteractionPath(grid, { x: 0, y: 2 }, { x: 3, y: 2 })
    expect(path?.at(-1)).toEqual({ x: 2, y: 2 })
  })

  it('keeps the documented up-first tied route and cardinal continuity', () => {
    const grid = createGrid(5, 5, [{ x: 2, y: 2 }])
    const path = findPath(grid, { x: 1, y: 2 }, { x: 3, y: 2 })

    expect(path).toEqual([
      { x: 1, y: 2 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 3, y: 2 },
    ])
    for (let index = 1; index < (path?.length ?? 0); index += 1) {
      const previous = path![index - 1]
      const current = path![index]
      expect(Math.abs(current.x - previous.x) + Math.abs(current.y - previous.y)).toBe(1)
    }
  })
})
