export interface Cell {
  x: number
  y: number
}

export interface WalkGrid {
  width: number
  height: number
  blocked: ReadonlySet<string>
}

const NEIGHBOR_OFFSETS: readonly Cell[] = [
  { x: 0, y: -1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
]

const cellKey = ({ x, y }: Cell): string => `${x},${y}`

const isWalkable = (grid: WalkGrid, cell: Cell): boolean =>
  Number.isInteger(cell.x) &&
  Number.isInteger(cell.y) &&
  cell.x >= 0 &&
  cell.x < grid.width &&
  cell.y >= 0 &&
  cell.y < grid.height &&
  !grid.blocked.has(cellKey(cell))

const neighbors = (cell: Cell): Cell[] =>
  NEIGHBOR_OFFSETS.map(({ x, y }) => ({ x: cell.x + x, y: cell.y + y }))

export const createGrid = (width: number, height: number, blocked: readonly Cell[] = []): WalkGrid => ({
  width,
  height,
  blocked: new Set(blocked.map(cellKey)),
})

export function findPath(grid: WalkGrid, start: Cell, goal: Cell): Cell[] | null {
  if (!isWalkable(grid, start) || !isWalkable(grid, goal)) return null

  const startKey = cellKey(start)
  const goalKey = cellKey(goal)
  const visited = new Map<string, Cell | null>([[startKey, null]])
  const queue: Cell[] = [start]

  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index]
    if (cellKey(current) === goalKey) break

    for (const next of neighbors(current)) {
      const nextKey = cellKey(next)
      if (!isWalkable(grid, next) || visited.has(nextKey)) continue
      visited.set(nextKey, current)
      queue.push(next)
    }
  }

  if (!visited.has(goalKey)) return null

  const path: Cell[] = []
  let cursor: Cell | null = goal
  while (cursor !== null) {
    path.push(cursor)
    cursor = visited.get(cellKey(cursor)) ?? null
  }
  return path.reverse()
}

export function findInteractionPath(grid: WalkGrid, start: Cell, occupied: Cell): Cell[] | null {
  let shortest: Cell[] | null = null

  for (const candidate of neighbors(occupied)) {
    const path = findPath(grid, start, candidate)
    if (path !== null && (shortest === null || path.length < shortest.length)) shortest = path
  }

  return shortest
}
