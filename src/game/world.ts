import type { CompanionId } from '../content/companionContent'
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
  sourceRect?: Rect
  footprint: Rect
  depthPolicy: DepthPolicy
}

export interface CollisionRegion {
  id: string
  roomId: RoomId
  footprint: Rect
}

export const HERO_FOOT_BOX = { halfWidth: 8, top: 6, bottom: 4 } as const
export const SOUTH_GATE_CROWN_TRIANGLE = Object.freeze({
  peak: { x: 1600, y: 1666 },
  leftShoulder: { x: 1536, y: 1748 },
  rightShoulder: { x: 1664, y: 1748 },
})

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

export interface CompanionDefinition {
  companionId: CompanionId
  roomId: 'throne-room'
  position: Vec2
  drawSize: Size
  hitBox: Rect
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
  companions: Readonly<Record<CompanionId, CompanionDefinition>>
  objects: readonly WorldObject[]
  collisionRegions: readonly CollisionRegion[]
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
    from: 1040,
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
    from: 1040,
    to: 1164,
  },
] as const satisfies readonly PortalDefinition[]

const FRAME_ANCHOR = { x: 0.5, y: 1, semantic: 'bottom-center' } as const
const FRAME_DRAW_SIZE = { width: 256, height: 256 } as const
const THRONE_PLANT_SOURCE_RECT = { x: 342, y: 650, width: 52, height: 84 } as const
const THRONE_PLANT_DRAW_SIZE = { width: 52, height: 84 } as const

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

const thronePlantObject = (id: string, worldPosition: Vec2): WorldObject => ({
  id,
  roomId: 'grand-hall',
  visualMode: 'prop',
  assetFrameId: 'plant-cluster',
  worldPosition,
  anchor: FRAME_ANCHOR,
  drawSize: THRONE_PLANT_DRAW_SIZE,
  sourceRect: THRONE_PLANT_SOURCE_RECT,
  footprint: {
    x: worldPosition.x - THRONE_PLANT_DRAW_SIZE.width / 2,
    y: worldPosition.y - THRONE_PLANT_DRAW_SIZE.height,
    width: THRONE_PLANT_DRAW_SIZE.width,
    height: THRONE_PLANT_DRAW_SIZE.height,
  },
  depthPolicy: 'before-actors',
})

const THRONE_PLANTS = [
  thronePlantObject('hall-throne-plant-west', { x: 1448, y: 726 }),
  thronePlantObject('hall-throne-plant-east', { x: 1752, y: 726 }),
] as const satisfies readonly WorldObject[]

const OBJECTS = [
  worldObject('hall-table', 'hall-table', 'grand-hall', { x: 1380, y: 990, width: 440, height: 440 }),
  ...THRONE_PLANTS,
  worldObject('closed-south-gate', 'closed-south-gate', 'grand-hall', { x: 1450, y: 1818, width: 300, height: 182 }),
] as const satisfies readonly WorldObject[]

const COLLISION_REGIONS = [
  { id: 'hall-table-top', roomId: 'grand-hall', footprint: { x: 1526, y: 1086, width: 150, height: 45 } },
  { id: 'hall-table-body', roomId: 'grand-hall', footprint: { x: 1464, y: 1131, width: 272, height: 191 } },
  { id: 'hall-table-base', roomId: 'grand-hall', footprint: { x: 1552, y: 1322, width: 97, height: 11 } },
  ...THRONE_PLANTS.map(({ id, footprint }) => ({ id, roomId: 'grand-hall' as const, footprint })),
  { id: 'hall-console-west', roomId: 'grand-hall', footprint: { x: 1048, y: 802, width: 134, height: 278 } },
  { id: 'hall-console-east', roomId: 'grand-hall', footprint: { x: 2016, y: 802, width: 132, height: 278 } },
  { id: 'hall-south-topiary-west', roomId: 'grand-hall', footprint: { x: 1036, y: 1294, width: 120, height: 294 } },
  { id: 'hall-south-topiary-east', roomId: 'grand-hall', footprint: { x: 2044, y: 1294, width: 120, height: 294 } },
  { id: 'south-gate-crown-apex', roomId: 'grand-hall', footprint: { x: 1584, y: 1666, width: 32, height: 28 } },
  { id: 'south-gate-crown-middle', roomId: 'grand-hall', footprint: { x: 1568, y: 1694, width: 64, height: 36 } },
  { id: 'south-gate-crown-shoulder', roomId: 'grand-hall', footprint: { x: 1536, y: 1730, width: 128, height: 30 } },

  { id: 'library-bookshelf', roomId: 'library', footprint: { x: 96, y: 96, width: 864, height: 320 } },
  { id: 'library-ladder', roomId: 'library', footprint: { x: 96, y: 192, width: 160, height: 320 } },
  { id: 'library-desk', roomId: 'library', footprint: { x: 256, y: 416, width: 384, height: 224 } },
  { id: 'library-globe', roomId: 'library', footprint: { x: 800, y: 320, width: 160, height: 224 } },
  { id: 'library-armchair', roomId: 'library', footprint: { x: 64, y: 480, width: 192, height: 224 } },

  { id: 'throne-back-wall', roomId: 'throne-room', footprint: { x: 1312, y: 56, width: 576, height: 176 } },
  { id: 'throne-pair', roomId: 'throne-room', footprint: { x: 1408, y: 64, width: 384, height: 288 } },
  { id: 'throne-column-west', roomId: 'throne-room', footprint: { x: 1184, y: 32, width: 128, height: 512 } },
  { id: 'throne-column-east', roomId: 'throne-room', footprint: { x: 1888, y: 32, width: 128, height: 512 } },
  { id: 'throne-side-west', roomId: 'throne-room', footprint: { x: 1056, y: 64, width: 160, height: 480 } },
  { id: 'throne-side-east', roomId: 'throne-room', footprint: { x: 1984, y: 64, width: 160, height: 480 } },
  { id: 'throne-bench-west', roomId: 'throne-room', footprint: { x: 1312, y: 352, width: 192, height: 128 } },
  { id: 'throne-bench-east', roomId: 'throne-room', footprint: { x: 1728, y: 352, width: 192, height: 128 } },

  { id: 'garden-back-wall', roomId: 'winter-garden', footprint: { x: 56, y: 762, width: 914, height: 250 } },
  { id: 'garden-bed-northwest', roomId: 'winter-garden', footprint: { x: 56, y: 790, width: 294, height: 370 } },
  { id: 'garden-bed-northeast', roomId: 'winter-garden', footprint: { x: 575, y: 790, width: 345, height: 370 } },
  { id: 'garden-fountain', roomId: 'winter-garden', footprint: { x: 250, y: 1080, width: 370, height: 455 } },
  { id: 'garden-bed-west', roomId: 'winter-garden', footprint: { x: 56, y: 1090, width: 209, height: 675 } },
  { id: 'garden-bed-southeast', roomId: 'winter-garden', footprint: { x: 600, y: 1370, width: 370, height: 415 } },
  { id: 'garden-bed-south', roomId: 'winter-garden', footprint: { x: 280, y: 1600, width: 330, height: 185 } },
  { id: 'garden-bottom-wall', roomId: 'winter-garden', footprint: { x: 56, y: 1785, width: 914, height: 159 } },

  { id: 'mirror-back-wall', roomId: 'mirror-gallery', footprint: { x: 2230, y: 56, width: 914, height: 304 } },
  { id: 'mirror-flower-stand', roomId: 'mirror-gallery', footprint: { x: 2240, y: 256, width: 128, height: 288 } },
  { id: 'mirror-bench', roomId: 'mirror-gallery', footprint: { x: 2432, y: 352, width: 192, height: 128 } },
  { id: 'mirror-vanity', roomId: 'mirror-gallery', footprint: { x: 2608, y: 320, width: 144, height: 160 } },
  { id: 'mirror-stool', roomId: 'mirror-gallery', footprint: { x: 2752, y: 384, width: 128, height: 128 } },
  { id: 'mirror-chair', roomId: 'mirror-gallery', footprint: { x: 2880, y: 288, width: 128, height: 224 } },
  { id: 'mirror-dresser', roomId: 'mirror-gallery', footprint: { x: 2976, y: 320, width: 160, height: 160 } },
  { id: 'mirror-chaise', roomId: 'mirror-gallery', footprint: { x: 2816, y: 416, width: 320, height: 256 } },

  { id: 'fireplace-back-wall', roomId: 'fireplace-room', footprint: { x: 2230, y: 762, width: 914, height: 293 } },
  { id: 'fireplace-hearth', roomId: 'fireplace-room', footprint: { x: 2500, y: 950, width: 430, height: 345 } },
  { id: 'fireplace-chair-west', roomId: 'fireplace-room', footprint: { x: 2344, y: 958, width: 190, height: 250 } },
  { id: 'fireplace-clock', roomId: 'fireplace-room', footprint: { x: 2980, y: 840, width: 150, height: 390 } },
  { id: 'fireplace-chair-east-north', roomId: 'fireplace-room', footprint: { x: 2864, y: 1216, width: 160, height: 184 } },
  { id: 'fireplace-chair-east-south', roomId: 'fireplace-room', footprint: { x: 2944, y: 1224, width: 192, height: 272 } },
  { id: 'fireplace-low-table', roomId: 'fireplace-room', footprint: { x: 2624, y: 1394, width: 184, height: 160 } },
  { id: 'fireplace-chair-southwest', roomId: 'fireplace-room', footprint: { x: 2230, y: 1470, width: 240, height: 280 } },
  { id: 'fireplace-bottom-wall', roomId: 'fireplace-room', footprint: { x: 2230, y: 1780, width: 914, height: 164 } },
] as const satisfies readonly CollisionRegion[]

const WALLS: readonly Rect[] = [
  { x: 0, y: 0, width: 3200, height: 56 },
  { x: 0, y: 1944, width: 3200, height: 56 },
  { x: 0, y: 0, width: 56, height: 2000 },
  { x: 3144, y: 0, width: 56, height: 2000 },
  { x: 970, y: 56, width: 118, height: 564 },
  { x: 970, y: 718, width: 118, height: 322 },
  { x: 970, y: 1164, width: 118, height: 596 },
  { x: 2112, y: 56, width: 118, height: 564 },
  { x: 2112, y: 718, width: 118, height: 322 },
  { x: 2112, y: 1164, width: 118, height: 596 },
  { x: 1014, y: 544, width: 476, height: 98 },
  { x: 1710, y: 544, width: 476, height: 98 },
  { x: 56, y: 718, width: 914, height: 44 },
  { x: 2230, y: 718, width: 914, height: 44 },
  { x: 992, y: 1760, width: 544, height: 240 },
  { x: 1536, y: 1760, width: 128, height: 240 },
  { x: 1664, y: 1760, width: 544, height: 240 },
]

const GRID_WIDTH = Math.ceil(WORLD_WIDTH / CELL_SIZE)
const GRID_HEIGHT = Math.ceil(WORLD_HEIGHT / CELL_SIZE)

const cellKey = (cell: Cell): string => `${cell.x},${cell.y}`
const cellCenter = (cell: Cell): Vec2 => ({ x: cell.x * CELL_SIZE + CELL_SIZE / 2, y: cell.y * CELL_SIZE + CELL_SIZE / 2 })
const rectContains = (rect: Rect, point: Vec2): boolean =>
  point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height

const LOWER_PORTAL_HIT_AREAS = {
  'door-winter-garden': { x: 970, y: 1040, width: 44, height: 124 },
  'door-fireplace': { x: 2186, y: 1040, width: 44, height: 124 },
} as const

const portalCandidateRows = [32, 33, 34, 35] as const

export const lowerPortalTargetCell = (worldPoint: Vec2, heroPosition: Vec2): Cell | null => {
  const entry = Object.entries(LOWER_PORTAL_HIT_AREAS).find(([, hitArea]) => rectContains(hitArea, worldPoint))
  if (entry === undefined) return null

  const [portalId] = entry as [keyof typeof LOWER_PORTAL_HIT_AREAS, Rect]
  const isWest = portalId === 'door-winter-garden'
  const wallX = isWest ? 992 : 2208
  const heroIsBeforeWall = heroPosition.x < wallX
  const targetX = isWest ? (heroIsBeforeWall ? 32 : 29) : heroIsBeforeWall ? 70 : 67
  const orderedRows = [...portalCandidateRows].sort((left, right) => {
    const leftDistance = Math.abs(left * CELL_SIZE + CELL_SIZE / 2 - worldPoint.y)
    const rightDistance = Math.abs(right * CELL_SIZE + CELL_SIZE / 2 - worldPoint.y)
    return leftDistance - rightDistance
  })
  const targetY = orderedRows.find((y) => !WORLD.grid.blocked.has(`${targetX},${y}`))
  return targetY === undefined ? null : { x: targetX, y: targetY }
}

const navigationFootprint = (center: Vec2): Rect => ({
  x: center.x - HERO_FOOT_BOX.halfWidth,
  y: center.y - HERO_FOOT_BOX.top,
  width: HERO_FOOT_BOX.halfWidth * 2,
  height: HERO_FOOT_BOX.top + HERO_FOOT_BOX.bottom,
})

const rectanglesOverlap = (left: Rect, right: Rect): boolean =>
  left.x < right.x + right.width &&
  left.x + left.width > right.x &&
  left.y < right.y + right.height &&
  left.y + left.height > right.y

const buildWalkGrid = (occupiedCells: readonly Cell[]): WalkGrid => {
  const blocked = new Set<string>()

  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    for (let x = 0; x < GRID_WIDTH; x += 1) {
      const cell = { x, y }
      const center = cellCenter(cell)
      const blockedByWall = WALLS.some((wall) => rectContains(wall, center))
      const blockedByObstacle = COLLISION_REGIONS.some(({ footprint }) =>
        rectanglesOverlap(footprint, navigationFootprint(center)),
      )
      if (center.x >= WORLD_WIDTH || center.y >= WORLD_HEIGHT || blockedByWall || blockedByObstacle) {
        blocked.add(cellKey(cell))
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
    position: { x: 740, y: 532 },
    cell: { x: 23, y: 16 },
    interactionCell: { x: 26, y: 17 },
  },
  lena: {
    characterId: 'lena',
    roomId: 'mirror-gallery',
    position: { x: 2416, y: 590 },
    cell: { x: 75, y: 18 },
    interactionCell: { x: 78, y: 19 },
  },
  jessie: {
    characterId: 'jessie',
    roomId: 'winter-garden',
    position: { x: 820, y: 1280 },
    cell: { x: 25, y: 40 },
    interactionCell: { x: 28, y: 40 },
  },
  zhenya: {
    characterId: 'zhenya',
    roomId: 'throne-room',
    position: { x: 1584, y: 430 },
    cell: { x: 49, y: 13 },
    interactionCell: { x: 52, y: 14 },
  },
} as const satisfies Readonly<Record<CharacterId, NpcDefinition>>

const GIFTS = {
  fry: { characterId: 'fry', position: { x: 1514, y: 1158 } },
  panda: { characterId: 'panda', position: { x: 1600, y: 1120 } },
  lena: { characterId: 'lena', position: { x: 1683, y: 1158 } },
  jessie: { characterId: 'jessie', position: { x: 1548, y: 1233 } },
  zhenya: { characterId: 'zhenya', position: { x: 1651, y: 1233 } },
} as const satisfies Readonly<Record<CharacterId, GiftDefinition>>

const COMPANIONS = {
  kapuchinator: {
    companionId: 'kapuchinator',
    roomId: 'throne-room',
    position: { x: 1408, y: 425 },
    drawSize: { width: 58, height: 43 },
    hitBox: { x: 1379, y: 382, width: 58, height: 43 },
  },
  pashtet: {
    companionId: 'pashtet',
    roomId: 'throne-room',
    position: { x: 1824, y: 425 },
    drawSize: { width: 64, height: 48 },
    hitBox: { x: 1792, y: 377, width: 64, height: 48 },
  },
} as const satisfies Readonly<Record<CompanionId, CompanionDefinition>>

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
  heroStart: { x: 1600, y: 1648 },
  tableCenter: { x: 1600, y: 1210 },
  interactionRadius: 112,
  npcs: NPCS,
  gifts: GIFTS,
  companions: COMPANIONS,
  objects: OBJECTS,
  collisionRegions: COLLISION_REGIONS,
  grid: buildWalkGrid(Object.values(NPCS).map(({ cell }) => cell)),
}
