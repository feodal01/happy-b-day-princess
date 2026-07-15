import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CharacterId } from '../quest/types'
import { findPath } from './navigation'
import { WORLD } from './world'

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

interface CharacterSpriteManifest {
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
const characterSprite = (id: 'ksyusha' | CharacterId): CharacterSpriteManifest => {
  const asset = manifest.assets.find((candidate) => candidate.id === id)
  if (asset?.anchor === undefined || asset.drawSize === undefined) throw new Error(`Missing sprite geometry for ${id}`)
  return { anchor: asset.anchor, drawSize: asset.drawSize }
}
const characterSprites: Record<'ksyusha' | CharacterId, CharacterSpriteManifest> = {
  ksyusha: characterSprite('ksyusha'),
  fry: characterSprite('fry'),
  panda: characterSprite('panda'),
  lena: characterSprite('lena'),
  jessie: characterSprite('jessie'),
  zhenya: characterSprite('zhenya'),
}

const expectedObjectPlacements = [
  { id: 'hall-table', assetFrameId: 'hall-table', roomId: 'grand-hall', footprint: { x: 1380, y: 990, width: 440, height: 440 } },
  { id: 'throne-pair', assetFrameId: 'throne-pair', roomId: 'throne-room', footprint: { x: 1365, y: 45, width: 470, height: 292 } },
  { id: 'throne-column-west-outer', assetFrameId: 'column-pair', roomId: 'throne-room', footprint: { x: 1080, y: 150, width: 112, height: 330 } },
  { id: 'throne-column-west-inner', assetFrameId: 'column-pair', roomId: 'throne-room', footprint: { x: 1280, y: 125, width: 105, height: 290 } },
  { id: 'throne-column-east-inner', assetFrameId: 'column-pair', roomId: 'throne-room', footprint: { x: 1815, y: 125, width: 105, height: 290 } },
  { id: 'throne-column-east-outer', assetFrameId: 'column-pair', roomId: 'throne-room', footprint: { x: 2008, y: 150, width: 112, height: 330 } },
  { id: 'throne-bench-west', assetFrameId: 'throne-pair', roomId: 'throne-room', footprint: { x: 1110, y: 495, width: 310, height: 82 } },
  { id: 'throne-bench-east', assetFrameId: 'throne-pair', roomId: 'throne-room', footprint: { x: 1780, y: 495, width: 310, height: 82 } },
  { id: 'throne-candles-west', assetFrameId: 'candle-cluster', roomId: 'throne-room', footprint: { x: 1396, y: 356, width: 68, height: 68 } },
  { id: 'throne-candles-east', assetFrameId: 'candle-cluster', roomId: 'throne-room', footprint: { x: 1736, y: 356, width: 68, height: 68 } },
  { id: 'library-cluster', assetFrameId: 'library-cluster', roomId: 'library', footprint: { x: 120, y: 86, width: 700, height: 115 } },
  { id: 'library-side-shelf', assetFrameId: 'library-cluster', roomId: 'library', footprint: { x: 78, y: 260, width: 112, height: 360 } },
  { id: 'library-desk', assetFrameId: 'library-cluster', roomId: 'library', footprint: { x: 300, y: 360, width: 310, height: 185 } },
  { id: 'library-globe', assetFrameId: 'library-cluster', roomId: 'library', footprint: { x: 668, y: 268, width: 164, height: 164 } },
  { id: 'library-armchair', assetFrameId: 'library-cluster', roomId: 'library', footprint: { x: 318, y: 555, width: 205, height: 120 } },
  { id: 'winter-garden-cluster', assetFrameId: 'winter-garden-cluster', roomId: 'winter-garden', footprint: { x: 105, y: 1690, width: 335, height: 145 } },
  { id: 'garden-bench-east', assetFrameId: 'winter-garden-cluster', roomId: 'winter-garden', footprint: { x: 535, y: 1815, width: 250, height: 105 } },
  { id: 'garden-plant-northwest', assetFrameId: 'plant-cluster', roomId: 'winter-garden', footprint: { x: 84, y: 1064, width: 172, height: 172 } },
  { id: 'garden-plant-northeast', assetFrameId: 'plant-cluster', roomId: 'winter-garden', footprint: { x: 708, y: 1033, width: 164, height: 164 } },
  { id: 'garden-plant-southwest', assetFrameId: 'plant-cluster', roomId: 'winter-garden', footprint: { x: 102, y: 1792, width: 176, height: 176 } },
  { id: 'garden-plant-southeast', assetFrameId: 'plant-cluster', roomId: 'winter-garden', footprint: { x: 778, y: 1798, width: 144, height: 144 } },
  { id: 'garden-flower-stand-north', assetFrameId: 'plant-cluster', roomId: 'winter-garden', footprint: { x: 235, y: 1110, width: 92, height: 145 } },
  { id: 'garden-flower-stand-south', assetFrameId: 'plant-cluster', roomId: 'winter-garden', footprint: { x: 665, y: 1690, width: 92, height: 145 } },
  { id: 'fountain', assetFrameId: 'fountain', roomId: 'winter-garden', footprint: { x: 265, y: 1235, width: 370, height: 370 } },
  { id: 'mirror-gallery-cluster', assetFrameId: 'mirror-gallery-cluster', roomId: 'mirror-gallery', footprint: { x: 2290, y: 160, width: 90, height: 330 } },
  { id: 'gallery-mirror-west', assetFrameId: 'mirror-gallery-cluster', roomId: 'mirror-gallery', footprint: { x: 2430, y: 70, width: 220, height: 245 } },
  { id: 'gallery-mirror-east', assetFrameId: 'mirror-gallery-cluster', roomId: 'mirror-gallery', footprint: { x: 2720, y: 70, width: 220, height: 245 } },
  { id: 'gallery-mirror-side', assetFrameId: 'mirror-gallery-cluster', roomId: 'mirror-gallery', footprint: { x: 3070, y: 180, width: 72, height: 250 } },
  { id: 'gallery-vanity', assetFrameId: 'mirror-gallery-cluster', roomId: 'mirror-gallery', footprint: { x: 2470, y: 360, width: 330, height: 165 } },
  { id: 'gallery-sofa', assetFrameId: 'gallery-sofa', roomId: 'mirror-gallery', footprint: { x: 2820, y: 380, width: 300, height: 130 } },
  { id: 'fireplace-hearth', assetFrameId: 'fireplace-seating', roomId: 'fireplace-room', footprint: { x: 2595, y: 1020, width: 470, height: 260 } },
  { id: 'fireplace-chair-west', assetFrameId: 'fireplace-seating', roomId: 'fireplace-room', footprint: { x: 2605, y: 1430, width: 220, height: 220 } },
  { id: 'fireplace-chair-east', assetFrameId: 'fireplace-seating', roomId: 'fireplace-room', footprint: { x: 2940, y: 1430, width: 200, height: 220 } },
  { id: 'fireplace-low-table', assetFrameId: 'fireplace-seating', roomId: 'fireplace-room', footprint: { x: 2750, y: 1690, width: 260, height: 135 } },
  { id: 'fireplace-log-rack', assetFrameId: 'fireplace-seating', roomId: 'fireplace-room', footprint: { x: 2380, y: 1080, width: 160, height: 145 } },
  { id: 'fireplace-cat-cushion-west', assetFrameId: 'fireplace-seating', roomId: 'fireplace-room', footprint: { x: 2420, y: 1752, width: 180, height: 116 } },
  { id: 'fireplace-cat-cushion-east', assetFrameId: 'fireplace-seating', roomId: 'fireplace-room', footprint: { x: 2578, y: 1828, width: 164, height: 104 } },
  { id: 'display-cabinet', assetFrameId: 'display-cabinet', roomId: 'fireplace-room', footprint: { x: 3060, y: 1690, width: 92, height: 235 } },
  { id: 'fireplace-clock', assetFrameId: 'display-cabinet', roomId: 'fireplace-room', footprint: { x: 3042, y: 1082, width: 116, height: 116 } },
  { id: 'hall-cabinet-west-north', assetFrameId: 'candle-cluster', roomId: 'grand-hall', footprint: { x: 1045, y: 1010, width: 118, height: 210 } },
  { id: 'hall-cabinet-east-north', assetFrameId: 'candle-cluster', roomId: 'grand-hall', footprint: { x: 2037, y: 1010, width: 118, height: 210 } },
  { id: 'hall-cabinet-west-south', assetFrameId: 'candle-cluster', roomId: 'grand-hall', footprint: { x: 1045, y: 1580, width: 118, height: 215 } },
  { id: 'hall-cabinet-east-south', assetFrameId: 'candle-cluster', roomId: 'grand-hall', footprint: { x: 2037, y: 1580, width: 118, height: 215 } },
  { id: 'hall-statue-west', assetFrameId: 'column-pair', roomId: 'grand-hall', footprint: { x: 1063, y: 658, width: 124, height: 124 } },
  { id: 'hall-statue-east', assetFrameId: 'column-pair', roomId: 'grand-hall', footprint: { x: 2013, y: 658, width: 124, height: 124 } },
  { id: 'foreground-wall-cap-west', assetFrameId: 'foreground-wall-cap-west', roomId: 'grand-hall', footprint: { x: 992, y: 620, width: 32, height: 98 } },
  { id: 'interior-double-door', assetFrameId: 'interior-double-door', roomId: 'grand-hall', footprint: { x: 1490, y: 620, width: 220, height: 32 } },
  { id: 'foreground-wall-cap-east', assetFrameId: 'foreground-wall-cap-east', roomId: 'grand-hall', footprint: { x: 2176, y: 620, width: 32, height: 98 } },
  { id: 'closed-south-gate', assetFrameId: 'closed-south-gate', roomId: 'grand-hall', footprint: { x: 1450, y: 1818, width: 300, height: 182 } },
] as const

const cellCenter = (cell: { x: number; y: number }) => ({
  x: cell.x * WORLD.cellSize + WORLD.cellSize / 2,
  y: cell.y * WORLD.cellSize + WORLD.cellSize / 2,
})

const spriteProjection = (
  position: { x: number; y: number },
  sprite: CharacterSpriteManifest,
) => ({
  x: position.x - sprite.drawSize.width * sprite.anchor.x,
  y: position.y - sprite.drawSize.height * sprite.anchor.y,
  width: sprite.drawSize.width,
  height: sprite.drawSize.height,
})

const rectanglesOverlap = (
  left: { x: number; y: number; width: number; height: number },
  right: { x: number; y: number; width: number; height: number },
) =>
  left.x < right.x + right.width &&
  left.x + left.width > right.x &&
  left.y < right.y + right.height &&
  left.y + left.height > right.y

describe('WORLD', () => {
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
    expect(WORLD.heroStart).toEqual({ x: 1600, y: 1710 })
    expect(WORLD.tableCenter).toEqual({ x: 1600, y: 1210 })
    expect(WORLD.interactionRadius).toBe(112)
    expect(Object.fromEntries(characterIds.map((id) => [id, WORLD.npcs[id].position]))).toEqual({
      fry: { x: 2460, y: 1510 },
      panda: { x: 750, y: 540 },
      lena: { x: 2350, y: 540 },
      jessie: { x: 750, y: 1510 },
      zhenya: { x: 1600, y: 430 },
    })

    const npcAnchors = characterIds.map((id) => `${WORLD.npcs[id].position.x},${WORLD.npcs[id].position.y}`)
    const giftAnchors = characterIds.map((id) => `${WORLD.gifts[id].position.x},${WORLD.gifts[id].position.y}`)
    expect(new Set(npcAnchors)).toHaveLength(characterIds.length)
    expect(new Set(giftAnchors)).toHaveLength(characterIds.length)
  })

  it('keeps every dialogue endpoint reachable, within range, and clear of actors and furniture', () => {
    expect(Object.fromEntries(characterIds.map((id) => [id, WORLD.npcs[id].interactionCell]))).toEqual({
      fry: { x: 79, y: 47 },
      panda: { x: 26, y: 17 },
      lena: { x: 70, y: 18 },
      jessie: { x: 26, y: 47 },
      zhenya: { x: 52, y: 15 },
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

      const heroProjection = spriteProjection(interactionPoint, characterSprites.ksyusha)
      const npcProjection = spriteProjection(npc.position, characterSprites[id])
      expect(rectanglesOverlap(heroProjection, npcProjection), `Ksyusha must not overlap ${id}`).toBe(false)
      for (const object of WORLD.objects.filter(({ roomId }) => roomId === npc.roomId)) {
        expect(
          rectanglesOverlap(heroProjection, object.footprint),
          `Ksyusha sprite must not overlap ${object.id} at ${id}'s dialogue endpoint`,
        ).toBe(false)
      }
    }
  })

  it('contains five readable gift sprites on the actual hall-table draw area and initial camera', () => {
    const table = WORLD.objects.find(({ id }) => id === 'hall-table')
    expect(table).toBeDefined()
    expect(table?.drawSize).toEqual({ width: 440, height: 440 })
    expect(Object.fromEntries(characterIds.map((id) => [id, WORLD.gifts[id].position]))).toEqual({
      fry: { x: 1495, y: 1208 },
      panda: { x: 1600, y: 1208 },
      lena: { x: 1705, y: 1208 },
      jessie: { x: 1545, y: 1305 },
      zhenya: { x: 1655, y: 1305 },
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
      expect(gift.top, `${gift.id} initial 1440x900 camera visibility`).toBeGreaterThanOrEqual(1112)
    }
    for (let leftIndex = 0; leftIndex < characterIds.length; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < characterIds.length; rightIndex += 1) {
        const left = WORLD.gifts[characterIds[leftIndex]].position
        const right = WORLD.gifts[characterIds[rightIndex]].position
        expect(Math.hypot(left.x - right.x, left.y - right.y)).toBeGreaterThanOrEqual(100)
      }
    }
  })

  it('implements the complete castle-props object and rendering policy manifest', () => {
    const manifestFrameIds = castleProps.frameIds.flat()
    expect(new Set(WORLD.objects.map((object) => object.assetFrameId))).toEqual(new Set(manifestFrameIds))
    expect(new Set(WORLD.objects.map((object) => object.id))).toHaveLength(WORLD.objects.length)
    expect(WORLD.objects.map(({ id, assetFrameId, roomId, footprint }) => ({ id, assetFrameId, roomId, footprint }))).toEqual(
      expectedObjectPlacements,
    )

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
    expect(new Set(WORLD.objects.filter(({ visualMode }) => visualMode === 'baked').map(({ assetFrameId }) => assetFrameId))).toEqual(
      new Set(castleProps.bakedReferenceFrameIds),
    )

    for (const cell of [
      { x: 23, y: 10 },
      { x: 63, y: 9 },
      { x: 64, y: 35 },
      { x: 80, y: 13 },
      { x: 50, y: 37 },
    ]) {
      expect(WORLD.grid.blocked.has(`${cell.x},${cell.y}`), `accepted furniture at ${cell.x},${cell.y}`).toBe(true)
    }
  })

  it('blocks every collision-bearing object footprint cell, not just representative furniture', () => {
    const passThroughObjectIds = new Set(['foreground-wall-cap-west', 'interior-double-door', 'foreground-wall-cap-east'])
    for (const object of WORLD.objects) {
      if (passThroughObjectIds.has(object.id)) continue
      const occupiedCells: string[] = []
      for (let y = 0; y < WORLD.grid.height; y += 1) {
        for (let x = 0; x < WORLD.grid.width; x += 1) {
          const center = cellCenter({ x, y })
          if (
            center.x >= object.footprint.x &&
            center.x < object.footprint.x + object.footprint.width &&
            center.y >= object.footprint.y &&
            center.y < object.footprint.y + object.footprint.height
          ) {
            occupiedCells.push(`${x},${y}`)
          }
        }
      }
      expect(occupiedCells.length, `${object.id} must cover at least one grid cell`).toBeGreaterThan(0)
      for (const key of occupiedCells) expect(WORLD.grid.blocked.has(key), `${object.id} collision at ${key}`).toBe(true)
    }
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
