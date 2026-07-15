import type { CharacterId } from '../quest/types'
import type { Anchor, Rect, Size, Vec2 } from './geometry'
import { createGrid, type Cell, type WalkGrid } from './navigation'

export const WORLD_WIDTH = 3200
export const WORLD_HEIGHT = 2000
export const CELL_SIZE = 32

export type RoomId =
  | 'library'
  | 'winter-garden'
  | 'throne-room'
  | 'grand-hall'
  | 'mirror-gallery'
  | 'fireplace-room'

export type PortalId =
  | 'door-library'
  | 'door-winter-garden'
  | 'door-throne'
  | 'door-mirror-gallery'
  | 'door-fireplace'

export interface PortalDefinition {
  id: PortalId
  connectedRooms: readonly [RoomId, RoomId]
  orientation: 'horizontal' | 'vertical'
  wallCoordinate: number
  from: number
  to: number
}

export interface SouthEntranceDefinition {
  id: 'south-entrance'
  roomId: 'grand-hall'
  orientation: 'horizontal'
  wallCoordinate: number
  from: number
  to: number
  open: false
}

export type VisualMode = 'baked' | 'prop' | 'foreground'
export type DepthPolicy = 'never-draw' | 'before-actors' | 'after-actors'

export type CastlePropFrameId =
  | 'hall-table'
  | 'throne-pair'
  | 'library-cluster'
  | 'winter-garden-cluster'
  | 'mirror-gallery-cluster'
  | 'fireplace-seating'
  | 'column-pair'
  | 'gallery-sofa'
  | 'display-cabinet'
  | 'plant-cluster'
  | 'fountain'
  | 'candle-cluster'
  | 'foreground-wall-cap-west'
  | 'interior-double-door'
  | 'foreground-wall-cap-east'
  | 'closed-south-gate'

export interface WorldObject {
  id: string
  roomId: RoomId
  visualMode: VisualMode
  assetFrameId: CastlePropFrameId
  worldPosition: Vec2
  anchor: Anchor
  drawSize: Size
  footprint: Rect
  depthPolicy: DepthPolicy
}

export interface NpcDefinition {
  characterId: CharacterId
  roomId: Exclude<RoomId, 'grand-hall'>
  position: Vec2
  cell: Cell
  interactionCell: Cell
}

export interface GiftDefinition {
  characterId: CharacterId
  position: Vec2
}

export interface WorldDefinition {
  width: number
  height: number
  cellSize: number
  rooms: Readonly<Record<RoomId, Rect>>
  portals: readonly PortalDefinition[]
  southEntrance: SouthEntranceDefinition
  heroStart: Vec2
  tableCenter: Vec2
  interactionRadius: number
  npcs: Readonly<Record<CharacterId, NpcDefinition>>
  gifts: Readonly<Record<CharacterId, GiftDefinition>>
  objects: readonly WorldObject[]
  grid: WalkGrid
}

const ROOMS = {
  library: { x: 0, y: 0, width: 992, height: 740 },
  'winter-garden': { x: 0, y: 740, width: 992, height: 1260 },
  'throne-room': { x: 992, y: 0, width: 1216, height: 620 },
  'grand-hall': { x: 992, y: 620, width: 1216, height: 1380 },
  'mirror-gallery': { x: 2208, y: 0, width: 992, height: 740 },
  'fireplace-room': { x: 2208, y: 740, width: 992, height: 1260 },
} as const satisfies Readonly<Record<RoomId, Rect>>

const PORTALS = [
  {
    id: 'door-library',
    connectedRooms: ['library', 'grand-hall'],
    orientation: 'vertical',
    wallCoordinate: 992,
    from: 620,
    to: 718,
  },
  {
    id: 'door-winter-garden',
    connectedRooms: ['winter-garden', 'grand-hall'],
    orientation: 'vertical',
    wallCoordinate: 992,
    from: 1068,
    to: 1164,
  },
  {
    id: 'door-throne',
    connectedRooms: ['throne-room', 'grand-hall'],
    orientation: 'horizontal',
    wallCoordinate: 620,
    from: 1490,
    to: 1710,
  },
  {
    id: 'door-mirror-gallery',
    connectedRooms: ['mirror-gallery', 'grand-hall'],
    orientation: 'vertical',
    wallCoordinate: 2208,
    from: 620,
    to: 718,
  },
  {
    id: 'door-fireplace',
    connectedRooms: ['fireplace-room', 'grand-hall'],
    orientation: 'vertical',
    wallCoordinate: 2208,
    from: 1068,
    to: 1164,
  },
] as const satisfies readonly PortalDefinition[]

const FRAME_ANCHOR = { x: 0.5, y: 1, semantic: 'bottom-center' } as const
const FRAME_DRAW_SIZE = { width: 256, height: 256 } as const

const worldObject = (
  id: string,
  assetFrameId: CastlePropFrameId,
  roomId: RoomId,
  footprint: Rect,
): WorldObject => {
  const visualMode: VisualMode =
    assetFrameId === 'hall-table'
      ? 'prop'
      : assetFrameId === 'foreground-wall-cap-west' ||
          assetFrameId === 'foreground-wall-cap-east' ||
          assetFrameId === 'closed-south-gate'
        ? 'foreground'
        : 'baked'
  return {
    id,
    roomId,
    visualMode,
    assetFrameId,
    worldPosition: { x: footprint.x + footprint.width / 2, y: footprint.y + footprint.height },
    anchor: FRAME_ANCHOR,
    drawSize: id === 'hall-table' ? { width: 440, height: 440 } : FRAME_DRAW_SIZE,
    footprint,
    depthPolicy:
      visualMode === 'baked' ? 'never-draw' : visualMode === 'prop' ? 'before-actors' : 'after-actors',
  }
}

const OBJECTS = [
  worldObject('hall-table', 'hall-table', 'grand-hall', { x: 1380, y: 990, width: 440, height: 440 }),
  worldObject('throne-pair', 'throne-pair', 'throne-room', { x: 1365, y: 45, width: 470, height: 292 }),
  worldObject('throne-column-west-outer', 'column-pair', 'throne-room', { x: 1080, y: 150, width: 112, height: 330 }),
  worldObject('throne-column-west-inner', 'column-pair', 'throne-room', { x: 1280, y: 125, width: 105, height: 290 }),
  worldObject('throne-column-east-inner', 'column-pair', 'throne-room', { x: 1815, y: 125, width: 105, height: 290 }),
  worldObject('throne-column-east-outer', 'column-pair', 'throne-room', { x: 2008, y: 150, width: 112, height: 330 }),
  worldObject('throne-bench-west', 'throne-pair', 'throne-room', { x: 1110, y: 495, width: 310, height: 82 }),
  worldObject('throne-bench-east', 'throne-pair', 'throne-room', { x: 1780, y: 495, width: 310, height: 82 }),
  worldObject('throne-candles-west', 'candle-cluster', 'throne-room', { x: 1396, y: 356, width: 68, height: 68 }),
  worldObject('throne-candles-east', 'candle-cluster', 'throne-room', { x: 1736, y: 356, width: 68, height: 68 }),
  worldObject('library-cluster', 'library-cluster', 'library', { x: 120, y: 86, width: 700, height: 115 }),
  worldObject('library-side-shelf', 'library-cluster', 'library', { x: 78, y: 260, width: 112, height: 360 }),
  worldObject('library-desk', 'library-cluster', 'library', { x: 300, y: 360, width: 310, height: 185 }),
  worldObject('library-globe', 'library-cluster', 'library', { x: 668, y: 268, width: 164, height: 164 }),
  worldObject('library-armchair', 'library-cluster', 'library', { x: 318, y: 555, width: 205, height: 120 }),
  worldObject('winter-garden-cluster', 'winter-garden-cluster', 'winter-garden', { x: 105, y: 1690, width: 335, height: 145 }),
  worldObject('garden-bench-east', 'winter-garden-cluster', 'winter-garden', { x: 535, y: 1815, width: 250, height: 105 }),
  worldObject('garden-plant-northwest', 'plant-cluster', 'winter-garden', { x: 84, y: 1064, width: 172, height: 172 }),
  worldObject('garden-plant-northeast', 'plant-cluster', 'winter-garden', { x: 708, y: 1033, width: 164, height: 164 }),
  worldObject('garden-plant-southwest', 'plant-cluster', 'winter-garden', { x: 102, y: 1792, width: 176, height: 176 }),
  worldObject('garden-plant-southeast', 'plant-cluster', 'winter-garden', { x: 778, y: 1798, width: 144, height: 144 }),
  worldObject('garden-flower-stand-north', 'plant-cluster', 'winter-garden', { x: 235, y: 1110, width: 92, height: 145 }),
  worldObject('garden-flower-stand-south', 'plant-cluster', 'winter-garden', { x: 665, y: 1690, width: 92, height: 145 }),
  worldObject('fountain', 'fountain', 'winter-garden', { x: 265, y: 1235, width: 370, height: 370 }),
  worldObject('mirror-gallery-cluster', 'mirror-gallery-cluster', 'mirror-gallery', { x: 2290, y: 160, width: 90, height: 330 }),
  worldObject('gallery-mirror-west', 'mirror-gallery-cluster', 'mirror-gallery', { x: 2430, y: 70, width: 220, height: 245 }),
  worldObject('gallery-mirror-east', 'mirror-gallery-cluster', 'mirror-gallery', { x: 2720, y: 70, width: 220, height: 245 }),
  worldObject('gallery-mirror-side', 'mirror-gallery-cluster', 'mirror-gallery', { x: 3070, y: 180, width: 72, height: 250 }),
  worldObject('gallery-vanity', 'mirror-gallery-cluster', 'mirror-gallery', { x: 2470, y: 360, width: 330, height: 165 }),
  worldObject('gallery-sofa', 'gallery-sofa', 'mirror-gallery', { x: 2820, y: 380, width: 300, height: 130 }),
  worldObject('fireplace-hearth', 'fireplace-seating', 'fireplace-room', { x: 2595, y: 1020, width: 470, height: 260 }),
  worldObject('fireplace-chair-west', 'fireplace-seating', 'fireplace-room', { x: 2605, y: 1430, width: 220, height: 220 }),
  worldObject('fireplace-chair-east', 'fireplace-seating', 'fireplace-room', { x: 2940, y: 1430, width: 200, height: 220 }),
  worldObject('fireplace-low-table', 'fireplace-seating', 'fireplace-room', { x: 2750, y: 1690, width: 260, height: 135 }),
  worldObject('fireplace-log-rack', 'fireplace-seating', 'fireplace-room', { x: 2380, y: 1080, width: 160, height: 145 }),
  worldObject('fireplace-cat-cushion-west', 'fireplace-seating', 'fireplace-room', { x: 2420, y: 1752, width: 180, height: 116 }),
  worldObject('fireplace-cat-cushion-east', 'fireplace-seating', 'fireplace-room', { x: 2578, y: 1828, width: 164, height: 104 }),
  worldObject('display-cabinet', 'display-cabinet', 'fireplace-room', { x: 3060, y: 1690, width: 92, height: 235 }),
  worldObject('fireplace-clock', 'display-cabinet', 'fireplace-room', { x: 3042, y: 1082, width: 116, height: 116 }),
  worldObject('hall-cabinet-west-north', 'candle-cluster', 'grand-hall', { x: 1045, y: 1010, width: 118, height: 210 }),
  worldObject('hall-cabinet-east-north', 'candle-cluster', 'grand-hall', { x: 2037, y: 1010, width: 118, height: 210 }),
  worldObject('hall-cabinet-west-south', 'candle-cluster', 'grand-hall', { x: 1045, y: 1580, width: 118, height: 215 }),
  worldObject('hall-cabinet-east-south', 'candle-cluster', 'grand-hall', { x: 2037, y: 1580, width: 118, height: 215 }),
  worldObject('hall-statue-west', 'column-pair', 'grand-hall', { x: 1063, y: 658, width: 124, height: 124 }),
  worldObject('hall-statue-east', 'column-pair', 'grand-hall', { x: 2013, y: 658, width: 124, height: 124 }),
  worldObject('foreground-wall-cap-west', 'foreground-wall-cap-west', 'grand-hall', { x: 992, y: 620, width: 32, height: 98 }),
  worldObject('interior-double-door', 'interior-double-door', 'grand-hall', { x: 1490, y: 620, width: 220, height: 32 }),
  worldObject('foreground-wall-cap-east', 'foreground-wall-cap-east', 'grand-hall', { x: 2176, y: 620, width: 32, height: 98 }),
  worldObject('closed-south-gate', 'closed-south-gate', 'grand-hall', { x: 1450, y: 1818, width: 300, height: 182 }),
] as const satisfies readonly WorldObject[]

const WALLS: readonly Rect[] = [
  { x: 0, y: 0, width: 3200, height: 56 },
  { x: 0, y: 1944, width: 3200, height: 56 },
  { x: 0, y: 0, width: 56, height: 2000 },
  { x: 3144, y: 0, width: 56, height: 2000 },
  { x: 970, y: 56, width: 44, height: 564 },
  { x: 970, y: 718, width: 44, height: 350 },
  { x: 970, y: 1164, width: 44, height: 780 },
  { x: 2186, y: 56, width: 44, height: 564 },
  { x: 2186, y: 718, width: 44, height: 350 },
  { x: 2186, y: 1164, width: 44, height: 780 },
  { x: 1014, y: 598, width: 476, height: 44 },
  { x: 1710, y: 598, width: 476, height: 44 },
  { x: 56, y: 718, width: 914, height: 44 },
  { x: 2230, y: 718, width: 914, height: 44 },
]

const GRID_WIDTH = Math.ceil(WORLD_WIDTH / CELL_SIZE)
const GRID_HEIGHT = Math.ceil(WORLD_HEIGHT / CELL_SIZE)

const cellKey = (cell: Cell): string => `${cell.x},${cell.y}`
const cellCenter = (cell: Cell): Vec2 => ({ x: cell.x * CELL_SIZE + CELL_SIZE / 2, y: cell.y * CELL_SIZE + CELL_SIZE / 2 })
const rectContains = (rect: Rect, point: Vec2): boolean =>
  point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height

const buildWalkGrid = (occupiedCells: readonly Cell[]): WalkGrid => {
  const blocked = new Set<string>()

  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    for (let x = 0; x < GRID_WIDTH; x += 1) {
      const cell = { x, y }
      const center = cellCenter(cell)
      if (
        center.x >= WORLD_WIDTH ||
        center.y >= WORLD_HEIGHT ||
        WALLS.some((wall) => rectContains(wall, center)) ||
        OBJECTS.some((object) => rectContains(object.footprint, center))
      ) {
        blocked.add(cellKey(cell))
      }
    }
  }

  for (const portal of PORTALS) {
    for (let y = 0; y < GRID_HEIGHT; y += 1) {
      for (let x = 0; x < GRID_WIDTH; x += 1) {
        const cell = { x, y }
        const center = cellCenter(cell)
        const withinDoor =
          portal.orientation === 'vertical'
            ? Math.abs(center.x - portal.wallCoordinate) <= CELL_SIZE / 2 && center.y >= portal.from && center.y < portal.to
            : Math.abs(center.y - portal.wallCoordinate) <= CELL_SIZE / 2 && center.x >= portal.from && center.x < portal.to
        if (withinDoor) blocked.delete(cellKey(cell))
      }
    }
  }

  for (const occupiedCell of occupiedCells) blocked.add(cellKey(occupiedCell))

  return createGrid(
    GRID_WIDTH,
    GRID_HEIGHT,
    [...blocked].map((key) => {
      const [x, y] = key.split(',').map(Number)
      return { x, y }
    }),
  )
}

const NPCS = {
  fry: {
    characterId: 'fry',
    roomId: 'fireplace-room',
    position: { x: 2460, y: 1510 },
    cell: { x: 76, y: 47 },
    interactionCell: { x: 79, y: 47 },
  },
  panda: {
    characterId: 'panda',
    roomId: 'library',
    position: { x: 750, y: 540 },
    cell: { x: 23, y: 16 },
    interactionCell: { x: 26, y: 17 },
  },
  lena: {
    characterId: 'lena',
    roomId: 'mirror-gallery',
    position: { x: 2350, y: 540 },
    cell: { x: 73, y: 16 },
    interactionCell: { x: 70, y: 18 },
  },
  jessie: {
    characterId: 'jessie',
    roomId: 'winter-garden',
    position: { x: 750, y: 1510 },
    cell: { x: 23, y: 47 },
    interactionCell: { x: 26, y: 47 },
  },
  zhenya: {
    characterId: 'zhenya',
    roomId: 'throne-room',
    position: { x: 1600, y: 430 },
    cell: { x: 50, y: 13 },
    interactionCell: { x: 52, y: 15 },
  },
} as const satisfies Readonly<Record<CharacterId, NpcDefinition>>

const GIFTS = {
  fry: { characterId: 'fry', position: { x: 1495, y: 1208 } },
  panda: { characterId: 'panda', position: { x: 1600, y: 1208 } },
  lena: { characterId: 'lena', position: { x: 1705, y: 1208 } },
  jessie: { characterId: 'jessie', position: { x: 1545, y: 1305 } },
  zhenya: { characterId: 'zhenya', position: { x: 1655, y: 1305 } },
} as const satisfies Readonly<Record<CharacterId, GiftDefinition>>

export const WORLD: WorldDefinition = {
  width: WORLD_WIDTH,
  height: WORLD_HEIGHT,
  cellSize: CELL_SIZE,
  rooms: ROOMS,
  portals: PORTALS,
  southEntrance: {
    id: 'south-entrance',
    roomId: 'grand-hall',
    orientation: 'horizontal',
    wallCoordinate: 2000,
    from: 1450,
    to: 1750,
    open: false,
  },
  heroStart: { x: 1600, y: 1710 },
  tableCenter: { x: 1600, y: 1210 },
  interactionRadius: 112,
  npcs: NPCS,
  gifts: GIFTS,
  objects: OBJECTS,
  grid: buildWalkGrid(Object.values(NPCS).map(({ cell }) => cell)),
}
