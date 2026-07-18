import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CharacterId } from '../quest/types'
import { findPath } from './navigation'
import { lowerPortalTargetCell, WORLD } from './world'

interface ManifestRoom {
  x: number
  y: number
  width: number
  height: number
}

interface ManifestDoor {
  id: string
  connectedRooms: readonly [string, string]
  orientation: 'horizontal' | 'vertical'
  wallCoordinate: number
  from: number
  to: number
}

interface CastlePropsManifest {
  frameIds: readonly (readonly string[])[]
  dynamicPropFrameIds: readonly string[]
  foregroundOnlyFrameIds: readonly string[]
  bakedReferenceFrameIds: readonly string[]
  anchor: { x: number; y: number }
  drawSize: { width: number; height: number }
}

interface GiftManifest {
  anchor: { x: number; y: number }
  drawSize: { width: number; height: number }
}

interface AssetManifest {
  world: {
    width: number
    height: number
    geometry: {
      rooms: Readonly<Record<string, ManifestRoom>>
      doors: readonly ManifestDoor[]
    }
  }
  assets: readonly ({ id: string } & Partial<CastlePropsManifest>)[]
}

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/assets/manifest.json'), 'utf8'),
) as AssetManifest
const castleProps = manifest.assets.find((asset) => asset.id === 'castle-props') as { id: string } & CastlePropsManifest
const giftManifest = manifest.assets.find((asset) => asset.id === 'gifts') as { id: string } & GiftManifest
const characterIds = ['fry', 'panda', 'lena', 'jessie', 'zhenya'] as const satisfies readonly CharacterId[]

const blockedVisualSamples = {
  hall: ['34,26', '65,26', '34,44', '65,44', '32,40', '67,40', '40,55', '50,55', '60,55'],
  garden: ['22,46', '27,49', '10,35', '16,42'],
  fireplace: ['74,29', '84,29', '95,31', '87,31', '74,34', '95,43'],
  mirror: ['71,13', '77,13', '83,13', '89,14', '95,14'],
  throne: ['37,10', '44,10', '55,10', '63,10'],
} as const

const cellCenter = (cell: { x: number; y: number }) => ({
  x: cell.x * WORLD.cellSize + WORLD.cellSize / 2,
  y: cell.y * WORLD.cellSize + WORLD.cellSize / 2,
})

describe('WORLD', () => {
  it('moves both small plants directly beside the open throne passage', () => {
    const plants = WORLD.objects.filter(({ id }) => id.startsWith('hall-throne-plant'))
    expect(plants.map(({ worldPosition, footprint }) => ({ worldPosition, footprint }))).toEqual([
      {
        worldPosition: { x: 1448, y: 726 },
        footprint: { x: 1422, y: 642, width: 52, height: 84 },
      },
      {
        worldPosition: { x: 1752, y: 726 },
        footprint: { x: 1726, y: 642, width: 52, height: 84 },
      },
    ])
    expect(findPath(WORLD.grid, { x: 50, y: 26 }, { x: 50, y: 18 })).not.toBeNull()
    for (const x of [47, 48, 49, 50, 51, 52]) {
      expect(WORLD.grid.blocked.has(`${x},21`), `throne passage ${x},21`).toBe(false)
    }
  })

  it('seats two non-quest companions inside the existing throne benches', () => {
    expect(WORLD.companions).toEqual({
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
    })
    expect(WORLD.companions.kapuchinator.drawSize.width / WORLD.companions.pashtet.drawSize.width)
      .toBeCloseTo(0.9, 1)
    expect(WORLD.companions.kapuchinator.drawSize.height / WORLD.companions.pashtet.drawSize.height)
      .toBeCloseTo(0.9, 1)
    for (const [companionId, benchId] of [
      ['kapuchinator', 'throne-bench-west'],
      ['pashtet', 'throne-bench-east'],
    ] as const) {
      const bench = WORLD.collisionRegions.find(({ id }) => id === benchId)
      if (bench === undefined) throw new Error(`Missing ${benchId}`)
      const anchor = WORLD.companions[companionId].position
      expect(anchor.x).toBeGreaterThanOrEqual(bench.footprint.x)
      expect(anchor.x).toBeLessThanOrEqual(bench.footprint.x + bench.footprint.width)
      expect(anchor.y).toBeGreaterThanOrEqual(bench.footprint.y)
      expect(anchor.y).toBeLessThanOrEqual(bench.footprint.y + bench.footprint.height)
    }
    expect(WORLD.collisionRegions.some(({ id }) => id.includes('kapuchinator') || id.includes('pashtet'))).toBe(false)
  })

  it('matches the polished fireplace furniture and leaves the visible carpet corridor walkable', () => {
    expect(
      WORLD.collisionRegions
        .filter(({ id }) => [
          'fireplace-chair-west',
          'fireplace-chair-east-north',
          'fireplace-chair-east-south',
          'fireplace-low-table',
        ].includes(id))
        .map(({ id, footprint }) => ({ id, footprint })),
    ).toEqual([
      {
        id: 'fireplace-chair-west',
        footprint: { x: 2344, y: 958, width: 190, height: 250 },
      },
      {
        id: 'fireplace-chair-east-north',
        footprint: { x: 2864, y: 1216, width: 160, height: 184 },
      },
      {
        id: 'fireplace-chair-east-south',
        footprint: { x: 2944, y: 1224, width: 192, height: 272 },
      },
      {
        id: 'fireplace-low-table',
        footprint: { x: 2624, y: 1394, width: 184, height: 160 },
      },
    ])
    expect(WORLD.collisionRegions.some(({ id }) => id === 'fireplace-chairs-east')).toBe(false)

    expect(WORLD.grid.blocked.has('72,39'), 'old west-chair floor').toBe(false)
    expect(WORLD.grid.blocked.has('74,34'), 'moved west chair').toBe(true)
    for (const key of ['88,43', '88,44', '89,44', '90,44']) {
      expect(WORLD.grid.blocked.has(key), `visible fireplace carpet ${key}`).toBe(false)
    }

    const carpetRoute = findPath(WORLD.grid, { x: 87, y: 42 }, { x: 90, y: 44 })
    expect(carpetRoute).not.toBeNull()
    expect(carpetRoute?.length).toBeLessThanOrEqual(6)
    expect(carpetRoute).toContainEqual({ x: 88, y: 44 })
  })

  it('matches the accepted manifest geometry and exact hall portals', () => {
    expect({ width: WORLD.width, height: WORLD.height }).toEqual({
      width: manifest.world.width,
      height: manifest.world.height,
    })
    expect(WORLD.cellSize).toBe(32)
    expect(WORLD.rooms).toEqual(manifest.world.geometry.rooms)
    expect(WORLD.portals).toEqual(manifest.world.geometry.doors)
  })

  it('keeps the south entrance permanently closed', () => {
    expect(WORLD.southEntrance).toEqual({
      id: 'south-entrance',
      roomId: 'grand-hall',
      orientation: 'horizontal',
      wallCoordinate: 2000,
      from: 1450,
      to: 1750,
      open: false,
    })
    const gate = WORLD.objects.find((object) => object.id === 'closed-south-gate')
    expect(gate).toMatchObject({ visualMode: 'foreground', assetFrameId: 'closed-south-gate' })
    expect(WORLD.grid.blocked.has('50,58')).toBe(true)
  })

  it('defines the accepted hero, table, NPC, and unique gift anchors', () => {
    expect(WORLD.heroStart).toEqual({ x: 1600, y: 1648 })
    expect(WORLD.tableCenter).toEqual({ x: 1600, y: 1210 })
    expect(WORLD.interactionRadius).toBe(112)
    expect(WORLD.npcs.fry).toMatchObject({
      position: { x: 2460, y: 1510 },
      cell: { x: 76, y: 47 },
      interactionCell: { x: 79, y: 47 },
    })
    expect(WORLD.npcs.jessie).toMatchObject({
      position: { x: 820, y: 1280 },
      cell: { x: 25, y: 40 },
      interactionCell: { x: 28, y: 40 },
    })
    expect(WORLD.npcs.lena).toMatchObject({
      position: { x: 2416, y: 590 },
      cell: { x: 75, y: 18 },
      interactionCell: { x: 78, y: 19 },
    })
    expect(WORLD.npcs.panda).toMatchObject({
      position: { x: 740, y: 532 },
      cell: { x: 23, y: 16 },
      interactionCell: { x: 26, y: 17 },
    })
    expect(WORLD.npcs.zhenya).toMatchObject({
      position: { x: 1584, y: 430 },
      cell: { x: 49, y: 13 },
      interactionCell: { x: 52, y: 14 },
    })

    const npcAnchors = characterIds.map((id) => `${WORLD.npcs[id].position.x},${WORLD.npcs[id].position.y}`)
    const giftAnchors = characterIds.map((id) => `${WORLD.gifts[id].position.x},${WORLD.gifts[id].position.y}`)
    expect(new Set(npcAnchors)).toHaveLength(characterIds.length)
    expect(new Set(giftAnchors)).toHaveLength(characterIds.length)
  })

  it('keeps every dialogue endpoint reachable, within range, and clear for hero feet', () => {
    expect(Object.fromEntries(characterIds.map((id) => [id, WORLD.npcs[id].interactionCell]))).toEqual({
      fry: { x: 79, y: 47 },
      panda: { x: 26, y: 17 },
      lena: { x: 78, y: 19 },
      jessie: { x: 28, y: 40 },
      zhenya: { x: 52, y: 14 },
    })
    const heroStartCell = {
      x: Math.floor(WORLD.heroStart.x / WORLD.cellSize),
      y: Math.floor(WORLD.heroStart.y / WORLD.cellSize),
    }
    for (const id of characterIds) {
      const npc = WORLD.npcs[id]
      const interactionPoint = cellCenter(npc.interactionCell)
      expect(WORLD.grid.blocked.has(`${npc.cell.x},${npc.cell.y}`), `${id} occupied cell`).toBe(true)
      expect(WORLD.grid.blocked.has(`${npc.interactionCell.x},${npc.interactionCell.y}`), `${id} interaction cell`).toBe(false)
      expect(findPath(WORLD.grid, heroStartCell, npc.interactionCell), `${id} reachable`).not.toBeNull()
      const feetDistance = Math.hypot(interactionPoint.x - npc.position.x, interactionPoint.y - npc.position.y)
      expect(feetDistance, `${id} visual distance`).toBeGreaterThanOrEqual(80)
      expect(feetDistance, `${id} interaction distance`).toBeLessThanOrEqual(WORLD.interactionRadius)
    }
  })

  it('contains five centered gift sprites inside the actual hall-table draw area', () => {
    const table = WORLD.objects.find(({ id }) => id === 'hall-table')
    expect(table).toBeDefined()
    expect(table?.drawSize).toEqual({ width: 440, height: 440 })
    expect(giftManifest).toMatchObject({
      anchor: { x: 0.5, y: 0.5 },
      drawSize: { width: 84, height: 84 },
    })
    expect(Object.fromEntries(characterIds.map((id) => [id, WORLD.gifts[id].position]))).toEqual({
      fry: { x: 1514, y: 1158 },
      panda: { x: 1600, y: 1120 },
      lena: { x: 1683, y: 1158 },
      jessie: { x: 1548, y: 1233 },
      zhenya: { x: 1651, y: 1233 },
    })
    const tableBounds = {
      left: table!.worldPosition.x - table!.drawSize.width * table!.anchor.x,
      top: table!.worldPosition.y - table!.drawSize.height * table!.anchor.y,
      right: table!.worldPosition.x + table!.drawSize.width * (1 - table!.anchor.x),
      bottom: table!.worldPosition.y + table!.drawSize.height * (1 - table!.anchor.y),
    }
    const giftBounds = characterIds.map((id) => {
      const position = WORLD.gifts[id].position
      return {
        id,
        left: position.x - giftManifest.drawSize.width * giftManifest.anchor.x,
        top: position.y - giftManifest.drawSize.height * giftManifest.anchor.y,
        right: position.x + giftManifest.drawSize.width * (1 - giftManifest.anchor.x),
        bottom: position.y + giftManifest.drawSize.height * (1 - giftManifest.anchor.y),
      }
    })
    for (const gift of giftBounds) {
      expect(gift.left, `${gift.id} left`).toBeGreaterThanOrEqual(tableBounds.left)
      expect(gift.top, `${gift.id} top`).toBeGreaterThanOrEqual(tableBounds.top)
      expect(gift.right, `${gift.id} right`).toBeLessThanOrEqual(tableBounds.right)
      expect(gift.bottom, `${gift.id} bottom`).toBeLessThanOrEqual(tableBounds.bottom)
    }
  })

  it('uses the measured table silhouette instead of the transparent render frame', () => {
    const newlyWalkable = ['45,37', '54,37', '50,33', '50,42', '46,34', '53,34', '46,41', '53,41']
    const stillBlocked = ['50,37', '47,34', '52,34', '48,41', '51,41']

    for (const key of newlyWalkable) {
      expect(WORLD.grid.blocked.has(key), `table fringe ${key}`).toBe(false)
    }
    for (const key of stillBlocked) {
      expect(WORLD.grid.blocked.has(key), `table silhouette ${key}`).toBe(true)
    }

    const tableCenterCell = {
      x: Math.floor(WORLD.tableCenter.x / WORLD.cellSize),
      y: Math.floor(WORLD.tableCenter.y / WORLD.cellSize),
    }
    expect(WORLD.grid.blocked.has(`${tableCenterCell.x},${tableCenterCell.y}`)).toBe(true)

    const tableCollisionIds = WORLD.collisionRegions
      .map(({ id }) => id)
      .filter((id) => id.startsWith('hall-table'))
    expect(tableCollisionIds).toEqual(['hall-table-top', 'hall-table-body', 'hall-table-base'])
    expect(tableCollisionIds).not.toContain('hall-table')
    expect(new Set(tableCollisionIds)).toHaveLength(3)
  })

  it('removes both old topiaries and blocks the two real plants beside the throne approach', () => {
    expect(WORLD.collisionRegions.filter(({ id }) => id.startsWith('hall-north-topiary'))).toEqual([])
    for (const key of ['34,21', '35,24', '64,21', '65,24']) {
      expect(WORLD.grid.blocked.has(key), `cleared old topiary cell ${key}`).toBe(false)
    }

    const plants = WORLD.objects
      .filter(({ id }) => id.startsWith('hall-throne-plant'))
      .map(({ id, assetFrameId, visualMode, worldPosition, drawSize, footprint, sourceRect }) => ({
        id,
        assetFrameId,
        visualMode,
        worldPosition,
        drawSize,
        footprint,
        sourceRect,
      }))
    expect(plants).toEqual([
      {
        id: 'hall-throne-plant-west',
        assetFrameId: 'plant-cluster',
        visualMode: 'prop',
        worldPosition: { x: 1448, y: 726 },
        drawSize: { width: 52, height: 84 },
        footprint: { x: 1422, y: 642, width: 52, height: 84 },
        sourceRect: { x: 342, y: 650, width: 52, height: 84 },
      },
      {
        id: 'hall-throne-plant-east',
        assetFrameId: 'plant-cluster',
        visualMode: 'prop',
        worldPosition: { x: 1752, y: 726 },
        drawSize: { width: 52, height: 84 },
        footprint: { x: 1726, y: 642, width: 52, height: 84 },
        sourceRect: { x: 342, y: 650, width: 52, height: 84 },
      },
    ])
    expect(
      WORLD.collisionRegions
        .filter(({ id }) => id.startsWith('hall-throne-plant'))
        .map(({ id, footprint }) => ({ id, footprint })),
    ).toEqual(plants.map(({ id, footprint }) => ({ id, footprint })))

    for (const key of ['44,20', '45,22', '54,20', '55,22']) {
      expect(WORLD.grid.blocked.has(key), `throne plant ${key}`).toBe(true)
    }
    for (const y of [23, 24, 25]) {
      for (let x = 47; x <= 52; x += 1) {
        expect(WORLD.grid.blocked.has(`${x},${y}`), `central throne approach ${x},${y}`).toBe(false)
      }
    }

    const centralRoute = findPath(WORLD.grid, { x: 50, y: 26 }, { x: 50, y: 18 })
    expect(centralRoute).not.toBeNull()
    expect(centralRoute?.every(({ x }) => x >= 47 && x <= 52)).toBe(true)
  })

  it('keeps the normal hero anchor north of a stepped south-gate crown', () => {
    expect(
      WORLD.collisionRegions
        .filter(({ id }) => id.startsWith('south-gate-crown'))
        .map(({ id, footprint }) => ({ id, footprint })),
    ).toEqual([
      { id: 'south-gate-crown-apex', footprint: { x: 1584, y: 1666, width: 32, height: 28 } },
      { id: 'south-gate-crown-middle', footprint: { x: 1568, y: 1694, width: 64, height: 36 } },
      { id: 'south-gate-crown-shoulder', footprint: { x: 1536, y: 1730, width: 128, height: 30 } },
    ])
    expect(WORLD.grid.blocked.has('50,51')).toBe(false)
    for (const y of [52, 53]) {
      for (const x of [49, 50]) expect(WORLD.grid.blocked.has(`${x},${y}`), `gate crown ${x},${y}`).toBe(true)
      for (const x of [48, 51]) expect(WORLD.grid.blocked.has(`${x},${y}`), `gate floor ${x},${y}`).toBe(false)
    }
    for (const x of [48, 49, 50, 51]) expect(WORLD.grid.blocked.has(`${x},54`), `gate crown ${x},54`).toBe(true)
    for (const x of [47, 52]) expect(WORLD.grid.blocked.has(`${x},54`), `gate floor ${x},54`).toBe(false)
  })

  it('keeps the painted upper edge of the east lower door clear for an exact hall return', () => {
    expect(WORLD.grid.blocked.has('67,32')).toBe(false)
    expect(lowerPortalTargetCell({ x: 2208, y: 1041 }, { x: 2300, y: 1100 })).toEqual({ x: 67, y: 32 })
  })

  it('instantiates only rendered props and keeps collision region ids unique', () => {
    expect(WORLD.objects.map(({ id }) => id)).toEqual([
      'hall-table',
      'hall-throne-plant-west',
      'hall-throne-plant-east',
      'closed-south-gate',
    ])
    expect(WORLD.objects.filter(({ visualMode }) => visualMode === 'foreground').map(({ id }) => id)).toEqual([
      'closed-south-gate',
    ])
    expect(new Set(WORLD.collisionRegions.map(({ id }) => id)).size).toBe(WORLD.collisionRegions.length)

    for (const object of WORLD.objects) {
      expect(object).toEqual(
        expect.objectContaining({
          visualMode: expect.stringMatching(/^(baked|prop|foreground)$/),
          assetFrameId: expect.any(String),
          worldPosition: { x: expect.any(Number), y: expect.any(Number) },
          anchor: { x: expect.any(Number), y: expect.any(Number), semantic: expect.any(String) },
          drawSize: { width: expect.any(Number), height: expect.any(Number) },
          footprint: {
            x: expect.any(Number),
            y: expect.any(Number),
            width: expect.any(Number),
            height: expect.any(Number),
          },
          depthPolicy: expect.stringMatching(/^(never-draw|before-actors|after-actors)$/),
        }),
      )
      expect(object.anchor).toEqual(castleProps.anchor)
      if (object.id === 'hall-table') expect(object.drawSize).toEqual({ width: 440, height: 440 })
      else if (object.id.startsWith('hall-throne-plant')) expect(object.drawSize).toEqual({ width: 52, height: 84 })
      else expect(object.drawSize).toEqual(castleProps.drawSize)
      expect(object.worldPosition).toEqual({
        x: object.footprint.x + object.footprint.width / 2,
        y: object.footprint.y + object.footprint.height,
      })
      expect(object.depthPolicy).toBe(
        object.visualMode === 'baked'
          ? 'never-draw'
          : object.visualMode === 'prop'
            ? 'before-actors'
            : 'after-actors',
      )

      const room = WORLD.rooms[object.roomId]
      expect(object.footprint.x).toBeGreaterThanOrEqual(room.x)
      expect(object.footprint.y).toBeGreaterThanOrEqual(room.y)
      expect(object.footprint.x + object.footprint.width).toBeLessThanOrEqual(room.x + room.width)
      expect(object.footprint.y + object.footprint.height).toBeLessThanOrEqual(room.y + room.height)
    }

    expect(new Set(WORLD.objects.filter(({ visualMode }) => visualMode === 'prop').map(({ assetFrameId }) => assetFrameId))).toEqual(
      new Set(castleProps.dynamicPropFrameIds),
    )
    expect(
      new Set(WORLD.objects.filter(({ visualMode }) => visualMode === 'foreground').map(({ assetFrameId }) => assetFrameId)),
    ).toEqual(new Set(castleProps.foregroundOnlyFrameIds))
    expect(WORLD.objects.filter(({ visualMode }) => visualMode === 'baked')).toEqual([])
  })

  it('blocks raster-aligned obstacle samples and keeps the hero start clear', () => {
    for (const [room, samples] of Object.entries(blockedVisualSamples)) {
      for (const key of samples) {
        expect(WORLD.grid.blocked.has(key), `${room} raster obstacle ${key}`).toBe(true)
      }
    }

    expect(WORLD.grid.blocked.has('50,51')).toBe(false)
    expect(WORLD.grid.blocked.has('50,52')).toBe(true)
    expect(WORLD.grid.blocked.has('50,53')).toBe(true)
    expect(WORLD.grid.blocked.has('50,54')).toBe(true)
  })

  it('opens every accepted portal corridor and reaches all five NPC interaction cells', () => {
    const heroCell = {
      x: Math.floor(WORLD.heroStart.x / WORLD.cellSize),
      y: Math.floor(WORLD.heroStart.y / WORLD.cellSize),
    }
    expect(
      Object.fromEntries(
        characterIds.map((id) => [
          id,
          findPath(WORLD.grid, heroCell, WORLD.npcs[id].interactionCell)?.at(-1),
        ]),
      ),
    ).toEqual(Object.fromEntries(characterIds.map((id) => [id, WORLD.npcs[id].interactionCell])))

    for (const id of characterIds) {
      const npc = WORLD.npcs[id]
      expect(WORLD.grid.blocked.has(`${npc.interactionCell.x},${npc.interactionCell.y}`)).toBe(false)
      const path = findPath(WORLD.grid, heroCell, npc.interactionCell)
      expect(path, `${id} must be reachable`).not.toBeNull()

      const portal = WORLD.portals.find(({ connectedRooms }) => connectedRooms.includes(npc.roomId))
      expect(portal, `${id} must have a direct hall portal`).toBeDefined()
      expect(
        path?.some((cell) => {
          const center = cellCenter(cell)
          return portal?.orientation === 'vertical'
            ? Math.abs(center.x - portal.wallCoordinate) <= WORLD.cellSize && center.y >= portal.from && center.y < portal.to
            : Math.abs(center.y - portal!.wallCoordinate) <= WORLD.cellSize && center.x >= portal!.from && center.x < portal!.to
        }),
        `${id} path must cross ${portal?.id}`,
      ).toBe(true)
    }

    for (const [start, end] of [
      [{ x: 40, y: 35 }, { x: 30, y: 35 }],
      [{ x: 60, y: 35 }, { x: 70, y: 35 }],
      [{ x: 40, y: 20 }, { x: 30, y: 20 }],
      [{ x: 60, y: 20 }, { x: 70, y: 20 }],
    ] as const) {
      const path = findPath(WORLD.grid, start, end)
      expect(path).toHaveLength(11)
      expect(path?.every(({ y }) => y === start.y)).toBe(true)
    }

    for (const portal of WORLD.portals) {
      const openSpanCells = new Set<number>()
      for (let y = 0; y < WORLD.grid.height; y += 1) {
        for (let x = 0; x < WORLD.grid.width; x += 1) {
          const cell = { x, y }
          if (WORLD.grid.blocked.has(`${x},${y}`)) continue
          const center = cellCenter(cell)
          if (
            portal.orientation === 'vertical'
              ? Math.abs(center.x - portal.wallCoordinate) <= WORLD.cellSize / 2 &&
                center.y >= portal.from &&
                center.y < portal.to
              : Math.abs(center.y - portal.wallCoordinate) <= WORLD.cellSize / 2 &&
                center.x >= portal.from &&
                center.x < portal.to
          ) {
            openSpanCells.add(portal.orientation === 'vertical' ? y : x)
          }
        }
      }
      expect(openSpanCells.size, `${portal.id} must retain at least a 96px opening`).toBeGreaterThanOrEqual(3)
    }
  })
})
