# Castle Visual Fidelity Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every walkable route, obstacle, character scale, and gift placement agree with the accepted castle artwork while preserving the complete free-order birthday quest.

**Architecture:** Separate raster-aligned collision data from the two world objects that are actually rendered. Build the grid from segmented structural walls, measured obstacle regions, NPC cells, and a small foot box; never let a portal erase furniture collision. Resolve clicks only inside the two lower visible door hit areas to an explicit cell on the opposite side of the matching wall.

**Tech Stack:** React 19, TypeScript 6, Canvas 2D, Vitest 4, Testing Library, Playwright 1.61, Vite 8.

## Global Constraints

- Do not modify `castle-base.png` or add a threshold, highlight, or other visual overlay to any door.
- Keep click-to-move and click-to-talk behavior unchanged.
- Keep all five riddles, character-to-gift assignments, free completion order, reveal timeline, and finale-after-five reducer behavior unchanged.
- Keep the south entrance closed during ordinary exploration.
- Use `CELL_SIZE = 32`, integer destination sizes, stable between-feet anchors, and `image-rendering: pixelated`.
- Optically normalize each visible actor silhouette while preserving between-feet anchors: Ksyusha 101×135, Lena 99×132, Zhenya 102×136, Panda 100×114, Fry/Jessie 99×99.
- Render gifts at 84×84 with a center anchor and place their centers on the five measured table pads.
- Validate the final game at both 1440×900 and 1280×720.

## File Map

- `public/assets/manifest.json` — authoritative actor/gift draw sizes, anchors, and castle-prop policy.
- `src/game/assets.ts` — validates the exact manifest policy.
- `src/game/world.ts` — rooms, visible portals, render objects, raster collision regions, NPC/gift positions, and walk grid.
- `src/game/runtime.ts` — converts accepted floor clicks into routes and applies lower-door target resolution.
- `src/game/renderer.ts` — renders the two real castle props and positions hover plaques from actual sprite height.
- `src/game/assets.test.ts` — RED contract for scale, gift anchor, and prop policy.
- `src/game/world.test.ts` — RED raster samples, route invariants, actor endpoints, and gift-pad alignment.
- `src/game/runtime.test.ts` — RED lower-door edge clicks and non-door blocked-click behavior.
- `src/components/GameCanvas.test.tsx` — hotspot and plaque geometry after the scale change.
- `tests/e2e/birthday-quest.spec.ts` — real Canvas clicks, five routes, screenshots, and full quest regression.
- `docs/design/design-system.md` — current scale, collision, and prop-policy contract.
- `docs/qa/fidelity-ledger.md` and `docs/qa/*.png` — reviewed visual evidence.

---

### Task 1: Lock the Correct Asset Geometry

**Files:**
- Modify: `src/game/assets.test.ts`
- Modify: `public/assets/manifest.json`
- Modify: `src/game/assets.ts`

**Interfaces:**
- Produces: manifest draw sizes consumed by `renderer.ts` and `GameCanvas.tsx`.
- Produces: `castle-props.foregroundOnlyFrameIds === ['closed-south-gate']`.
- Produces: gifts with `{ x: 0.5, y: 0.5, semantic: 'center' }` and `{ width: 84, height: 84 }`.

- [ ] **Step 1: Write the failing asset-contract tests**

Add this assertion block to the manifest contract test in `src/game/assets.test.ts`:

```ts
const drawGeometry = Object.fromEntries(
  ['ksyusha', 'lena', 'zhenya', 'panda', 'fry', 'jessie', 'gifts'].map((id) => [
    id,
    { anchor: byId[id].anchor, drawSize: byId[id].drawSize },
  ]),
)

expect(drawGeometry).toEqual({
  ksyusha: { anchor: { x: 0.5, y: 0.96875, semantic: 'between-feet' }, drawSize: { width: 101, height: 135 } },
  lena: { anchor: { x: 0.5, y: 0.96875, semantic: 'between-feet' }, drawSize: { width: 99, height: 132 } },
  zhenya: { anchor: { x: 0.5, y: 0.96875, semantic: 'between-feet' }, drawSize: { width: 102, height: 136 } },
  panda: { anchor: { x: 0.5, y: 0.96875, semantic: 'between-feet' }, drawSize: { width: 100, height: 114 } },
  fry: { anchor: { x: 0.5, y: 0.9583333333, semantic: 'between-feet' }, drawSize: { width: 99, height: 99 } },
  jessie: { anchor: { x: 0.5, y: 0.9583333333, semantic: 'between-feet' }, drawSize: { width: 99, height: 99 } },
  gifts: { anchor: { x: 0.5, y: 0.5, semantic: 'center' }, drawSize: { width: 84, height: 84 } },
})
```

Replace the prop-policy expectations with:

```ts
expect(dynamic).toEqual(['hall-table'])
expect(foreground).toEqual(['closed-south-gate'])
expect(baked).toHaveLength(14)
expect(baked).toEqual(expect.arrayContaining([
  'foreground-wall-cap-west',
  'foreground-wall-cap-east',
  'interior-double-door',
]))
expect(new Set([...dynamic, ...foreground, ...baked])).toEqual(new Set(flattened))
```

- [ ] **Step 2: Run the asset tests and verify RED**

Run:

```bash
npm test -- src/game/assets.test.ts
```

Expected: FAIL showing the old 78×104/66×88/76×76 actor sizes, 96×96 bottom-anchored gifts, and three foreground prop frames.

- [ ] **Step 3: Update the manifest and validator**

Set the exact `drawSize` values and gift anchor from Step 1 in `public/assets/manifest.json`. Set the castle-prop policy to:

```json
"dynamicPropFrameIds": ["hall-table"],
"foregroundOnlyFrameIds": ["closed-south-gate"],
"bakedReferenceFrameIds": [
  "throne-pair",
  "library-cluster",
  "winter-garden-cluster",
  "mirror-gallery-cluster",
  "fireplace-seating",
  "column-pair",
  "gallery-sofa",
  "display-cabinet",
  "plant-cluster",
  "fountain",
  "candle-cluster",
  "foreground-wall-cap-west",
  "interior-double-door",
  "foreground-wall-cap-east"
]
```

Update `validatePropPolicy` in `src/game/assets.ts` to require the same arrays:

```ts
assert(arraysEqual(dynamic, ['hall-table']), 'invalid dynamic prop policy')
assert(arraysEqual(foreground, ['closed-south-gate']), 'invalid foreground prop policy')
assert(
  baked.length === 14 &&
    baked.includes('foreground-wall-cap-west') &&
    baked.includes('foreground-wall-cap-east') &&
    baked.includes('interior-double-door'),
  'invalid baked prop policy',
)
```

- [ ] **Step 4: Re-run the asset tests**

Run:

```bash
npm test -- src/game/assets.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit the asset contract**

```bash
git add public/assets/manifest.json src/game/assets.ts src/game/assets.test.ts
git commit -m "fix: correct castle sprite geometry"
```

---

### Task 2: Replace Blockout Footprints with Raster-Aligned Collision Data

**Files:**
- Modify: `src/game/world.test.ts`
- Modify: `src/game/world.ts`
- Modify: `public/assets/manifest.json`

**Interfaces:**
- Produces: `CollisionRegion { id, roomId, footprint }` and `WORLD.collisionRegions`.
- Produces: a layered grid where wall openings never erase obstacle or NPC blocks.
- Produces: new Jessie/Lena positions and five gift center positions.
- Consumes: integer sprite sizes and gift center anchor from Task 1.

- [ ] **Step 1: Replace rigid blockout assertions with failing visual invariants**

Define these samples in `src/game/world.test.ts`:

```ts
const blockedVisualSamples = {
  hall: ['34,26', '65,26', '34,44', '65,44', '32,40', '67,40', '40,55', '50,55', '60,55'],
  garden: ['22,46', '27,49', '10,35', '16,42'],
  fireplace: ['74,29', '84,29', '95,31', '87,31', '73,38', '95,43'],
  mirror: ['71,13', '77,13', '83,13', '89,14', '95,14'],
  throne: ['37,10', '44,10', '55,10', '63,10'],
} as const

for (const [room, samples] of Object.entries(blockedVisualSamples)) {
  for (const key of samples) {
    expect(WORLD.grid.blocked.has(key), `${room} raster obstacle ${key}`).toBe(true)
  }
}

expect(WORLD.grid.blocked.has('50,53')).toBe(false)
expect(WORLD.grid.blocked.has('50,54')).toBe(false)
```

Add the route and placement assertions:

```ts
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
expect(Object.fromEntries(characterIds.map((id) => [id, WORLD.gifts[id].position]))).toEqual({
  fry: { x: 1514, y: 1158 },
  panda: { x: 1600, y: 1120 },
  lena: { x: 1683, y: 1158 },
  jessie: { x: 1548, y: 1233 },
  zhenya: { x: 1651, y: 1233 },
})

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
```

Replace the “every atlas frame is instantiated” assertion with:

```ts
expect(WORLD.objects.map(({ id }) => id)).toEqual(['hall-table', 'closed-south-gate'])
expect(WORLD.objects.filter(({ visualMode }) => visualMode === 'foreground').map(({ id }) => id)).toEqual([
  'closed-south-gate',
])
expect(new Set(WORLD.collisionRegions.map(({ id }) => id)).size).toBe(WORLD.collisionRegions.length)
```

- [ ] **Step 2: Run the world tests and verify RED**

Run:

```bash
npm test -- src/game/world.test.ts
```

Expected: FAIL on the known bushes, wall decorations, chairs, hall consoles, old NPC anchors, old gift anchors, and old render-object inventory.

- [ ] **Step 3: Add collision types, measured regions, and layered grid construction**

Add this public contract to `src/game/world.ts`:

```ts
export interface CollisionRegion {
  id: string
  roomId: RoomId
  footprint: Rect
}

export const HERO_FOOT_BOX = { halfWidth: 8, top: 6, bottom: 4 } as const
```

Keep only `hall-table` and `closed-south-gate` in `OBJECTS`. Add the measured collision data:

```ts
const COLLISION_REGIONS = [
  { id: 'hall-table-top', roomId: 'grand-hall', footprint: { x: 1526, y: 1086, width: 150, height: 45 } },
  { id: 'hall-table-body', roomId: 'grand-hall', footprint: { x: 1464, y: 1131, width: 272, height: 191 } },
  { id: 'hall-table-base', roomId: 'grand-hall', footprint: { x: 1552, y: 1322, width: 97, height: 11 } },
  { id: 'hall-north-topiary-west', roomId: 'grand-hall', footprint: { x: 1056, y: 660, width: 144, height: 140 } },
  { id: 'hall-north-topiary-east', roomId: 'grand-hall', footprint: { x: 2008, y: 660, width: 144, height: 140 } },
  { id: 'hall-console-west', roomId: 'grand-hall', footprint: { x: 1048, y: 802, width: 134, height: 278 } },
  { id: 'hall-console-east', roomId: 'grand-hall', footprint: { x: 2016, y: 802, width: 132, height: 278 } },
  { id: 'hall-south-topiary-west', roomId: 'grand-hall', footprint: { x: 1036, y: 1294, width: 120, height: 294 } },
  { id: 'hall-south-topiary-east', roomId: 'grand-hall', footprint: { x: 2044, y: 1294, width: 120, height: 294 } },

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
  { id: 'fireplace-chair-west', roomId: 'fireplace-room', footprint: { x: 2280, y: 1070, width: 190, height: 250 } },
  { id: 'fireplace-clock', roomId: 'fireplace-room', footprint: { x: 2980, y: 840, width: 150, height: 390 } },
  { id: 'fireplace-chairs-east', roomId: 'fireplace-room', footprint: { x: 2860, y: 1210, width: 280, height: 305 } },
  { id: 'fireplace-low-table', roomId: 'fireplace-room', footprint: { x: 2630, y: 1390, width: 260, height: 205 } },
  { id: 'fireplace-chair-southwest', roomId: 'fireplace-room', footprint: { x: 2230, y: 1470, width: 240, height: 280 } },
  { id: 'fireplace-bottom-wall', roomId: 'fireplace-room', footprint: { x: 2230, y: 1780, width: 914, height: 164 } },
] as const satisfies readonly CollisionRegion[]
```

Segment structural walls around the actual openings. The important side spans are:

```ts
{ x: 970, y: 718, width: 118, height: 322 },
{ x: 970, y: 1164, width: 118, height: 596 },
{ x: 2112, y: 718, width: 118, height: 322 },
{ x: 2112, y: 1164, width: 118, height: 596 },
{ x: 1014, y: 544, width: 476, height: 98 },
{ x: 1710, y: 544, width: 476, height: 98 },
{ x: 992, y: 1760, width: 544, height: 240 },
{ x: 1536, y: 1760, width: 128, height: 240 },
{ x: 1664, y: 1760, width: 544, height: 240 },
```

Build the grid in layers without a portal `delete()` pass:

```ts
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

const blockedByWall = WALLS.some((wall) => rectContains(wall, center))
const blockedByObstacle = COLLISION_REGIONS.some(({ footprint }) =>
  rectanglesOverlap(footprint, navigationFootprint(center)),
)
if (blockedByWall || blockedByObstacle) blocked.add(cellKey(cell))
```

Set `WORLD.collisionRegions = COLLISION_REGIONS`, update the lower portal spans to `from: 1040, to: 1164`, and apply these NPC anchors:

```ts
panda: { position: { x: 740, y: 532 }, cell: { x: 23, y: 16 }, interactionCell: { x: 26, y: 17 } },
jessie: { position: { x: 820, y: 1280 }, cell: { x: 25, y: 40 }, interactionCell: { x: 28, y: 40 } },
lena: { position: { x: 2416, y: 590 }, cell: { x: 75, y: 18 }, interactionCell: { x: 78, y: 19 } },
zhenya: { position: { x: 1584, y: 430 }, cell: { x: 49, y: 13 }, interactionCell: { x: 52, y: 14 } },
```

Keep Fry at its current anchor. Use the five gift positions from Step 1. In both lower-door records in `public/assets/manifest.json`, change `from` from `1068` to `1040`; keep `to: 1164`.

- [ ] **Step 4: Run the focused world tests**

Run:

```bash
npm test -- src/game/world.test.ts
```

Expected: PASS with all blocked visual samples, straight door corridors, five reachable dialogue endpoints, clear hero start cells, and exactly two rendered world objects.

- [ ] **Step 5: Run navigation and runtime regression tests**

Run:

```bash
npm test -- src/game/navigation.test.ts src/game/runtime.test.ts
```

Expected: existing movement, intro, room-change, and reveal tests remain PASS before adding the new door-click behavior.

- [ ] **Step 6: Commit the raster collision model**

```bash
git add src/game/world.ts src/game/world.test.ts public/assets/manifest.json
git commit -m "fix: align castle collisions with artwork"
```

---

### Task 3: Make Lower-Door Clicks Follow the Painted Openings

**Files:**
- Modify: `src/game/runtime.test.ts`
- Modify: `src/game/world.ts`
- Modify: `src/game/runtime.ts`

**Interfaces:**
- Produces: `lowerPortalTargetCell(worldPoint: Vec2, heroPosition: Vec2): Cell | null`.
- Consumes: `WORLD.grid`, the two lower portal definitions, and the raster-aligned straight corridors from Task 2.

- [ ] **Step 1: Add failing runtime tests for visible door edges and ordinary obstacles**

Add to `src/game/runtime.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the runtime tests and verify RED**

Run:

```bash
npm test -- src/game/runtime.test.ts
```

Expected: at least the lower-edge clicks FAIL because `floor(y / 32)` selects a blocked neighboring cell.

- [ ] **Step 3: Add an explicit two-door target resolver**

Add to `src/game/world.ts`:

```ts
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
  const targetX = isWest
    ? heroIsBeforeWall ? 32 : 29
    : heroIsBeforeWall ? 70 : 67
  const orderedRows = [...portalCandidateRows].sort((left, right) => {
    const leftDistance = Math.abs(left * CELL_SIZE + CELL_SIZE / 2 - worldPoint.y)
    const rightDistance = Math.abs(right * CELL_SIZE + CELL_SIZE / 2 - worldPoint.y)
    return leftDistance - rightDistance
  })
  const targetY = orderedRows.find((y) => !WORLD.grid.blocked.has(`${targetX},${y}`))
  return targetY === undefined ? null : { x: targetX, y: targetY }
}
```

In `requestFloorTarget`, resolve only these two visual door hits before ordinary cell quantization:

```ts
const portalTarget = lowerPortalTargetCell(worldPoint, heroPosition)
const targetCell = portalTarget ?? cellForPoint(worldPoint)
const nextPath = pathTo(heroPosition, targetCell)
```

- [ ] **Step 4: Run the runtime and world tests**

Run:

```bash
npm test -- src/game/runtime.test.ts src/game/world.test.ts
```

Expected: PASS. Door edge clicks create a path to the opposite side; the fireplace click remains blocked.

- [ ] **Step 5: Commit the door-route fix**

```bash
git add src/game/world.ts src/game/runtime.ts src/game/runtime.test.ts
git commit -m "fix: align lower door clicks with routes"
```

---

### Task 4: Render the Correct Scale, Gift Centers, and Foreground Inventory

**Files:**
- Modify: `src/game/renderer.ts`
- Modify: `src/game/renderModel.test.ts`
- Modify: `src/components/GameCanvas.test.tsx`
- Modify: `docs/design/design-system.md`

**Interfaces:**
- Consumes: manifest geometry from Task 1 and the two-object `WORLD.objects` inventory from Task 2.
- Produces: hover plaque Y derived from the hovered sprite height.
- Preserves: gift reveal lift, star flight, burst, label, and finale samples.

- [ ] **Step 1: Add failing render assertions**

In `src/game/renderModel.test.ts`, add a production-inventory test:

```ts
import { WORLD } from './world'

it('keeps the unwanted wall panels out of the production render list', () => {
  expect(buildRenderList([
    { id: 'castle-base', layer: 'background', bottomY: 0 },
    ...WORLD.objects.map(({ id, visualMode, worldPosition }) => ({ id, visualMode, bottomY: worldPosition.y })),
  ])).toEqual(['castle-base', 'hall-table', 'closed-south-gate'])
})
```

In `src/components/GameCanvas.test.tsx`, update the fixture manifest to the optically normalized sizes and assert both human NPC hotspots use the manifest geometry:

```ts
expect(lenaHotspot.style.width).toBe(`${(99 + 36) * runtimeSnapshot.cameraScale}px`)
expect(lenaHotspot.style.height).toBe(`${(132 + 30) * runtimeSnapshot.cameraScale}px`)
expect(zhenyaHotspot.style.width).toBe(`${(102 + 36) * runtimeSnapshot.cameraScale}px`)
expect(zhenyaHotspot.style.height).toBe(`${(136 + 30) * runtimeSnapshot.cameraScale}px`)
```

- [ ] **Step 2: Run the render/component tests and verify RED**

Run:

```bash
npm test -- src/game/renderModel.test.ts src/components/GameCanvas.test.tsx
```

Expected: FAIL where fixtures and fixed hover offsets still describe the old scale or old object inventory.

- [ ] **Step 3: Derive plaque position and gift depth from actual geometry**

Change the hover helper signature in `src/game/renderer.ts`:

```ts
const drawHoverPlaque = (
  context: CanvasRenderingContext2D,
  assets: LoadedGameAssets,
  runtime: GameRuntimeSnapshot,
  hoveredCharacterId: CharacterId | null,
): void => {
  if (hoveredCharacterId === null) return
  const actor = runtime.npcs[hoveredCharacterId]
  const actorHeight = assets.definitions[hoveredCharacterId].drawSize.height
  const label = QUEST_CONTENT[hoveredCharacterId].name
  const width = Math.max(92, label.length * 15 + 28)
  const x = actor.position.x - width / 2
  const y = actor.position.y - actorHeight - 38
  context.save()
  context.fillStyle = '#6f3f38'
  context.fillRect(x, y, width, 34)
  context.strokeStyle = '#d6aa61'
  context.lineWidth = 3
  context.strokeRect(x + 2, y + 2, width - 4, 30)
  context.fillStyle = '#fff3df'
  context.font = '700 17px Georgia, serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(label, actor.position.x, y + 17)
  context.restore()
}
```

Call it with `assets`. For render sorting, use the centered gift bottom:

```ts
...CHARACTER_IDS.map((id) => ({
  id: `gift-${id}`,
  layer: 'actor' as const,
  bottomY: WORLD.gifts[id].position.y + assets.definitions.gifts.drawSize.height / 2,
})),
```

Do not add a conditional renderer skip for the two bad caps; their absence from `WORLD.objects` is the contract.

- [ ] **Step 4: Update the design-system facts**

In `docs/design/design-system.md`, replace the old scale and prop-policy statements with:

```markdown
- Character draw sizes are optically normalized from each source silhouette: Ksyusha `101×135`, Lena `99×132`, Zhenya `102×136`, Panda `100×114`, and Fry/Jessie `99×99`; all preserve their between-feet anchors.
- Gifts draw at `84×84` from a center anchor and their positions are the measured centers of the five table pads.
- `WORLD.objects` contains only the rendered hall table and closed south gate. Raster-aligned collision regions independently describe baked furniture and foliage.
- The hall table keeps a transparent `440×440` render frame while three measured collision strips follow only its opaque silhouette.
- The closed south gate is the only foreground castle-prop frame used at runtime. The wall-cap frames remain atlas references and are never instantiated.
```

- [ ] **Step 5: Re-run focused and complete unit checks**

Run:

```bash
npm test -- src/game/renderModel.test.ts src/components/GameCanvas.test.tsx src/game/world.test.ts src/game/assets.test.ts
npm run typecheck
npm run lint
```

Expected: all commands PASS.

- [ ] **Step 6: Commit the render integration**

```bash
git add src/game/renderer.ts src/game/renderModel.test.ts src/components/GameCanvas.test.tsx docs/design/design-system.md
git commit -m "fix: improve castle actor and gift proportions"
```

---

### Task 5: Exercise Every Painted Route and Refresh Visual Evidence

**Files:**
- Modify: `tests/e2e/birthday-quest.spec.ts`
- Modify: `docs/qa/fidelity-ledger.md`
- Modify: `docs/qa/game-1280x720.png`
- Modify: `docs/qa/game-1440x900.png`
- Modify: `docs/qa/throne-1280x720.png`
- Modify: `docs/qa/throne-1440x900.png`
- Create: `docs/qa/garden-1280x720.png`
- Create: `docs/qa/garden-1440x900.png`
- Create: `docs/qa/mirror-1280x720.png`
- Create: `docs/qa/mirror-1440x900.png`
- Create: `docs/qa/fireplace-1280x720.png`
- Create: `docs/qa/fireplace-1440x900.png`

**Interfaces:**
- Consumes: the final `WORLD.grid`, NPC interaction cells, and lower-door resolver.
- Produces: browser evidence that all five routes and the full quest still work.

- [ ] **Step 1: Update E2E approaches and add direct lower-door checks**

Use these approaches in `tests/e2e/birthday-quest.spec.ts`:

```ts
const TOUR: readonly { id: CharacterId; roomId: keyof typeof ROOM_LABELS; approach: Cell }[] = [
  { id: 'panda', roomId: 'library', approach: { x: 29, y: 20 } },
  { id: 'jessie', roomId: 'winter-garden', approach: { x: 28, y: 40 } },
  { id: 'zhenya', roomId: 'throne-room', approach: { x: 50, y: 18 } },
  { id: 'lena', roomId: 'mirror-gallery', approach: { x: 78, y: 19 } },
  { id: 'fry', roomId: 'fireplace-room', approach: { x: 79, y: 47 } },
]
```

Add a test that uses real Canvas clicks instead of `WORLD.grid`-derived helper segments:

```ts
test('painted lower door edges route through the matching openings', async ({ page }) => {
  await page.goto('/')
  await startStory(page)
  const canvas = canvasFor(page)

  await moveToCell(page, { x: 40, y: 35 })
  await clickWorld(page, { x: 992, y: 1163 })
  await expect(canvas).toHaveAttribute('data-hero-cell', '29,35', { timeout: 20_000 })
  await expect(page.locator('.game-canvas [role="status"]')).toHaveText('Текущая комната: Зимний сад')

  await clickWorld(page, { x: 992, y: 1041 })
  await expect(canvas).toHaveAttribute('data-hero-cell', '32,32', { timeout: 20_000 })
  await expect(page.locator('.game-canvas [role="status"]')).toHaveText('Текущая комната: Парадный холл')

  await moveToCell(page, { x: 60, y: 35 })
  await clickWorld(page, { x: 2208, y: 1163 })
  await expect(canvas).toHaveAttribute('data-hero-cell', '70,35', { timeout: 20_000 })
  await expect(page.locator('.game-canvas [role="status"]')).toHaveText('Текущая комната: Каминная')
})
```

The resolver contract from Task 3 selects row 32 for the `y: 1041` return click, so the exact assertion remains `32,32`; do not weaken it to a regex or a room-only assertion.

- [ ] **Step 2: Capture room-specific QA frames in the existing tour**

Inside the tour, after camera stability, save the relevant viewport frame:

```ts
const roomShotNames: Partial<Record<CharacterId, string>> = {
  jessie: 'garden',
  zhenya: 'throne',
  lena: 'mirror',
  fry: 'fireplace',
}
const shotName = roomShotNames[id]
if (shotName !== undefined) {
  await page.screenshot({
    path: resolve(process.cwd(), `docs/qa/${shotName}-${viewport.width}x${viewport.height}.png`),
  })
}
```

- [ ] **Step 3: Run the focused E2E door test**

Run:

```bash
npx playwright test tests/e2e/birthday-quest.spec.ts --grep "painted lower door edges" --project=chromium-1440
```

Expected: PASS with no path-blocked notice and correct room changes.

- [ ] **Step 4: Run the complete automated verification**

Run:

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```

Expected: all unit/component tests PASS, TypeScript and lint report no errors, Vite build succeeds, and all Playwright projects PASS.

- [ ] **Step 5: Inspect both viewport sets and update the fidelity ledger**

Open and compare the six new/updated room frames at both viewport sizes. Record these closed findings in `docs/qa/fidelity-ledger.md`:

```markdown
| Collision vs raster | Closed | Ksyusha cannot enter hall consoles, garden beds, fireplace wall/furniture, mirror furniture, throne furniture, or south walls. |
| Lower side doors | Closed | Existing painted openings accept center and edge clicks; no new threshold art was added. |
| NPC placement | Closed | Jessie stands on open garden floor and Lena stands on the circular gallery rug. |
| Gift alignment | Closed | Five 84×84 gift centers match the five round table pads. |
| Character scale | Closed | Optical silhouette normalization uses Ksyusha 101×135, Lena 99×132, Zhenya 102×136, Panda 100×114, and Fry/Jessie 99×99 with stable foot anchors. |
| Foreground panels | Closed | Only the south gate remains a foreground castle prop; Panda/Lena entrances are unobstructed. |
| Quest regression | Closed | Five gifts open in a non-list order and the finale appears only after the fifth unique gift. |
```

- [ ] **Step 6: Perform a live browser QA pass**

At `http://127.0.0.1:5173/`, verify with real clicks:

1. Start the story and finish the intro.
2. Click each known obstacle from the user screenshots and confirm the blocked marker appears without movement onto it.
3. Cross both lower doors by clicking their upper and lower painted edges.
4. Talk to Jessie, Fry, Lena, Panda, and Zhenya.
5. Reveal all gifts in a non-list order and confirm the fifth reveal opens the finale.

Expected: no console errors, no unreachable NPC, no hidden wall-cap panel, no actor on furniture or plants, and no quest-state regression.

- [ ] **Step 7: Commit QA evidence**

```bash
git add tests/e2e/birthday-quest.spec.ts docs/qa
git commit -m "test: verify castle visual fidelity fixes"
```
